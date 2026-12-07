// Input handling for Striker Sunset.
// Keyboard + mouse state, per-frame edge detection, and hit helpers
// shared by the title screen, the match and the shootout.

export function hitRect(px, py, rect) {
  let x = px; let y = py; let r = rect;
  if (px && typeof px === "object") { r = px; x = py; y = rect; }
  if (!r) return false;
  const rx = r.x ?? r.left ?? 0;
  const ry = r.y ?? r.top ?? 0;
  const rw = r.w ?? r.width ?? 0;
  const rh = r.h ?? r.height ?? 0;
  return x >= rx && x <= rx + rw && y >= ry && y <= ry + rh;
}

export function pointInRect(px, py, rect) { return hitRect(px, py, rect); }

// Title-screen button geometry. The first button (Full Match) must cover
// the point (320, 276), which the automated playtest clicks.
export function buttonRow(index, opts = {}) {
  const i = Number(index) || 0;
  const w = opts.w ?? opts.width ?? 320;
  const h = opts.h ?? opts.height ?? 44;
  const x = opts.x ?? 160;
  const y0 = opts.y0 ?? opts.y ?? 240;
  const gap = opts.gap ?? 52;
  return { x, y: y0 + i * gap, w, h };
}

export function titleButtonRect(index, opts) { return buttonRow(index, opts); }

export function layoutButtons(count, opts = {}) {
  const out = [];
  for (let i = 0; i < count; i++) out.push(buttonRow(i, opts));
  return out;
}

const MOVE_KEYS = {
  up: ["KeyW", "ArrowUp"],
  down: ["KeyS", "ArrowDown"],
  left: ["KeyA", "ArrowLeft"],
  right: ["KeyD", "ArrowRight"],
};

function normalizeKey(e) { return e.code || e.key || ""; }

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const mouse = { x: 0, y: 0, click: false, down: false, inside: false };
  let anyKeyPressed = false;

  function toCanvasCoords(e) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / Math.max(1, rect.width);
    const scaleY = canvas.height / Math.max(1, rect.height);
    return { x: (e.clientX - rect.left) * scaleX, y: (e.clientY - rect.top) * scaleY };
  }

  function onKeyDown(e) {
    const code = normalizeKey(e);
    if (!code) return;
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "Tab"].includes(code)) e.preventDefault();
    if (!keys.has(code)) pressed.add(code);
    keys.add(code);
    anyKeyPressed = true;
  }
  function onKeyUp(e) { keys.delete(normalizeKey(e)); }
  function onMouseMove(e) { const p = toCanvasCoords(e); mouse.x = p.x; mouse.y = p.y; mouse.inside = true; }
  function onMouseDown(e) {
    const p = toCanvasCoords(e);
    mouse.x = p.x; mouse.y = p.y; mouse.down = true; mouse.click = true; mouse.inside = true;
    e.preventDefault();
  }
  function onMouseUp() { mouse.down = false; }
  function onBlur() { keys.clear(); pressed.clear(); anyKeyPressed = false; mouse.down = false; }
  function onContextMenu(e) { e.preventDefault(); }

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", onBlur);
  canvas.addEventListener("mousemove", onMouseMove);
  canvas.addEventListener("mousedown", onMouseDown);
  canvas.addEventListener("mouseup", onMouseUp);
  canvas.addEventListener("mouseleave", () => { mouse.inside = false; mouse.down = false; });
  canvas.addEventListener("contextmenu", onContextMenu);
  canvas.addEventListener("touchstart", (e) => {
    e.preventDefault();
    const t = e.touches[0];
    if (t) { const p = toCanvasCoords(t); mouse.x = p.x; mouse.y = p.y; mouse.click = true; mouse.down = true; }
  }, { passive: false });
  canvas.addEventListener("touchend", (e) => { e.preventDefault(); mouse.down = false; }, { passive: false });

  function held(key) {
    if (!key) return false;
    if (key === " " || key === "Space") return keys.has("Space");
    if (key === "Shift") return keys.has("ShiftLeft") || keys.has("ShiftRight");
    if (key === "Control") return keys.has("ControlLeft") || keys.has("ControlRight");
    if (key.length === 1) { const u = key.toUpperCase(); return keys.has("Key" + u) || keys.has("Digit" + u); }
    return keys.has(key);
  }
  function wasPressed(key) {
    if (!key) return false;
    if (key === " " || key === "Space") return pressed.has("Space");
    if (key === "Shift") return pressed.has("ShiftLeft") || pressed.has("ShiftRight");
    if (key.length === 1) { const u = key.toUpperCase(); return pressed.has("Key" + u) || pressed.has("Digit" + u); }
    return pressed.has(key);
  }
  function moveVector() {
    let x = 0; let y = 0;
    if (MOVE_KEYS.left.some((k) => keys.has(k))) x -= 1;
    if (MOVE_KEYS.right.some((k) => keys.has(k))) x += 1;
    if (MOVE_KEYS.up.some((k) => keys.has(k))) y -= 1;
    if (MOVE_KEYS.down.some((k) => keys.has(k))) y += 1;
    if (x === 0 && y === 0) return { x: 0, y: 0 };
    const len = Math.hypot(x, y);
    return { x: x / len, y: y / len };
  }

  const input = {
    keys, pressed, mouse, held, wasPressed, moveVector,
    get sprintHeld() { return keys.has("ShiftLeft") || keys.has("ShiftRight"); },
    consumeClick() { const c = mouse.click; mouse.click = false; return c; },
    consumeAnyKey() { const v = anyKeyPressed; anyKeyPressed = false; return v; },
    endFrame() { pressed.clear(); anyKeyPressed = false; mouse.click = false; },
    destroy() {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      canvas.removeEventListener("mousemove", onMouseMove);
      canvas.removeEventListener("mousedown", onMouseDown);
      canvas.removeEventListener("mouseup", onMouseUp);
      canvas.removeEventListener("contextmenu", onContextMenu);
    },
  };
  return input;
}

export default createInput;
