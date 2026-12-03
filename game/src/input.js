// Keyboard and mouse input for LOCKSTEP GP. WASD/arrows drive, Space is the
// handbrake, Shift spends boost, and holding the mouse steers toward the pointer
// for players who prefer to point the car where it should go.
export function createInput(canvas, view) {
  const keys = new Set();
  const state = {
    throttle: 0,
    steer: 0,
    handbrake: false,
    boost: false,
    mouseDown: false,
    mouseX: view.width / 2,
    mouseY: view.height / 2,
    pressed: new Set(),
    anyKey: false,
  };
  const down = (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (!keys.has(k)) state.pressed.add(k);
    keys.add(k);
    state.anyKey = true;
  };
  const up = (e) => keys.delete(e.key.toLowerCase());
  const blur = () => { keys.clear(); state.mouseDown = false; };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', blur);
  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    state.mouseX = (e.clientX - r.left) * (view.width / r.width);
    state.mouseY = (e.clientY - r.top) * (view.height / r.height);
  });
  canvas.addEventListener('pointerdown', (e) => {
    state.mouseDown = true;
    state.pressed.add('mouse');
    state.anyKey = true;
    const r = canvas.getBoundingClientRect();
    state.mouseX = (e.clientX - r.left) * (view.width / r.width);
    state.mouseY = (e.clientY - r.top) * (view.height / r.height);
  });
  window.addEventListener('pointerup', () => { state.mouseDown = false; });

  function read(carScreen, carHeading) {
    let throttle = 0;
    let steer = 0;
    if (keys.has('w') || keys.has('arrowup')) throttle += 1;
    if (keys.has('s') || keys.has('arrowdown')) throttle -= 1;
    if (keys.has('a') || keys.has('arrowleft')) steer -= 1;
    if (keys.has('d') || keys.has('arrowright')) steer += 1;
    if (state.mouseDown && carScreen) {
      const dx = state.mouseX - carScreen.x;
      const dy = state.mouseY - carScreen.y;
      if (Math.hypot(dx, dy) > 24) {
        let diff = Math.atan2(dy, dx) - carHeading;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        steer = Math.max(-1, Math.min(1, diff * 2.0));
        if (throttle === 0) throttle = 1;
      }
    }
    state.throttle = throttle;
    state.steer = steer;
    state.handbrake = keys.has(' ');
    state.boost = keys.has('shift');
    return state;
  }

  function consumePressed() {
    const out = new Set(state.pressed);
    state.pressed.clear();
    return out;
  }

  return { state, read, consumePressed };
}
