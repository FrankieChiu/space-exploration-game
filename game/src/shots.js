// The screenshot scenes behind ?shot=start|play|anomaly|end. Each one plays
// the real rules forward from a fresh world for a fixed number of steps,
// steered by a simple autopilot (turn toward the target, thrust when lined
// up, brake when close, scan when in range, dock at the station once all
// five worlds are surveyed), so every frame is what a short game really
// looks like and the same seed always gives the same frame.
//
// Authored in this session (2026-12-05) with write/edit calls: the target
// picker is split into named helpers, the steering math is unchanged, and
// the scene driver reads as a small state machine instead of one long loop.
import { MAP, SHIP, STEP } from './config.js';
import { angleDiff, dist } from './random.js';
import { EVENT_OVER, EVENT_WIN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 48;
const ANOMALY_LIMIT_SECONDS = 300;
const END_LIMIT_SECONDS = 600;
const ANOMALY_DETOUR = 320;

/** Steer the ship toward a point: turn, thrust when lined up, brake when close. */
function steerTo(state, tx, ty) {
  const s = state.ship;
  const desired = Math.atan2(ty - s.y, tx - s.x);
  const diff = angleDiff(desired, s.angle);
  const d = dist(s.x, s.y, tx, ty);
  const speed = Math.hypot(s.vx, s.vy);
  return {
    turn: Math.abs(diff) > 0.06 ? Math.sign(diff) : 0,
    thrust: Math.abs(diff) < 0.7 && !(d < 130 && speed > 90),
    brake: d < 130 && speed > 90,
    scan: false,
  };
}

// The nearest anomaly, if one is close enough to be worth the detour.
function nearestAnomaly(state) {
  const s = state.ship;
  let anomaly = null;
  let anomalyD = ANOMALY_DETOUR;
  for (const an of state.anomalies) {
    const d = dist(s.x, s.y, an.x, an.y);
    if (d < anomalyD) { anomalyD = d; anomaly = an; }
  }
  return anomaly ? { target: anomaly, dist: anomalyD } : null;
}

// The nearest unsurveyed world's scan site, or null once all are surveyed.
function nearestPlanetSite(state) {
  const s = state.ship;
  let planet = null;
  let bestD = Infinity;
  for (const p of state.planets) {
    if (p.surveyed) continue;
    const d = dist(s.x, s.y, p.siteX, p.siteY);
    if (d < bestD) { bestD = d; planet = p; }
  }
  return planet ? { target: planet, dist: bestD } : null;
}

// Pick where the autopilot flies next. `scan` marks a site to work on arrival
// (a planet, the derelict, an anomaly); the station is a place to arrive at.
function pickTarget(state, mode) {
  const s = state.ship;
  const detour = nearestAnomaly(state);
  const detourPoint = detour ? { x: detour.target.x, y: detour.target.y, scan: true } : null;
  // The derelict-first mode stages the salvage scene: straight to the ark.
  if (mode === 'derelict' && !state.derelict.salvaged) {
    const dl = state.derelict;
    const dd = dist(s.x, s.y, dl.siteX, dl.siteY);
    if (detour && detour.dist < dd) return detourPoint;
    return { x: dl.siteX, y: dl.siteY, scan: true };
  }
  // Nearest unsurveyed site first.
  const planet = nearestPlanetSite(state);
  if (planet) {
    if (detour && detour.dist < planet.dist) return detourPoint;
    return { x: planet.target.siteX, y: planet.target.siteY, scan: true };
  }
  // All surveyed: salvage the derelict, then fly home and dock.
  if (!state.derelict.salvaged) {
    if (detour) return detourPoint;
    const dl = state.derelict;
    return { x: dl.siteX, y: dl.siteY, scan: true };
  }
  if (detour) return detourPoint;
  const st = state.station;
  return { x: st.x, y: st.y, scan: false };
}

function autopilot(state, mode = 'survey') {
  const s = state.ship;
  // If a scan is running, hold still and keep scanning.
  if (s.scanning) return { turn: 0, thrust: false, brake: true, scan: true };
  const target = pickTarget(state, mode);
  if (!target) return { turn: 0, thrust: false, brake: true, scan: false };
  const d = dist(s.x, s.y, target.x, target.y);
  if (target.scan && d < SHIP.scanRange) return { turn: 0, thrust: false, brake: true, scan: true };
  if (!target.scan && d < 90) return { turn: 0, thrust: false, brake: true, scan: false };
  return steerTo(state, target.x, target.y);
}

function runUntil(world, seconds, stop) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const events = world.step(STEP, autopilot(world.state, stop && stop.mode));
    if (stop && stop.when(world, events)) break;
  }
}

/**
 * Set `world` to the named scene (start, play, anomaly or end; any other name
 * is start) and return the screen to draw over it and the best cargo to show.
 */
export function stageShot(name, world) {
  world.reset(1);
  if (name === 'anomaly') {
    // Fly straight to the derelict and freeze the frame mid-salvage.
    runUntil(world, ANOMALY_LIMIT_SECONDS, {
      mode: 'derelict',
      when: (w) => {
        const s = w.state.ship;
        return (s.scanning && s.scanTargetKind === 'derelict' && s.scanProgress > 0.15)
          || w.state.derelict.salvaged;
      },
    });
    return { screen: SCREEN_PLAY, best: world.cargoValue() };
  }
  if (name !== 'play' && name !== 'end') {
    runUntil(world, START_SECONDS);
    return { screen: SCREEN_TITLE, best: world.cargoValue() };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  runUntil(world, limit, {
    when: (w, events) => (events & EVENT_WIN) || (events & EVENT_OVER)
      || (name === 'play' && w.state.surveyed >= 2),
  });
  if (world.state.won) return { screen: SCREEN_WIN, best: world.cargoValue() };
  if (world.state.lost) return { screen: SCREEN_OVER, best: world.cargoValue() };
  return { screen: SCREEN_PLAY, best: world.cargoValue() };
}
