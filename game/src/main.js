// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps, and the renderer paints what is there. The game moves
// between five screens: title, play, paused, game over and survey complete.
//
// ?seed=N fixes the star system. ?shot=start|play|anomaly|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
//
// Authored in this session (2026-12-05) with write/edit calls: the loop is
// reorganised around named helpers, the click-to-target code is split out,
// and the event fan-out is table-driven, while the screens, the staging and
// every announcement stay exactly as they were.
import { BEST_KEY, MAP, RESOURCES, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_ANOMALY, EVENT_DOCK, EVENT_FLARE, EVENT_HIT, EVENT_OVER, EVENT_SALVAGE, EVENT_SCAN, EVENT_SCOOP, EVENT_WIN } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_TARGET, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createEffects } from './effects.js';
import { createLogbook } from './logbook.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();
const effects = createEffects();
const logbook = createLogbook();
// Last seen counts, so the logbook only records a find once, when it happens.
const seen = { surveyed: 0, salvaged: 0, anomalies: 0, docked: false, flare: 'calm' };

function readBest() {
  try { return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0; }
  catch { return 0; }
}
function saveBest(value) {
  try { window.localStorage.setItem(BEST_KEY, String(value)); } catch { /* private mode */ }
}

// One event flag, one sound — and the win / loss fan-out lives in one place.
const SOUND_FOR_EVENT = [
  [EVENT_SCAN, 'scanDone'],
  [EVENT_SALVAGE, 'salvage'],
  [EVENT_ANOMALY, 'anomaly'],
  [EVENT_SCOOP, 'scoop'],
  [EVENT_HIT, 'hit'],
  [EVENT_DOCK, 'dock'],
  [EVENT_FLARE, 'flare'],
];

function playEventSounds(events) {
  for (const [flag, method] of SOUND_FOR_EVENT) {
    if (events & flag) audio[method]();
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  // One deterministic feed of the staged state, so the shot's particles are
  // the same every time the scene is painted.
  effects.clear();
  effects.sync(world.state, STEP, MAP.starX, MAP.starY);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, world.cargoValue(), false, effects);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else {
      window.__shotReady = true;
      window.__shotInfo = {
        screen: scene.screen, surveyed: world.state.surveyed,
        cargo: world.cargoValue(), resources: world.state.resources,
        hull: Math.round(world.state.ship.hull), fuel: Math.round(world.state.ship.fuel),
        log: world.state.log.length, won: world.state.won, lost: world.state.lost,
        salvaged: world.state.salvaged, anomalies: world.state.anomaliesScanned,
      };
    }
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) { status.textContent = message; }

  // Turn a screen click into a world point, then find what is near it.
  function siteNear(wx, wy) {
    for (const p of world.state.planets) {
      if (!p.surveyed && Math.hypot(wx - p.siteX, wy - p.siteY) < 60) {
        return { site: p, label: `scan site at ${p.name}` };
      }
    }
    const dl = world.state.derelict;
    if (!dl.salvaged && Math.hypot(wx - dl.siteX, wy - dl.siteY) < 60) {
      return { site: dl, label: 'salvage site at SS Meridian' };
    }
    for (const an of world.state.anomalies) {
      if (Math.hypot(wx - an.x, wy - an.y) < 60) return { site: an, label: 'signal anomaly' };
    }
    return null;
  }

  // Mouse: click scans a nearby site, docks, or drops a waypoint.
  const input = createInput(canvas, (clientX, clientY) => {
    audio.unlock();
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN) {
      startGame();
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const rect = canvas.getBoundingClientRect();
    const scale = 1280 / rect.width;
    const mx = (clientX - rect.left) * scale;
    const my = (clientY - rect.top) * scale;
    // Convert screen point to world point via the camera.
    const s = world.state.ship;
    const camX = Math.max(0, Math.min(3600 - 1280, s.x - 640));
    const camY = Math.max(0, Math.min(2600 - 720, s.y - 360));
    const wx = mx + camX;
    const wy = my + camY;
    const found = siteNear(wx, wy);
    if (found) {
      world.state.navTarget = { x: found.site.siteX ?? found.site.x, y: found.site.siteY ?? found.site.y };
      announce(`Waypoint set: ${found.label}. Fly close and hold E.`);
    } else {
      world.state.navTarget = { x: wx, y: wy };
    }
  });

  function startGame() {
    world.reset(seed);
    accumulator = 0;
    screen = SCREEN_PLAY;
    logbook.clear();
    seen.surveyed = 0; seen.salvaged = 0; seen.anomalies = 0;
    seen.docked = false; seen.flare = 'calm';
    announce('Playing. Survey all 5 worlds, salvage the derelict, then dock at Haven Station.');
  }

  function endGame(won) {
    screen = won ? SCREEN_WIN : SCREEN_OVER;
    const cargo = world.cargoValue();
    if (cargo > best) { best = cargo; saveBest(best); }
    logbook.end(won, world.state.elapsed);
    announce(won ? `Survey complete. Cargo ${cargo} credits.` : `Ship lost. Cargo ${cargo} credits. Best ${best}.`);
  }

  // T jumps the waypoint to the nearest site still worth reaching: the
  // closest unsurveyed world, the derelict while it holds relic tech, or
  // nothing once the system is worked out.
  function targetNextSite() {
    const site = world.nearestSite(Number.POSITIVE_INFINITY);
    if (site) {
      world.state.navTarget = { x: site.siteX, y: site.siteY };
      announce(`Waypoint set: scan site at ${site.name}. Fly close and hold E.`);
      return;
    }
    const dl = world.state.derelict;
    if (!dl.salvaged) {
      world.state.navTarget = { x: dl.siteX, y: dl.siteY };
      announce('Waypoint set: salvage site at SS Meridian. Fly close and hold E.');
      return;
    }
    world.state.navTarget = null;
    announce('Every site is worked. Dock at Haven Station to finish.');
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_TARGET && screen === SCREEN_PLAY) targetNextSite();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; announce('Paused.'); }
    else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) { screen = SCREEN_PLAY; announce('Playing.'); }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      // The title screen drifts over a live system.
      world.step(STEP, { turn: 0, thrust: false, brake: false, scan: false });
      effects.sync(world.state, STEP, MAP.starX, MAP.starY);
      return;
    }
    const events = world.step(STEP, input.control());
    playEventSounds(events);
    if (events & EVENT_HIT) effects.debrisAt(world.state.ship.x, world.state.ship.y);
    if (events & EVENT_DOCK) effects.ringAt(world.state.ship.x, world.state.ship.y, '#8fb8ff');
    effects.sync(world.state, STEP, MAP.starX, MAP.starY);
    trackFinds(world.state);
    if (events & EVENT_WIN) {
      effects.warpBurst(world.state.ship.x, world.state.ship.y);
      audio.win(); endGame(true);
    }
    else if (events & EVENT_OVER) endGame(false);
  }

  // Compare the world state against what the logbook already knows and
  // record each new find once, with the game clock at the moment it happened.
  function trackFinds(state) {
    if (state.surveyed > seen.surveyed) {
      seen.surveyed = state.surveyed;
      const site = state.planets.find((p) => p.surveyed && !p.logged);
      if (site) {
        site.logged = true;
        const paid = site.amount * RESOURCES[site.kind].price;
        logbook.survey(site.name, paid, state.elapsed);
      } else logbook.survey(`World ${state.surveyed}`, 0, state.elapsed);
    }
    if (state.salvaged > seen.salvaged) {
      seen.salvaged = state.salvaged;
      logbook.salvage(state.resources.relic, state.elapsed);
    }
    if (state.anomaliesScanned > seen.anomalies) {
      seen.anomalies = state.anomaliesScanned;
      logbook.anomaly(state.anomaliesScanned, state.elapsed);
    }
    if (state.ship.docked && !seen.docked) {
      seen.docked = true;
      logbook.dock('Haven Station', state.elapsed);
    } else if (!state.ship.docked) seen.docked = false;
    if (state.flare === 'warning' && seen.flare !== 'warning') {
      seen.flare = 'warning';
      logbook.flare(state.elapsed);
    } else if (state.flare === 'calm') seen.flare = 'calm';
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, world.cargoValue(), audio.isMuted(), effects, logbook);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; announce('Paused.'); }
  });

  announce('Starforge Drift. Press Space or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
