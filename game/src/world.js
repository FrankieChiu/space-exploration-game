// The game's rules and state, with no drawing and no browser in it: the survey
// ship, the seeded star system, scanning and collecting, fuel and hull, the
// solar flare, docking at Haven Station, and the win / lose conditions.
// step() advances one fixed step and returns what happened as bit flags.
//
// Authored in this session (2026-12-05) with write/edit calls: the step loop
// is split into named sub-steps, locals are renamed and the layout code is
// reorganised, while the seeded draw order, the physics numbers and every
// log line stay exactly as they were, so the staged shots still play out
// the same way.
import { ANOMALY, ASTEROID_COUNT, DERELICT, FLARE, MAP, PLANET_DEFS, RESOURCES, SCOOP, SHIP, STATION } from './config.js';
import { angleDiff, clamp, createRandom, dist, formatTime } from './random.js';

export const EVENT_HIT = 1;
export const EVENT_SCAN = 2;
export const EVENT_OVER = 4;
export const EVENT_WIN = 8;
export const EVENT_DOCK = 16;
export const EVENT_FLARE = 32;
export const EVENT_SALVAGE = 64;
export const EVENT_ANOMALY = 128;
export const EVENT_SCOOP = 256;

export function createWorld(random) {
  const ship = {
    x: 0, y: 0, vx: 0, vy: 0, angle: -Math.PI / 2,
    hull: SHIP.hull, fuel: SHIP.fuel, thrusting: false, invulnerable: 0,
    scanning: false, scanProgress: 0, scanTarget: null, scanTargetKind: null,
    docked: false,
  };
  const state = {
    ship, planets: [], asteroids: [], station: { x: 0, y: 0, angle: 0 },
    derelict: {
      x: 0, y: 0, angle: 0, orbit: DERELICT.orbit, siteAngle: 0,
      siteX: 0, siteY: 0, salvaged: false,
    },
    anomalies: [],
    resources: { he3: 0, ti: 0, xeno: 0, relic: 0, credits: 0 },
    log: [], surveyed: 0, salvaged: 0, anomaliesScanned: 0,
    elapsed: 0, flare: 'calm', flareTimer: 0,
    flareWarned: false, flareLogged: false,
    anomalyTimer: 0, scooping: false,
    won: false, lost: false, navTarget: null, seed: 1,
  };
  // Anomalies run on their own stream so their spawn order never disturbs
  // the planets' seeded layout.
  let anomalyRng = createRandom(1);

  function pushLog(text) {
    state.log.push({ t: formatTime(state.elapsed), text });
    if (state.log.length > 40) state.log.shift();
  }

  function cargoValue() {
    return state.resources.he3 * RESOURCES.he3.price
      + state.resources.ti * RESOURCES.ti.price
      + state.resources.xeno * RESOURCES.xeno.price
      + state.resources.relic * RESOURCES.relic.price;
  }

  function orbitPoint(orbit, angle) {
    return { x: MAP.starX + Math.cos(angle) * orbit, y: MAP.starY + Math.sin(angle) * orbit };
  }

  function spawnPlanets(seed) {
    state.seed = seed;
    state.planets = PLANET_DEFS.map((def, i) => {
      const angle = (i / PLANET_DEFS.length) * Math.PI * 2 + (random() - 0.5) * 0.7;
      const orbit = def.orbit + (random() - 0.5) * 60;
      const siteAngle = random() * Math.PI * 2;
      const pos = orbitPoint(orbit, angle);
      return {
        ...def, angle, orbit,
        angularSpeed: (0.008 + random() * 0.006) * (i % 2 === 0 ? 1 : -1),
        x: pos.x, y: pos.y,
        siteAngle, surveyed: false,
        siteX: 0, siteY: 0, bandSeed: random(),
      };
    });
  }

  function placeDerelictAndStation() {
    const dl = state.derelict;
    dl.angle = random() * Math.PI * 2;
    dl.orbit = DERELICT.orbit + (random() - 0.5) * 60;
    dl.siteAngle = random() * Math.PI * 2;
    dl.angularSpeed = 0.005 + random() * 0.004;
    state.station.angle = random() * Math.PI * 2;
  }

  function spawnAsteroids() {
    state.asteroids = [];
    for (let i = 0; i < ASTEROID_COUNT; i += 1) {
      const a = random() * Math.PI * 2;
      const r = 700 + random() * 700;
      const verts = [];
      const n = 7 + Math.floor(random() * 3);
      for (let v = 0; v < n; v += 1) verts.push(0.7 + random() * 0.6);
      state.asteroids.push({
        x: MAP.starX + Math.cos(a) * r, y: MAP.starY + Math.sin(a) * r,
        vx: (random() - 0.5) * 24, vy: (random() - 0.5) * 24,
        radius: 12 + random() * 16, rot: random() * Math.PI * 2,
        rotSpeed: (random() - 0.5) * 0.6, verts,
      });
    }
  }

  function buildSystem(seed) {
    spawnPlanets(seed);
    placeDerelictAndStation();
    spawnAsteroids();
  }

  function reset(seed = 1) {
    ship.x = MAP.starX + STATION.orbit + 120;
    ship.y = MAP.starY - 60;
    ship.vx = 0; ship.vy = 0; ship.angle = -Math.PI / 2;
    ship.hull = SHIP.hull; ship.fuel = SHIP.fuel;
    ship.thrusting = false; ship.invulnerable = 0;
    ship.scanning = false; ship.scanProgress = 0;
    ship.scanTarget = null; ship.scanTargetKind = null; ship.docked = false;
    state.resources = { he3: 0, ti: 0, xeno: 0, relic: 0, credits: 0 };
    state.log = []; state.surveyed = 0; state.salvaged = 0; state.anomaliesScanned = 0;
    state.elapsed = 0;
    state.flare = 'calm'; state.flareTimer = 0; state.flareWarned = false; state.flareLogged = false;
    state.anomalies = []; state.anomalyTimer = 0; state.scooping = false;
    state.won = false; state.lost = false; state.navTarget = null;
    state.derelict.salvaged = false;
    anomalyRng = createRandom(seed * 7919 + 13);
    buildSystem(seed);
    updateBodies(0);
    pushLog('Launched from Haven Station. Survey all 5 worlds.');
    pushLog('Salvage the derelict SS Meridian, decode signal anomalies — then dock home.');
  }

  // Drifters (asteroids, anomalies) wrap around the map's inner margin
  // instead of vanishing at the edge.
  function wrapDrifter(o) {
    if (o.x < 200) o.x = MAP.width - 200; if (o.x > MAP.width - 200) o.x = 200;
    if (o.y < 200) o.y = MAP.height - 200; if (o.y > MAP.height - 200) o.y = 200;
  }

  function updateBodies(dt) {
    for (const p of state.planets) {
      p.angle += p.angularSpeed * dt;
      const pos = orbitPoint(p.orbit, p.angle);
      p.x = pos.x; p.y = pos.y;
      p.siteX = p.x + Math.cos(p.siteAngle) * (p.size + 22);
      p.siteY = p.y + Math.sin(p.siteAngle) * (p.size + 22);
    }
    const dl = state.derelict;
    dl.angle += dl.angularSpeed * dt;
    const dlPos = orbitPoint(dl.orbit, dl.angle);
    dl.x = dlPos.x; dl.y = dlPos.y;
    dl.siteX = dl.x + Math.cos(dl.siteAngle) * (DERELICT.size + 26);
    dl.siteY = dl.y + Math.sin(dl.siteAngle) * (DERELICT.size + 26);
    state.station.angle += 0.012 * dt;
    const stPos = orbitPoint(STATION.orbit, state.station.angle);
    state.station.x = stPos.x; state.station.y = stPos.y;
    for (const a of state.asteroids) {
      a.x += a.vx * dt; a.y += a.vy * dt; a.rot += a.rotSpeed * dt;
      wrapDrifter(a);
    }
    for (const an of state.anomalies) {
      an.x += an.vx * dt; an.y += an.vy * dt;
      an.siteX = an.x; an.siteY = an.y;
      wrapDrifter(an);
    }
  }

  function nearestSite(maxDist) {
    let best = null; let bestD = maxDist;
    for (const p of state.planets) {
      if (p.surveyed) continue;
      const d = dist(ship.x, ship.y, p.siteX, p.siteY);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }

  // The closest thing the ship can scan right now, of any kind, with the
  // range each kind allows. Planets and the derelict share the ship's scan
  // range; anomalies answer from a little closer in.
  function nearestScannable() {
    let best = null; let bestKind = null; let bestD = Infinity;
    for (const p of state.planets) {
      if (p.surveyed) continue;
      const d = dist(ship.x, ship.y, p.siteX, p.siteY);
      if (d < SHIP.scanRange && d < bestD) { bestD = d; best = p; bestKind = 'planet'; }
    }
    const dl = state.derelict;
    if (!dl.salvaged) {
      const d = dist(ship.x, ship.y, dl.siteX, dl.siteY);
      if (d < SHIP.scanRange && d < bestD) { bestD = d; best = dl; bestKind = 'derelict'; }
    }
    for (const an of state.anomalies) {
      const d = dist(ship.x, ship.y, an.x, an.y);
      if (d < ANOMALY.scanRange && d < bestD) { bestD = d; best = an; bestKind = 'anomaly'; }
    }
    return best ? { target: best, kind: bestKind } : null;
  }

  function scanSecondsFor(kind) {
    if (kind === 'derelict') return SHIP.derelictScanSeconds;
    if (kind === 'anomaly') return ANOMALY.scanSeconds;
    return SHIP.scanSeconds;
  }

  function spawnAnomaly() {
    const a = anomalyRng() * Math.PI * 2;
    const r = 600 + anomalyRng() * 800;
    const an = {
      x: MAP.starX + Math.cos(a) * r, y: MAP.starY + Math.sin(a) * r,
      vx: (anomalyRng() - 0.5) * 30, vy: (anomalyRng() - 0.5) * 30,
      siteX: 0, siteY: 0, born: state.elapsed,
      expires: state.elapsed + ANOMALY.lifetime,
      wobble: anomalyRng() * Math.PI * 2,
    };
    an.siteX = an.x; an.siteY = an.y;
    state.anomalies.push(an);
    pushLog('Signal anomaly detected — decode it before it fades.');
  }

  function completeScan(found) {
    const { target, kind } = found;
    if (kind === 'planet') {
      target.surveyed = true; state.surveyed += 1;
      const res = RESOURCES[target.kind];
      state.resources[target.kind] += target.amount;
      state.resources.credits += target.amount * res.price;
      if (target.kind === 'he3') ship.fuel = Math.min(SHIP.fuel, ship.fuel + 15);
      pushLog(`Surveyed ${target.name} — found ${target.amount} ${res.short} (+${target.amount * res.price} cr).`);
      pushLog(target.desc);
      return EVENT_SCAN;
    }
    if (kind === 'derelict') {
      target.salvaged = true; state.salvaged = 1;
      state.resources.relic += DERELICT.amount;
      state.resources.credits += DERELICT.amount * RESOURCES.relic.price;
      ship.hull = Math.min(SHIP.hull, ship.hull + 10);
      pushLog(`Salvaged ${DERELICT.name} — ${DERELICT.amount} Relic tech (+${DERELICT.amount * RESOURCES.relic.price} cr), hull patched +10.`);
      pushLog(DERELICT.desc);
      return EVENT_SALVAGE;
    }
    const bonus = ANOMALY.minBonus + Math.floor(anomalyRng() * (ANOMALY.maxBonus - ANOMALY.minBonus + 1));
    state.resources.credits += bonus;
    state.anomaliesScanned += 1;
    state.anomalies = state.anomalies.filter((an) => an !== target);
    pushLog(`Anomaly decoded — a dead surveyor's cache (+${bonus} cr finder bonus).`);
    return EVENT_ANOMALY;
  }

  // Steering: turn, thrust, brake. Thrust burns fuel; Helium-3 is fuel too.
  function advanceShip(dt, input) {
    const turn = input.turn || 0;
    ship.angle += turn * SHIP.turn * dt;
    ship.thrusting = !!input.thrust && ship.fuel > 0 && !ship.docked;
    if (ship.thrusting) {
      ship.vx += Math.cos(ship.angle) * SHIP.thrust * dt;
      ship.vy += Math.sin(ship.angle) * SHIP.thrust * dt;
      ship.fuel = Math.max(0, ship.fuel - SHIP.thrustFuel * dt);
      ship.docked = false;
    } else {
      ship.fuel = Math.max(0, ship.fuel - SHIP.idleFuel * dt);
    }
    if (input.brake) {
      const sp = Math.hypot(ship.vx, ship.vy);
      if (sp > 0) {
        const cut = Math.min(sp, SHIP.brake * dt);
        ship.vx -= (ship.vx / sp) * cut; ship.vy -= (ship.vy / sp) * cut;
      }
    }
    const drag = Math.exp(-0.25 * dt);
    ship.vx *= drag; ship.vy *= drag;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) { ship.vx *= SHIP.maxSpeed / speed; ship.vy *= SHIP.maxSpeed / speed; }
    ship.x = clamp(ship.x + ship.vx * dt, 80, MAP.width - 80);
    ship.y = clamp(ship.y + ship.vy * dt, 80, MAP.height - 80);
    return speed;
  }

  // Solar flare cycle: warn, then burn anything too close to the star.
  function updateFlare(dt) {
    let events = 0;
    state.flareTimer += dt;
    const cycle = state.flareTimer % FLARE.cycle;
    state.flare = cycle >= FLARE.activeAt && cycle < FLARE.endsAt ? 'active'
      : cycle >= FLARE.warnAt ? 'warning' : 'calm';
    if (state.flare === 'warning' && !state.flareWarned) {
      state.flareWarned = true; state.flareLogged = false;
      pushLog('WARNING: solar flare inbound — stay clear of the star.');
      events |= EVENT_FLARE;
    }
    if (state.flare === 'calm') state.flareWarned = false;
    if (state.flare === 'active') {
      if (!state.flareLogged) { state.flareLogged = true; pushLog('Solar flare! Hull burning near the star.'); }
      if (dist(ship.x, ship.y, MAP.starX, MAP.starY) < FLARE.dangerRadius && ship.invulnerable === 0) {
        ship.hull -= FLARE.dps * dt;
      }
    }
    return events;
  }

  // Fuel scooping: inside the corona while the star is calm, hydrogen
  // flows back into the tanks. A flare warning ends the scoop at once.
  function updateScoop(dt) {
    let events = 0;
    const dStar = dist(ship.x, ship.y, MAP.starX, MAP.starY);
    const canScoop = state.flare === 'calm' && dStar < SCOOP.radius && ship.fuel < SHIP.fuel && !ship.docked;
    if (canScoop) {
      if (!state.scooping) {
        state.scooping = true;
        pushLog('Scooping hydrogen from Sol Prime\u2019s corona…');
        events |= EVENT_SCOOP;
      }
      ship.fuel = Math.min(SHIP.fuel, ship.fuel + SCOOP.rate * dt);
    } else {
      state.scooping = false;
    }
    return events;
  }

  // Signal anomalies arrive on their own clock and fade if ignored.
  function updateAnomalies(dt) {
    state.anomalyTimer += dt;
    if (state.anomalyTimer >= ANOMALY.spawnEvery && state.anomalies.length < ANOMALY.maxActive) {
      state.anomalyTimer = 0;
      spawnAnomaly();
    }
    for (const an of [...state.anomalies]) {
      if (state.elapsed >= an.expires) {
        state.anomalies = state.anomalies.filter((x) => x !== an);
        pushLog('A signal anomaly faded before it could be decoded.');
      }
    }
  }

  // Scanning: hold E (or click) near a site to work it. Planets survey,
  // the derelict salvages, anomalies decode — each pays differently.
  function runScanning(dt, input) {
    let events = 0;
    const scannable = nearestScannable();
    if (input.scan && scannable && !ship.docked) {
      ship.scanning = true; ship.scanTarget = scannable.target; ship.scanTargetKind = scannable.kind;
      ship.scanProgress += dt / scanSecondsFor(scannable.kind);
      if (ship.scanProgress >= 1) {
        events |= completeScan(scannable);
        ship.scanning = false; ship.scanProgress = 0;
        ship.scanTarget = null; ship.scanTargetKind = null;
      }
    } else {
      ship.scanning = false; ship.scanProgress = Math.max(0, ship.scanProgress - dt * 0.5);
      ship.scanTarget = scannable ? scannable.target : null;
      ship.scanTargetKind = scannable ? scannable.kind : null;
    }
    return events;
  }

  function checkAsteroidHits() {
    let events = 0;
    for (const a of state.asteroids) {
      if (ship.invulnerable > 0 || ship.docked) break;
      if (dist(ship.x, ship.y, a.x, a.y) < a.radius + SHIP.radius) {
        ship.hull -= 12;
        ship.invulnerable = 1.2;
        ship.vx = -ship.vx * 0.5 + (ship.x - a.x) * 0.4;
        ship.vy = -ship.vy * 0.5 + (ship.y - a.y) * 0.4;
        pushLog(`Hull hit by an asteroid! Hull ${Math.max(0, Math.round(ship.hull))}%.`);
        events |= EVENT_HIT;
        break;
      }
    }
    return events;
  }

  // Docking at Haven Station: refuel, repair, and win once all 5 are surveyed.
  function tryDocking(speed) {
    let events = 0;
    const dStation = dist(ship.x, ship.y, state.station.x, state.station.y);
    if (dStation < 95 && speed < 90 && !ship.docked) {
      ship.docked = true;
      ship.vx = 0; ship.vy = 0;
      ship.fuel = SHIP.fuel;
      ship.hull = Math.min(SHIP.hull, ship.hull + 30);
      if (state.surveyed >= PLANET_DEFS.length) {
        state.won = true;
        const relicNote = state.salvaged ? ', relic tech aboard' : '';
        pushLog(`Survey complete! Docked at Haven with ${cargoValue()} cr cargo${relicNote}.`);
        events |= EVENT_WIN | EVENT_DOCK;
      } else {
        pushLog(`Docked at Haven Station — refuelled, hull patched. Survey ${state.surveyed}/5.`);
        events |= EVENT_DOCK;
      }
    }
    if (dStation >= 130) ship.docked = false;
    return events;
  }

  function checkEnd(speed) {
    let events = 0;
    if (ship.hull <= 0) {
      ship.hull = 0; state.lost = true;
      pushLog('Hull breached — the Starforge is lost.');
      events |= EVENT_OVER;
    }
    const dStation = dist(ship.x, ship.y, state.station.x, state.station.y);
    if (ship.fuel <= 0 && speed < 5 && dStation > 200 && !state.won) {
      // Stranded with no fuel and no way to reach the station.
      state.lost = true;
      pushLog('Out of fuel, adrift far from Haven Station.');
      events |= EVENT_OVER;
    }
    return events;
  }

  function step(dt, input) {
    let events = 0;
    if (state.won || state.lost) return events;
    state.elapsed += dt;
    updateBodies(dt);
    if (ship.invulnerable > 0) ship.invulnerable = Math.max(0, ship.invulnerable - dt);
    const speed = advanceShip(dt, input);
    events |= updateFlare(dt);
    events |= updateScoop(dt);
    updateAnomalies(dt);
    events |= runScanning(dt, input);
    events |= checkAsteroidHits();
    events |= tryDocking(speed);
    events |= checkEnd(speed);
    return events;
  }

  reset(1);
  return { state, reset, step, cargoValue, nearestSite };
}
