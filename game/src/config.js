// Starforge Drift: every tuning number, colour and place name in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.
//
// Reworked 2026-12-04, in the session that opened after the competition did:
// a sixth site worth reaching — the derelict ark SS Meridian — drifting
// signal anomalies worth decoding, and hydrogen scooping in Sol Prime's
// corona, so fuel itself becomes a route decision instead of a countdown.
//
// Authored additions 2026-12-05: the renderer-only tuning below (exhaust
// trail, star twinkle, the seeded comet) changes pictures only — no number
// here touches the rules, the prices or the win condition.
export const FIELD = { width: 1280, height: 720 };
export const MAP = { width: 3600, height: 2600, starX: 1800, starY: 1300 };
export const STEP = 1 / 60;

export const SHIP = {
  thrust: 210, turn: 3.4, brake: 260, maxSpeed: 290,
  radius: 14, hull: 100, fuel: 100,
  thrustFuel: 0.6, idleFuel: 0.02, scanRange: 175, scanSeconds: 2.0,
  derelictScanSeconds: 2.5,
};

export const RESOURCES = {
  he3: { name: 'Helium-3', short: 'He-3', price: 6, color: '#7fe7ff' },
  ti: { name: 'Titanium', short: 'Ti', price: 8, color: '#c9d4e6' },
  xeno: { name: 'Xenocrystal', short: 'Xeno', price: 25, color: '#c77dff' },
  relic: { name: 'Relic Tech', short: 'Relic', price: 30, color: '#ffd166' },
};

// Five worlds to survey, each with its own resource, colour and story.
// Orbit radius is from the central star; angles are jittered by the seed.
export const PLANET_DEFS = [
  { name: 'Vireo', kind: 'he3', amount: 26, orbit: 430, size: 46, c1: '#e8a34c', c2: '#8a4d1d', ring: false, desc: 'Amber gas giant — He-3 scooped from its storms' },
  { name: 'Kestrel', kind: 'ti', amount: 20, orbit: 620, size: 38, c1: '#9fb4c7', c2: '#4a5a70', ring: false, desc: 'Scarred metal world — titanium in its canyons' },
  { name: 'Thale', kind: 'xeno', amount: 7, orbit: 800, size: 42, c1: '#7dd8a0', c2: '#1d5c38', ring: true, desc: 'Ringed jungle world — xenocrystals in its reefs' },
  { name: 'Morrow', kind: 'he3', amount: 22, orbit: 980, size: 34, c1: '#d97b8f', c2: '#6e2438', ring: false, desc: 'Dust-red desert — He-3 trapped in its dunes' },
  { name: 'Ilyss', kind: 'xeno', amount: 8, orbit: 1160, size: 50, c1: '#8fa8ff', c2: '#2c3f8f', ring: true, desc: 'Frozen ocean world — xenocrystals under the ice' },
];

// The derelict ark: not a world, but a site worth reaching. Salvaging it pays
// in relic tech and patches the hull with spare plating.
export const DERELICT = {
  name: 'SS Meridian', kind: 'relic', amount: 3, orbit: 700, size: 30,
  desc: 'Derelict ark — relic tech in its holds, spare plating on its hull',
};

// Signal anomalies drift through the system on their own seeded stream.
// Decode one before it fades and it pays a finder bonus in credits —
// a detour that can change the route home.
export const ANOMALY = {
  spawnEvery: 40, lifetime: 35, scanRange: 160, scanSeconds: 1.5,
  minBonus: 15, maxBonus: 40, color: '#e08cff', maxActive: 1,
};

// Skimming Sol Prime's corona refuels the ship — while the star is calm.
// A flare warning ends the scoop: dive for fuel, or keep your distance.
export const SCOOP = { radius: 330, rate: 5 };

export const STATION = { name: 'Haven Station', orbit: 540, size: 26 };
export const ASTEROID_COUNT = 26;
export const FLARE = { warnAt: 42, activeAt: 47, endsAt: 54, cycle: 60, dangerRadius: 720, dps: 2.5 };

export const PALETTE = {
  backdrop: '#05070f', space: '#0a0e1e', nebula1: '#1d2a5e', nebula2: '#3a1d4e',
  star: '#ffd98a', panel: '#0d1526', panelLine: '#2a3a5e',
  text: '#eef2fa', muted: '#93a1bd', gold: '#f2c94c', cyan: '#7fe7ff',
  danger: '#ff6b5e', ok: '#7dd8a0', relic: '#ffd166', anomaly: '#e08cff',
};
export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'starforge-drift.best';
export const SITES_TO_WIN = 5;

// Renderer-only tuning: pictures, never rules.
export const TRAIL = { keep: 26, minStep: 6, maxAlpha: 0.35 };
export const COMET = { periodSeconds: 47, tailLength: 90, tailDrop: 42 };
export const TWINKLE = { base: 0.72, depth: 0.28 };
