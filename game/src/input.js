// Keyboard and pointer input. Held keys steer and thrust; one-shot presses
// (start, pause, mute, target) are queued as bit flags and taken once by the
// loop. A mouse click scans a nearby site, docks at the station, or drops a
// waypoint marker the ship's nav arrow points at.
//
// Rework (2026-12-04, post-opening session): T jumps the waypoint to the
// nearest site still worth reaching, so the player never has to hunt the
// map for the next scan.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;
export const ACTION_TARGET = 8;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const THRUST = new Set(['ArrowUp', 'KeyW']);
const BRAKE = new Set(['ArrowDown', 'KeyS']);
const SCAN = new Set(['KeyE']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);
const TARGET = new Set(['KeyT']);

export function createInput(target, onClick) {
  let left = false; let right = false; let thrust = false; let brake = false; let scan = false;
  let actions = 0;

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (THRUST.has(event.code)) thrust = true;
    else if (BRAKE.has(event.code)) brake = true;
    else if (SCAN.has(event.code)) scan = true;
    else if (CONFIRM.has(event.code)) { if (!event.repeat) actions |= ACTION_CONFIRM; }
    else if (PAUSE.has(event.code)) { if (!event.repeat) actions |= ACTION_PAUSE; }
    else if (MUTE.has(event.code)) { if (!event.repeat) actions |= ACTION_MUTE; }
    else if (TARGET.has(event.code)) { if (!event.repeat) actions |= ACTION_TARGET; }
    else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (THRUST.has(event.code)) thrust = false;
    else if (BRAKE.has(event.code)) brake = false;
    else if (SCAN.has(event.code)) scan = false;
  });
  window.addEventListener('blur', () => { left = right = thrust = brake = scan = false; });
  target.addEventListener('pointerdown', (event) => {
    onClick(event.clientX, event.clientY);
  });

  // Authored 2026-12-05: a readable snapshot of what the player is holding,
  // for the HUD hint and for tests that drive the ship without a keyboard.
  function heldSnapshot() {
    return {
      turn: (right ? 1 : 0) - (left ? 1 : 0),
      thrust, brake, scan,
      steering: left || right,
      anyHeld: left || right || thrust || brake || scan,
    };
  }

  return {
    // The steering the world wants this frame.
    control() {
      return heldSnapshot();
    },
    // What the player is holding right now, without consuming anything.
    held() { return heldSnapshot(); },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
