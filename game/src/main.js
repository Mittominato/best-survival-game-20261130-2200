// Emberfall Vale — boot and the one loop. Input is read every frame, the world
// advances in fixed 1/60 s steps, and the renderer paints what is there. The
// game moves between five screens: title, play, paused, game over and win.
//
// ?seed=N fixes the world. ?shot=day|gather|night|win (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { DAY, WORLD } from './config.js';
import { createRandom } from './random.js';
import {
  createWorld,
  EVENT_OVER,
  EVENT_WIN,
  EVENT_GATHERED,
  EVENT_BUILT,
  EVENT_HURT,
  EVENT_WOLF_DOWN,
  EVENT_COOKED,
  EVENT_ATE,
} from './world.js';
import {
  ACTION_CONFIRM,
  ACTION_PAUSE,
  ACTION_BUILD_FIRE,
  ACTION_BUILD_WALL,
  ACTION_TORCH,
  ACTION_COOK,
  ACTION_EAT_BERRY,
  ACTION_EAT_MEAL,
  ACTION_EAT_ROAST,
  ACTION_MUTE,
  ACTION_RESTART,
  createInput,
} from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;
const BEST_KEY = 'emberfall-vale-best-days';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, onAction);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce(`Playing. Survive until the dawn of Day ${DAY.winDay}.`);
  }

  function onAction(action) {
    if (action === ACTION_MUTE) {
      const muted = audio.toggleMute();
      world.addMessage(muted ? 'Sound off.' : 'Sound on.');
      return;
    }
    if (screen === SCREEN_TITLE) {
      if (action === ACTION_CONFIRM) startGame();
      return;
    }
    if (screen === SCREEN_OVER || screen === SCREEN_WIN) {
      if (action === ACTION_RESTART || action === ACTION_CONFIRM) startGame();
      return;
    }
    if (action === ACTION_PAUSE) {
      screen = screen === SCREEN_PAUSED ? SCREEN_PLAY : SCREEN_PAUSED;
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    if (action === ACTION_BUILD_FIRE) {
      const events = world.buildCampfire();
      if (events) audio.build();
    } else if (action === ACTION_BUILD_WALL) {
      const events = world.buildWall();
      if (events) audio.build();
    } else if (action === ACTION_TORCH) {
      const events = world.craftTorch();
      if (events) audio.build();
    } else if (action === ACTION_COOK) {
      const events = world.cook();
      if (events & EVENT_COOKED) audio.pickup();
    } else if (action === ACTION_EAT_BERRY) {
      const events = world.eat('berry');
      if (events & EVENT_ATE) audio.eat();
    } else if (action === ACTION_EAT_MEAL) {
      const events = world.eat('meal');
      if (events & EVENT_ATE) audio.eat();
    } else if (action === ACTION_EAT_ROAST) {
      const events = world.eat('roast');
      if (events & EVENT_ATE) audio.eat();
    }
  }

  function frame(now) {
    const dt = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    if (screen === SCREEN_PLAY) {
      const move = input.move();
      // Click toward a point: face it and swing the axe there.
      if (input.takeClick()) {
        const rect = canvas.getBoundingClientRect();
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;
        const camera = {
          x: Math.max(0, Math.min(WORLD.width - canvas.width, world.state.player.x - canvas.width / 2)),
          y: Math.max(0, Math.min(WORLD.height - canvas.height, world.state.player.y - canvas.height / 2)),
        };
        const wx = (input.mouse.x * scaleX + camera.x) - world.state.player.x;
        const wy = (input.mouse.y * scaleY + camera.y) - world.state.player.y;
        const len = Math.hypot(wx, wy);
        if (len > 4) {
          world.state.player.faceX = wx / len;
          world.state.player.faceY = wy / len;
        }
        const events = world.swingAxe();
        if (events & EVENT_GATHERED) audio.pickup();
        else if (events & EVENT_WOLF_DOWN) audio.wolfDown();
        else if (events) audio.chop();
      }
      accumulator += dt;
      let events = 0;
      while (accumulator >= world.STEP) {
        accumulator -= world.STEP;
        const stepEvents = world.step(world.STEP, move.x, move.y, false);
        events |= stepEvents;
        if (stepEvents & (EVENT_OVER | EVENT_WIN)) break;
      }
      if (events & EVENT_HURT) audio.hurt();
      if (events & EVENT_OVER) {
        screen = SCREEN_OVER;
        best = Math.max(best, world.state.day);
        saveBest(best);
        announce(`Game over. You survived ${world.state.day} days.`);
      } else if (events & EVENT_WIN) {
        screen = SCREEN_WIN;
        best = Math.max(best, DAY.winDay);
        saveBest(best);
        audio.win();
        announce('You survived Emberfall Vale!');
      }
    }
    renderer.draw(world.state, screen, best);
    requestAnimationFrame(frame);
  }

  announce('Emberfall Vale. Click or press Enter to play.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
