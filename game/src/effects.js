// Particle effects for Starforge Drift: exhaust motes, scan sparks, flare
// embers, docking rings and impact debris. Everything here is drawn with
// plain canvas shapes, no images and no network. The system is deterministic:
// its own seeded stream decides every jitter, so the same game state always
// paints the same particles.
//
// Authored in this session (2026-12-05) with write/edit calls. The renderer
// asks for a picture of the particles, the loop feeds the system one fixed
// step at a time, and nothing in here reads the clock or Math.random.
import { createRandom } from './random.js';

const POOL_MAX = 420;
const EXHAUST_PER_STEP = 2;
const SPARK_PER_STEP = 1;
const EMBER_PER_STEP = 3;

// One particle: a point with a velocity, a fading life and a draw kind.
function makeParticle(x, y, vx, vy, life, size, color, kind) {
  return { x, y, vx, vy, life, maxLife: life, size, color, kind, spin: 0, spinRate: 0 };
}

export function createEffects() {
  const rng = createRandom(987654321);
  const pool = [];
  let stepCount = 0;

  function push(p) {
    if (pool.length >= POOL_MAX) pool.shift();
    pool.push(p);
  }

  function jitter(amount) {
    return (rng() - 0.5) * amount;
  }

  function exhaustAt(ship) {
    const backX = ship.x - Math.cos(ship.angle) * 14;
    const backY = ship.y - Math.sin(ship.angle) * 14;
    for (let i = 0; i < EXHAUST_PER_STEP; i += 1) {
      const speed = 60 + rng() * 90;
      push(makeParticle(
        backX + jitter(6), backY + jitter(6),
        -Math.cos(ship.angle) * speed + jitter(30),
        -Math.sin(ship.angle) * speed + jitter(30),
        0.35 + rng() * 0.25,
        1.5 + rng() * 2.5,
        rng() < 0.5 ? '#ffd98a' : '#ff8a5e',
        'mote',
      ));
    }
  }

  function sparksAt(target, color) {
    for (let i = 0; i < SPARK_PER_STEP; i += 1) {
      const a = rng() * Math.PI * 2;
      const r = 8 + rng() * 22;
      push(makeParticle(
        target.siteX + Math.cos(a) * r, target.siteY + Math.sin(a) * r,
        Math.cos(a) * 40 + jitter(20), Math.sin(a) * 40 + jitter(20),
        0.3 + rng() * 0.3,
        1 + rng() * 2,
        color,
        'spark',
      ));
    }
  }

  function embersNear(starX, starY) {
    for (let i = 0; i < EMBER_PER_STEP; i += 1) {
      const a = rng() * Math.PI * 2;
      const r = 120 + rng() * 160;
      push(makeParticle(
        starX + Math.cos(a) * r, starY + Math.sin(a) * r,
        Math.cos(a + Math.PI / 2) * 25 + jitter(10),
        Math.sin(a + Math.PI / 2) * 25 + jitter(10),
        0.6 + rng() * 0.5,
        1.5 + rng() * 2,
        rng() < 0.5 ? '#ff6b5e' : '#ffb35e',
        'ember',
      ));
    }
  }

  function ringAt(x, y, color) {
    const p = makeParticle(x, y, 0, 0, 0.9, 6, color, 'ring');
    p.spinRate = 0;
    push(p);
  }

  // A celebration burst for a win or a safe docking: one expanding ring
  // and a fan of gold shards. Spawned once per event, never per frame.
  function warpBurst(x, y) {
    ringAt(x, y, '#ffd166');
    for (let i = 0; i < 16; i += 1) {
      const a = (i / 16) * Math.PI * 2 + rng() * 0.2;
      const speed = 120 + rng() * 160;
      const p = makeParticle(
        x, y,
        Math.cos(a) * speed, Math.sin(a) * speed,
        0.7 + rng() * 0.4,
        2 + rng() * 2.5,
        i % 3 === 0 ? '#8fb8ff' : '#ffd166',
        'shard',
      );
      p.spin = rng() * Math.PI * 2;
      p.spinRate = (rng() - 0.5) * 10;
      push(p);
    }
  }

  function debrisAt(x, y) {
    for (let i = 0; i < 10; i += 1) {
      const a = rng() * Math.PI * 2;
      const speed = 50 + rng() * 140;
      const p = makeParticle(
        x, y,
        Math.cos(a) * speed, Math.sin(a) * speed,
        0.5 + rng() * 0.5,
        2 + rng() * 3,
        '#c9d4e6',
        'shard',
      );
      p.spin = rng() * Math.PI * 2;
      p.spinRate = (rng() - 0.5) * 12;
      push(p);
    }
  }

  // Feed one fixed step of world state into the system. Spawning is gated
  // on the state, never on wall time, so replays stay identical.
  function sync(state, dt, starX, starY) {
    stepCount += 1;
    const ship = state.ship;
    if (ship.thrusting && !ship.docked) exhaustAt(ship);
    if (ship.scanning && ship.scanTarget) {
      const color = ship.scanTargetKind === 'derelict' ? '#ffd166'
        : ship.scanTargetKind === 'anomaly' ? '#e08cff' : '#7fe7ff';
      sparksAt(ship.scanTarget, color);
    }
    if (state.flare === 'active') embersNear(starX, starY);
    if (ship.docked && stepCount % 30 === 0) ringAt(ship.x, ship.y, '#8fb8ff');
    update(dt);
  }

  function update(dt) {
    for (let i = pool.length - 1; i >= 0; i -= 1) {
      const p = pool[i];
      p.life -= dt;
      if (p.life <= 0) { pool.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.exp(-1.2 * dt);
      p.vy *= Math.exp(-1.2 * dt);
      p.spin += p.spinRate * dt;
      if (p.kind === 'ring') p.size += 90 * dt;
    }
  }

  function drawMote(ctx, p, alpha) {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawSpark(ctx, p, alpha) {
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = p.color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
    ctx.lineTo(p.x + p.vx * 0.03, p.y + p.vy * 0.03);
    ctx.stroke();
  }

  function drawShard(ctx, p, alpha) {
    ctx.globalAlpha = alpha;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.spin);
    ctx.fillStyle = p.color;
    ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
    ctx.restore();
  }

  function drawRing(ctx, p, alpha) {
    ctx.globalAlpha = alpha * 0.8;
    ctx.strokeStyle = p.color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.stroke();
  }

  function draw(ctx) {
    for (const p of pool) {
      const alpha = Math.max(0, p.life / p.maxLife);
      if (p.kind === 'mote' || p.kind === 'ember') drawMote(ctx, p, alpha);
      else if (p.kind === 'spark') drawSpark(ctx, p, alpha);
      else if (p.kind === 'shard') drawShard(ctx, p, alpha);
      else if (p.kind === 'ring') drawRing(ctx, p, alpha);
    }
    ctx.globalAlpha = 1;
  }

  function count() { return pool.length; }

  function clear() { pool.length = 0; }

  return { sync, update, draw, count, clear, debrisAt, ringAt, warpBurst };
}
