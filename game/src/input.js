// input.js — one job: turn keyboard and mouse into game intents.
// It tracks held keys, edge-triggered presses, and the mouse position and
// clicks in canvas coordinates. The game polls this once a frame; nothing
// here draws anything.

export function createInput(canvas) {
  const heldKeys = new Set();
  const freshPresses = new Set();
  const pointer = { x: 640, y: 240, down: false, clicked: false, clickX: 0, clickY: 0 };
  let sawActivity = false;

  // Map a pointer event onto the 1280x480 canvas, whatever size it is shown at.
  function canvasPoint(e) {
    const box = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - box.left) / box.width) * canvas.width,
      y: ((e.clientY - box.top) / box.height) * canvas.height,
    };
  }

  // Single-character keys are stored lowercase so 'W' and 'w' are the same.
  function keyName(e) {
    return e.key.length === 1 ? e.key.toLowerCase() : e.key;
  }

  function handleDown(e) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
      e.preventDefault();
    }
    if (!e.repeat) freshPresses.add(keyName(e));
    heldKeys.add(keyName(e));
    sawActivity = true;
  }

  function handleUp(e) {
    heldKeys.delete(keyName(e));
  }

  function handleMove(e) {
    const p = canvasPoint(e);
    pointer.x = p.x;
    pointer.y = p.y;
  }

  function handlePress(e) {
    const p = canvasPoint(e);
    pointer.x = p.x;
    pointer.y = p.y;
    pointer.down = true;
    pointer.clicked = true;
    pointer.clickX = p.x;
    pointer.clickY = p.y;
    sawActivity = true;
  }

  function handleRelease() {
    pointer.down = false;
  }

  function handleBlur() {
    heldKeys.clear();
    pointer.down = false;
  }

  window.addEventListener('keydown', handleDown);
  window.addEventListener('keyup', handleUp);
  window.addEventListener('blur', handleBlur);
  canvas.addEventListener('mousemove', handleMove);
  canvas.addEventListener('mousedown', handlePress);
  window.addEventListener('mouseup', handleRelease);

  return {
    keys: heldKeys,
    mouse: pointer,

    // True while any of the named keys is held down.
    held(...names) {
      return names.some((n) => heldKeys.has(n));
    },

    // True once, on the frame after the key went down.
    wasPressed(...names) {
      return names.some((n) => freshPresses.has(n));
    },

    // WASD / arrow movement, normalised so diagonals are not faster.
    moveVector() {
      let dx = 0;
      let dy = 0;
      if (heldKeys.has('ArrowLeft') || heldKeys.has('a')) dx -= 1;
      if (heldKeys.has('ArrowRight') || heldKeys.has('d')) dx += 1;
      if (heldKeys.has('ArrowUp') || heldKeys.has('w')) dy -= 1;
      if (heldKeys.has('ArrowDown') || heldKeys.has('s')) dy += 1;
      const len = Math.hypot(dx, dy);
      if (len > 0) {
        dx /= len;
        dy /= len;
      }
      return { dx, dy, active: len > 0 };
    },

    sprintHeld() {
      return heldKeys.has('Shift');
    },

    // Consume the click so each click fires exactly one action.
    consumeClick() {
      if (!pointer.clicked) return null;
      pointer.clicked = false;
      return { x: pointer.clickX, y: pointer.clickY };
    },

    consumeAnyKey() {
      const v = sawActivity;
      sawActivity = false;
      return v;
    },

    // Called at the end of every frame: presses only live for one frame,
    // and an unconsumed click expires instead of firing forever.
    endFrame() {
      freshPresses.clear();
      pointer.clicked = false;
    },

    destroy() {
      window.removeEventListener('keydown', handleDown);
      window.removeEventListener('keyup', handleUp);
      window.removeEventListener('blur', handleBlur);
      canvas.removeEventListener('mousemove', handleMove);
      canvas.removeEventListener('mousedown', handlePress);
      window.removeEventListener('mouseup', handleRelease);
    },
  };
}

// Hit-test helper for menu buttons (canvas coordinates).
export function hitRect(x, y, rect) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

// Layout helper: a row of equal buttons centred on the canvas.
export function buttonRow(cx, y, labels, w, h, gap) {
  const total = labels.length * w + (labels.length - 1) * gap;
  let x = cx - total / 2;
  return labels.map((label) => {
    const rect = { x, y, w, h, label };
    x += w + gap;
    return rect;
  });
}
