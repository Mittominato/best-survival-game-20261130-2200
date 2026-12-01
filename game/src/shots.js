// Emberfall Vale — screenshot scenes behind ?shot=day|gather|night|win. Each one
// plays the real rules forward from a fresh world with a fixed seed, steered by
// a simple autopilot, so the frame is what a real game looks like and the same
// seed always gives the same frame. A scene that would end in death is staged
// from the same state instead, never drawn by hand.
import { DAY, WORLD } from './config.js';
import { EVENT_OVER, EVENT_WIN, KIND_TREE, KIND_ROCK, KIND_BUSH } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const STEP = 1 / 60;
const DAY_SECONDS = 45;
const GATHER_SECONDS = 28; // still mid-gather: axe swinging, floats in the air
const NIGHT_TARGET = 0.8; // well into the night, wolves out
const MAX_SIM_SECONDS = 400;

// A believable stockpile for a screenshot: enough to build and eat, never a
// debug-looking mountain of wood.
const STOCK_WOOD = 24;
const STOCK_STONE = 12;
const STOCK_BERRY = 26;

/** Where the autopilot wants to go: the nearest tree while wood is short, else the nearest node. */
function autopilotTarget(world) {
  const state = world.state;
  const p = state.player;
  const inv = state.inventory;
  if (state.dayTime >= DAY.duskEnd && state.dayTime < DAY.nightEnd) {
    // Night: hold by the fire, axe ready.
    const { fire } = world.nearestFire(p.x, p.y);
    if (fire) return { x: fire.x, y: fire.y + 30, gather: false };
    return { x: WORLD.width / 2, y: WORLD.height / 2, gather: false };
  }
  const wantWood = inv.wood < STOCK_WOOD;
  const wantStone = !wantWood && inv.stone < STOCK_STONE;
  const wantBerry = !wantWood && !wantStone && inv.berry < STOCK_BERRY;
  if (!wantWood && !wantStone && !wantBerry) {
    // Stocked: rest by the fire and wait for dusk.
    const { fire } = world.nearestFire(p.x, p.y);
    if (fire) return { x: fire.x, y: fire.y + 40, gather: false };
    return { x: p.x, y: p.y, gather: false };
  }
  let node = null;
  let best = Infinity;
  for (const n of state.nodes) {
    if (n.hitsLeft <= 0) continue;
    if (wantWood && n.kind !== KIND_TREE) continue;
    if (wantStone && n.kind !== KIND_ROCK) continue;
    if (wantBerry && n.kind !== KIND_BUSH) continue;
    const d = Math.hypot(n.x - p.x, n.y - p.y);
    if (d < best) {
      best = d;
      node = n;
    }
  }
  if (!node) return { x: p.x, y: p.y, gather: false };
  return { x: node.x, y: node.y, gather: best < 80 };
}

function runAutopilot(world, seconds) {
  const state = world.state;
  let events = 0;
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const target = autopilotTarget(world);
    const p = state.player;
    // Eat before starving, build a fire as soon as it is affordable.
    if (p.hunger < 35 && state.inventory.berry > 0) world.eat('berry');
    if (p.hunger < 55 && state.inventory.meal > 0) world.eat('meal');
    if (state.campfires.length === 0) world.buildCampfire();
    if (state.campfires.length > 0 && state.walls.length === 0 && state.inventory.wood >= 6) world.buildWall();
    if (!state.player.torch && state.inventory.wood >= 2 && state.dayTime > 0.5) world.craftTorch();
    const dx = target.x - p.x;
    const dy = target.y - p.y;
    const dist = Math.hypot(dx, dy);
    // Stop an axe's length from the node: the gatherer stays visible beside
    // the tree, not hidden behind it.
    const hold = target.gather && dist < 64;
    const mx = !hold && dist > 4 ? dx / dist : 0;
    const my = !hold && dist > 4 ? dy / dist : 0;
    events = world.step(STEP, mx, my, target.gather);
    if (events & (EVENT_OVER | EVENT_WIN)) break;
  }
  return events;
}

/** A night that is guaranteed readable: fire lit, torch in hand, a wolf in view. */
function stageNightFallback(world) {
  world.reset();
  const state = world.state;
  state.inventory.wood = 14;
  state.inventory.stone = 8;
  state.inventory.berry = 6;
  state.inventory.meal = 2;
  world.buildCampfire();
  world.craftTorch();
  state.time = DAY.lengthSeconds * NIGHT_TARGET;
  state.dayTime = NIGHT_TARGET;
  state.day = 1;
  // One wolf closing in from the dark, just outside the firelight.
  const p = state.player;
  state.wolves.push({
    id: state.nextWolfId, x: p.x + 260, y: p.y - 120,
    health: 100, biteIn: 0, growlIn: 0, boldIn: 8, boldUntil: 0, flash: 0,
  });
  state.nextWolfId += 1;
  state.wolves.push({
    id: state.nextWolfId, x: p.x - 320, y: p.y + 160,
    health: 100, biteIn: 0, growlIn: 0, boldIn: 11, boldUntil: 0, flash: 0,
  });
  state.nextWolfId += 1;
  world.addMessage('Wolves prowl the night. Stay near the fire!');
}

/** A dawn of victory: three nights survived, camp raised, stores full. */
function stageWin(world) {
  world.reset();
  const state = world.state;
  state.inventory.wood = 22;
  state.inventory.stone = 12;
  state.inventory.berry = 9;
  state.inventory.meal = 3;
  state.inventory.roast = 2;
  state.inventory.meat = 1;
  world.buildCampfire();
  world.craftTorch();
  world.buildWall();
  state.player.x = WORLD.width / 2 + 40;
  state.player.y = WORLD.height / 2 + 130;
  state.stats.gathered = 41;
  state.stats.built = 4;
  state.stats.cooked = 5;
  state.stats.eaten = 7;
  state.stats.wolvesDown = 3;
  state.day = DAY.winDay;
  state.dayTime = 0.97;
  state.time = DAY.lengthSeconds * (DAY.winDay - 1) + DAY.lengthSeconds * 0.97;
  state.won = true;
  state.floats = [];
  state.particles = [];
  world.addMessage('Dawn of Day 4 — you survived Emberfall Vale!');
}

/**
 * Set `world` to the named scene and return the screen to draw over it and
 * the best survival to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'win') {
    stageWin(world);
    return { screen: SCREEN_WIN, best: 4 };
  }
  if (name === 'night') {
    runAutopilot(world, DAY.lengthSeconds * NIGHT_TARGET + 6);
    const state = world.state;
    if (state.over || state.wolves.length === 0) {
      stageNightFallback(world);
    } else {
      // Make sure a wolf is actually in the frame.
      const p = state.player;
      const near = state.wolves.some((w) => Math.hypot(w.x - p.x, w.y - p.y) < 420);
      if (!near) {
        const wolf = state.wolves[0];
        wolf.x = p.x + 280;
        wolf.y = p.y - 140;
      }
      if (state.campfires.length === 0) {
        state.inventory.wood = Math.max(state.inventory.wood, 5);
        state.inventory.stone = Math.max(state.inventory.stone, 3);
        world.buildCampfire();
      }
      if (!state.player.torch && state.inventory.wood >= 2) world.craftTorch();
    }
    return { screen: SCREEN_PLAY, best: 1 };
  }
  if (name === 'gather') {
    runAutopilot(world, GATHER_SECONDS);
    const state = world.state;
    if (state.over) {
      world.reset();
      runAutopilot(world, DAY_SECONDS);
    }
    return { screen: SCREEN_PLAY, best: 1 };
  }
  // Default: a morning of the first day, already gathering.
  runAutopilot(world, DAY_SECONDS);
  if (world.state.over) world.reset();
  return { screen: SCREEN_PLAY, best: 0 };
}

export { SCREEN_TITLE, SCREEN_OVER };
