// Emberfall Vale — keyboard and mouse. Reads WASD/arrows for movement, the
// mouse for gathering and fighting, and single keys for build, craft and eat.
export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_BUILD_FIRE = 'buildFire';
export const ACTION_BUILD_WALL = 'buildWall';
export const ACTION_TORCH = 'torch';
export const ACTION_COOK = 'cook';
export const ACTION_EAT_BERRY = 'eatBerry';
export const ACTION_EAT_MEAL = 'eatMeal';
export const ACTION_EAT_ROAST = 'eatRoast';
export const ACTION_MUTE = 'mute';
export const ACTION_RESTART = 'restart';

const KEY_ACTIONS = {
  Enter: ACTION_CONFIRM,
  ' ': ACTION_CONFIRM,
  Escape: ACTION_PAUSE,
  KeyB: ACTION_BUILD_FIRE,
  KeyN: ACTION_BUILD_WALL,
  KeyT: ACTION_TORCH,
  KeyC: ACTION_COOK,
  Digit1: ACTION_EAT_BERRY,
  Digit2: ACTION_EAT_MEAL,
  Digit3: ACTION_EAT_ROAST,
  KeyM: ACTION_MUTE,
  KeyR: ACTION_RESTART,
};

export function createInput(canvas, onAction) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, down: false, clicked: false };

  function keydown(event) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.code)) {
      event.preventDefault();
    }
    if (!event.repeat) {
      keys.add(event.code);
      const action = KEY_ACTIONS[event.code];
      if (action) onAction(action);
    }
  }

  function keyup(event) {
    keys.delete(event.code);
  }

  function blur() {
    keys.clear();
  }

  function mousemove(event) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = event.clientX - rect.left;
    mouse.y = event.clientY - rect.top;
  }

  function mousedown(event) {
    mousemove(event);
    mouse.down = true;
    mouse.clicked = true;
    onAction(ACTION_CONFIRM);
  }

  function mouseup() {
    mouse.down = false;
  }

  window.addEventListener('keydown', keydown);
  window.addEventListener('keyup', keyup);
  window.addEventListener('blur', blur);
  canvas.addEventListener('mousemove', mousemove);
  canvas.addEventListener('mousedown', mousedown);
  window.addEventListener('mouseup', mouseup);

  return {
    /** Movement vector from the keys held, in screen space. */
    move() {
      let x = 0;
      let y = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
      return { x, y };
    },
    mouse,
    /** True once per click, for the axe swing. */
    takeClick() {
      const clicked = mouse.clicked;
      mouse.clicked = false;
      return clicked;
    },
    destroy() {
      window.removeEventListener('keydown', keydown);
      window.removeEventListener('keyup', keyup);
      window.removeEventListener('blur', blur);
      canvas.removeEventListener('mousemove', mousemove);
      canvas.removeEventListener('mousedown', mousedown);
      window.removeEventListener('mouseup', mouseup);
    },
  };
}
