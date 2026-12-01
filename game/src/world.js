// Emberfall Vale — the world and its rules. World state, gathering, building,
// crafting, wolves, hunger and the day-night rhythm live here; drawing lives
// in render.js and input lives in input.js.
import {
  WORLD,
  DAY,
  PLAYER,
  WOLF,
  GATHER,
  PACK,
  COST,
  FOOD,
  FIRE,
} from './config.js';

export const KIND_TREE = 'tree';
export const KIND_ROCK = 'rock';
export const KIND_BUSH = 'bush';

export const EVENT_NONE = 0;
export const EVENT_HIT = 1 << 0;
export const EVENT_GATHERED = 1 << 1;
export const EVENT_OVER = 1 << 2;
export const EVENT_WIN = 1 << 3;
export const EVENT_BUILT = 1 << 4;
export const EVENT_HURT = 1 << 5;
export const EVENT_WOLF_DOWN = 1 << 6;
export const EVENT_COOKED = 1 << 7;
export const EVENT_ATE = 1 << 8;

const STEP = 1 / 60;

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function randomSpot(random, margin) {
  return {
    x: random.range(margin, WORLD.width - margin),
    y: random.range(margin, WORLD.height - margin),
  };
}

function insidePond(x, y) {
  const dx = (x - WORLD.pond.x) / WORLD.pond.rx;
  const dy = (y - WORLD.pond.y) / WORLD.pond.ry;
  return dx * dx + dy * dy < 1.15;
}

function makeNode(kind, random, id) {
  const spot = randomSpot(random, 90);
  return {
    id,
    kind,
    x: spot.x,
    y: spot.y,
    hitsLeft: kind === KIND_TREE ? GATHER.treeHits : kind === KIND_ROCK ? GATHER.rockHits : GATHER.bushHits,
    maxHits: kind === KIND_TREE ? GATHER.treeHits : kind === KIND_ROCK ? GATHER.rockHits : GATHER.bushHits,
    regrowIn: 0,
    sway: random.range(0, Math.PI * 2),
    size: random.range(0.85, 1.25),
  };
}

function scatterNodes(random, kind, count, startId) {
  const nodes = [];
  let guard = 0;
  while (nodes.length < count && guard < count * 40) {
    guard += 1;
    const node = makeNode(kind, random, startId + nodes.length);
    if (insidePond(node.x, node.y)) continue;
    if (distance(node.x, node.y, WORLD.width / 2, WORLD.height / 2) < 170) continue;
    nodes.push(node);
  }
  return nodes;
}

function scatterTufts(random) {
  const tufts = [];
  for (let i = 0; i < 420; i += 1) {
    const spot = randomSpot(random, 30);
    tufts.push({ x: spot.x, y: spot.y, kind: random.pick(['grass', 'grass', 'flower', 'pebble']), shade: random.range(0, 1) });
  }
  return tufts;
}

export function createWorld(random) {
  const state = {
    time: 0, // seconds since the run began
    day: 1,
    dayTime: 0.08, // 0..1 through the current day: morning
    player: {
      x: WORLD.width / 2,
      y: WORLD.height / 2 + 60,
      faceX: 0,
      faceY: 1,
      health: PLAYER.maxHealth,
      hunger: PLAYER.maxHunger,
      torch: false,
      swing: 0, // seconds left on the axe swing animation
      cookIn: 0, // seconds until the fire is free to cook again
      hurtFlash: 0,
    },
    inventory: { wood: 0, stone: 0, berry: 0, meat: 0, meal: 0, roast: 0 },
    campfires: [],
    walls: [],
    wolves: [],
    nodes: [],
    tufts: scatterTufts(random),
    particles: [],
    floats: [], // floating "+1 Wood" labels
    messages: [],
    stats: { gathered: 0, built: 0, wolvesDown: 0, cooked: 0, eaten: 0 },
    over: false,
    won: false,
    nextWolfId: 1,
    nextNodeId: 1,
  };
  state.nodes = [
    ...scatterNodes(random, KIND_TREE, WORLD.treeCount, 1),
    ...scatterNodes(random, KIND_ROCK, WORLD.rockCount, 1000),
    ...scatterNodes(random, KIND_BUSH, WORLD.bushCount, 2000),
  ];
  state.nextNodeId = 3000;

  function addMessage(text) {
    state.messages.unshift({ text, at: state.time });
    if (state.messages.length > 5) state.messages.pop();
  }

  function addFloat(x, y, text, color) {
    state.floats.push({ x, y, text, color, life: 1.1 });
  }

  function addParticles(x, y, color, count) {
    for (let i = 0; i < count; i += 1) {
      const angle = random.range(0, Math.PI * 2);
      const speed = random.range(40, 150);
      state.particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 40,
        life: random.range(0.35, 0.8),
        maxLife: 0.8,
        color,
        size: random.range(2, 5),
      });
    }
  }

  function nearestFire(x, y) {
    let best = null;
    let bestDist = Infinity;
    for (const fire of state.campfires) {
      const d = distance(x, y, fire.x, fire.y);
      if (d < bestDist) {
        bestDist = d;
        best = fire;
      }
    }
    return { fire: best, dist: bestDist };
  }

  function nearestWolf(x, y, range) {
    let best = null;
    let bestDist = range;
    for (const wolf of state.wolves) {
      const d = distance(x, y, wolf.x, wolf.y);
      if (d < bestDist) {
        bestDist = d;
        best = wolf;
      }
    }
    return best;
  }

  function nearestNode(x, y, range) {
    let best = null;
    let bestDist = range;
    for (const node of state.nodes) {
      if (node.hitsLeft <= 0) continue;
      const d = distance(x, y, node.x, node.y);
      if (d < bestDist) {
        bestDist = d;
        best = node;
      }
    }
    return best;
  }

  function isNight() {
    return state.dayTime >= DAY.duskEnd && state.dayTime < DAY.nightEnd;
  }

  function isDusk() {
    return state.dayTime >= DAY.dayEnd && state.dayTime < DAY.duskEnd;
  }

  function isDay() {
    return state.dayTime < DAY.dayEnd;
  }

  function spawnWolves(count) {
    for (let i = 0; i < count; i += 1) {
      const edge = random.int(0, 3);
      const spot = edge === 0 ? { x: random.range(60, WORLD.width - 60), y: 70 }
        : edge === 1 ? { x: random.range(60, WORLD.width - 60), y: WORLD.height - 70 }
        : edge === 2 ? { x: 70, y: random.range(60, WORLD.height - 60) }
        : { x: WORLD.width - 70, y: random.range(60, WORLD.height - 60) };
      state.wolves.push({
        id: state.nextWolfId,
        x: spot.x,
        y: spot.y,
        health: WOLF.maxHealth,
        biteIn: random.range(0, 0.8),
        growlIn: random.range(0.2, 2.5),
        boldIn: random.range(WOLF.boldAfterSeconds * 0.6, WOLF.boldAfterSeconds),
        boldUntil: 0,
        flash: 0,
      });
      state.nextWolfId += 1;
    }
    addMessage(count === 1 ? 'Something howls in the dark…' : `${count} wolves prowl the night. Stay near the fire!`);
  }

  function respawnAtDawn() {
    const trees = scatterNodes(random, KIND_TREE, GATHER.treeRespawnAtDawn, state.nextNodeId);
    state.nextNodeId += trees.length;
    const rocks = scatterNodes(random, KIND_ROCK, GATHER.rockRespawnAtDawn, state.nextNodeId);
    state.nextNodeId += rocks.length;
    state.nodes.push(...trees, ...rocks);
    addMessage('Dawn breaks. The vale stirs again — new trees and stones appear.');
  }

  function gather(node) {
    const kind = node.kind === KIND_TREE ? 'wood' : node.kind === KIND_ROCK ? 'stone' : 'berry';
    if (state.inventory[kind] >= PACK[kind]) {
      addFloat(node.x, node.y - 46, 'Pack full!', '#e8ecf0');
      return EVENT_NONE;
    }
    node.hitsLeft -= 1;
    if (node.kind === KIND_TREE) {
      state.inventory.wood += 1;
      state.stats.gathered += 1;
      addFloat(node.x, node.y - 46, '+1 Wood', '#ffd27d');
      addParticles(node.x, node.y - 20, '#8a6b3d', 8);
    } else if (node.kind === KIND_ROCK) {
      state.inventory.stone += 1;
      state.stats.gathered += 1;
      addFloat(node.x, node.y - 40, '+1 Stone', '#cfd6dd');
      addParticles(node.x, node.y - 12, '#9aa5ad', 8);
    } else {
      state.inventory.berry += 1;
      state.stats.gathered += 1;
      addFloat(node.x, node.y - 30, '+1 Berry', '#ff7d9c');
      addParticles(node.x, node.y - 10, '#e85d75', 6);
    }
    if (node.hitsLeft <= 0) {
      if (node.kind === KIND_BUSH) {
        node.regrowIn = GATHER.bushRegrowSeconds;
        node.hitsLeft = 0;
      } else {
        state.nodes = state.nodes.filter((n) => n !== node);
      }
    }
    return EVENT_GATHERED;
  }

  function swingAxe() {
    const p = state.player;
    if (p.swing > 0) return EVENT_NONE;
    p.swing = 0.32;
    const wolf = nearestWolf(p.x + p.faceX * 40, p.y + p.faceY * 40, PLAYER.attackRange + 30);
    if (wolf) {
      wolf.health -= PLAYER.attackDamage;
      wolf.flash = 0.25;
      const away = Math.max(1, distance(p.x, p.y, wolf.x, wolf.y));
      wolf.x += ((wolf.x - p.x) / away) * 26;
      wolf.y += ((wolf.y - p.y) / away) * 26;
      addParticles(wolf.x, wolf.y, '#ffe08a', 10);
      if (wolf.health <= 0) {
        state.wolves = state.wolves.filter((w) => w !== wolf);
        state.stats.wolvesDown += 1;
        state.inventory.meat += 2;
        addFloat(wolf.x, wolf.y - 30, 'Wolf driven off! +2 Meat', '#ffd27d');
        addMessage('The wolf flees into the dark. You take its meat — cook it at the fire.');
        return EVENT_WOLF_DOWN;
      }
      return EVENT_HIT;
    }
    const node = nearestNode(p.x + p.faceX * 30, p.y + p.faceY * 30, PLAYER.gatherRange);
    if (node) return gather(node);
    return EVENT_NONE;
  }

  function buildCampfire() {
    const inv = state.inventory;
    if (inv.wood < COST.campfire.wood || inv.stone < COST.campfire.stone) {
      addMessage(`Campfire needs ${COST.campfire.wood} wood and ${COST.campfire.stone} stone.`);
      return EVENT_NONE;
    }
    const p = state.player;
    for (const fire of state.campfires) {
      if (distance(p.x, p.y, fire.x, fire.y) < 120) {
        addMessage('Too close to another campfire.');
        return EVENT_NONE;
      }
    }
    inv.wood -= COST.campfire.wood;
    inv.stone -= COST.campfire.stone;
    state.campfires.push({ x: p.x + p.faceX * 46, y: p.y + p.faceY * 46, lit: true });
    state.stats.built += 1;
    addFloat(p.x, p.y - 44, 'Campfire built!', '#ffb347');
    addParticles(p.x + p.faceX * 46, p.y + p.faceY * 46, '#ff9d45', 16);
    addMessage('Campfire lit. Its light keeps wolves away and heals you nearby.');
    return EVENT_BUILT;
  }

  function buildWall() {
    const inv = state.inventory;
    if (inv.wood < COST.wall.wood) {
      addMessage(`A wall needs ${COST.wall.wood} wood.`);
      return EVENT_NONE;
    }
    const p = state.player;
    inv.wood -= COST.wall.wood;
    state.walls.push({
      x: p.x + p.faceX * 64,
      y: p.y + p.faceY * 64,
      angle: Math.abs(p.faceX) > Math.abs(p.faceY) ? 0 : Math.PI / 2,
    });
    state.stats.built += 1;
    addFloat(p.x, p.y - 44, 'Wall built!', '#d8b98a');
    addMessage('Wooden wall raised. Wolves must walk around it.');
    return EVENT_BUILT;
  }

  function craftTorch() {
    const inv = state.inventory;
    if (state.player.torch) {
      addMessage('You already carry a torch.');
      return EVENT_NONE;
    }
    if (inv.wood < COST.torch.wood) {
      addMessage(`A torch needs ${COST.torch.wood} wood.`);
      return EVENT_NONE;
    }
    inv.wood -= COST.torch.wood;
    state.player.torch = true;
    addFloat(state.player.x, state.player.y - 44, 'Torch crafted!', '#ffd27d');
    addMessage('Torch lit. Its glow follows you through the night.');
    return EVENT_BUILT;
  }

  function cook() {
    const { fire, dist } = nearestFire(state.player.x, state.player.y);
    if (!fire || dist > FIRE.cookRange) {
      addMessage('Cooking needs a campfire — stand beside one.');
      return EVENT_NONE;
    }
    if (state.player.cookIn > 0) return EVENT_NONE; // one thing on the fire at a time
    const inv = state.inventory;
    if (inv.meat >= COST.cookRoastMeat && inv.roast < PACK.roast) {
      inv.meat -= COST.cookRoastMeat;
      inv.roast += 1;
      state.stats.cooked += 1;
      state.player.cookIn = PLAYER.cookCooldownSeconds;
      addFloat(fire.x, fire.y - 40, '+1 Roast', '#ffb347');
      addParticles(fire.x, fire.y - 10, '#ff9d45', 8);
      return EVENT_COOKED;
    }
    if (inv.berry >= COST.cookMealBerries && inv.meal < PACK.meal) {
      inv.berry -= COST.cookMealBerries;
      inv.meal += 1;
      state.stats.cooked += 1;
      state.player.cookIn = PLAYER.cookCooldownSeconds;
      addFloat(fire.x, fire.y - 40, '+1 Cooked Meal', '#ffb347');
      addParticles(fire.x, fire.y - 10, '#ff9d45', 8);
      return EVENT_COOKED;
    }
    addMessage('Nothing to cook: bring berries (2) or meat (1) to the fire.');
    return EVENT_NONE;
  }

  function eat(kind) {
    const p = state.player;
    const inv = state.inventory;
    if (kind === 'berry' && inv.berry > 0) {
      inv.berry -= 1;
      p.hunger = clamp(p.hunger + FOOD.berryHunger, 0, PLAYER.maxHunger);
      state.stats.eaten += 1;
      addFloat(p.x, p.y - 44, `+${FOOD.berryHunger} Hunger`, '#ff7d9c');
      return EVENT_ATE;
    }
    if (kind === 'meal' && inv.meal > 0) {
      inv.meal -= 1;
      p.hunger = clamp(p.hunger + FOOD.mealHunger, 0, PLAYER.maxHunger);
      p.health = clamp(p.health + FOOD.mealHeal, 0, PLAYER.maxHealth);
      state.stats.eaten += 1;
      addFloat(p.x, p.y - 44, `+${FOOD.mealHunger} Hunger  +${FOOD.mealHeal} Health`, '#ffb347');
      return EVENT_ATE;
    }
    if (kind === 'roast' && inv.roast > 0) {
      inv.roast -= 1;
      p.hunger = clamp(p.hunger + FOOD.roastHunger, 0, PLAYER.maxHunger);
      p.health = clamp(p.health + FOOD.roastHeal, 0, PLAYER.maxHealth);
      state.stats.eaten += 1;
      addFloat(p.x, p.y - 44, `+${FOOD.roastHunger} Hunger  +${FOOD.roastHeal} Health`, '#ff9d45');
      return EVENT_ATE;
    }
    if (kind === 'meat' && inv.meat > 0) {
      inv.meat -= 1;
      p.hunger = clamp(p.hunger + FOOD.meatHunger, 0, PLAYER.maxHunger);
      addFloat(p.x, p.y - 44, `+${FOOD.meatHunger} Hunger (raw…)`, '#d8a0a0');
      addMessage('Raw meat barely helps. Cook it at a campfire.');
      return EVENT_ATE;
    }
    return EVENT_NONE;
  }

  function stepWolves(dt) {
    const p = state.player;
    for (const wolf of state.wolves) {
      wolf.flash = Math.max(0, wolf.flash - dt);
      wolf.growlIn -= dt;
      // Hunger makes a wolf brave: after circling the fire a while it dashes
      // straight in for a few seconds, firelight or not.
      wolf.boldIn -= dt;
      const bold = state.time < wolf.boldUntil;
      if (!bold && wolf.boldIn <= 0) {
        wolf.boldUntil = state.time + WOLF.boldDurationSeconds;
        wolf.boldIn = random.range(WOLF.boldAfterSeconds * 0.8, WOLF.boldAfterSeconds * 1.4);
        addMessage('A wolf bares its teeth and charges through the firelight!');
      }
      const dPlayer = distance(wolf.x, wolf.y, p.x, p.y);
      const { fire, dist: dFire } = nearestFire(wolf.x, wolf.y);
      let tx = p.x;
      let ty = p.y;
      let speed = WOLF.speed;
      if (!bold && fire && dFire < WOLF.fireKeepAway) {
        // Firelight drives the wolf back to the dark.
        const away = Math.max(1, dFire);
        tx = wolf.x + ((wolf.x - fire.x) / away) * 200;
        ty = wolf.y + ((wolf.y - fire.y) / away) * 200;
        speed = WOLF.speed * 0.9;
      } else if (dPlayer > WOLF.chaseRange) {
        // Out of scent: circle the clearing slowly.
        const cx = WORLD.width / 2;
        const cy = WORLD.height / 2;
        const orbit = Math.atan2(wolf.y - cy, wolf.x - cx) + dt * 0.12;
        tx = cx + Math.cos(orbit) * 620;
        ty = cy + Math.sin(orbit) * 420;
        speed = WOLF.speed * 0.45;
      }
      // Walls block wolves: stop short of any wall segment in the way.
      let nx = wolf.x;
      let ny = wolf.y;
      const dist = Math.max(1, distance(wolf.x, wolf.y, tx, ty));
      const stepX = ((tx - wolf.x) / dist) * speed * dt;
      const stepY = ((ty - wolf.y) / dist) * speed * dt;
      nx += stepX;
      ny += stepY;
      for (const wall of state.walls) {
        const along = wall.angle === 0
          ? Math.abs(ny - wall.y) < 26 && Math.abs(nx - wall.x) < 52
          : Math.abs(nx - wall.x) < 26 && Math.abs(ny - wall.y) < 52;
        if (along) {
          nx = wolf.x;
          ny = wolf.y;
          break;
        }
      }
      wolf.x = clamp(nx, 30, WORLD.width - 30);
      wolf.y = clamp(ny, 30, WORLD.height - 30);
      wolf.biteIn -= dt;
      if (dPlayer < WOLF.radius + PLAYER.radius + 8 && wolf.biteIn <= 0) {
        wolf.biteIn = WOLF.biteCooldown;
        p.health -= WOLF.biteDamage;
        p.hurtFlash = 0.5;
        addParticles(p.x, p.y, '#ff5d5d', 10);
        addFloat(p.x, p.y - 44, `-${WOLF.biteDamage} Health`, '#ff5d5d');
        if (p.health <= 0) {
          p.health = 0;
          state.over = true;
        }
      }
    }
  }

  function step(dt, moveX, moveY, autoGather) {
    if (state.over || state.won) return EVENT_NONE;
    let events = EVENT_NONE;
    state.time += dt;
    const prevTime = state.dayTime;
    state.dayTime = (state.time % DAY.lengthSeconds) / DAY.lengthSeconds;
    const newDay = Math.floor(state.time / DAY.lengthSeconds) + 1;
    if (newDay !== state.day) {
      state.day = newDay;
      if (state.day >= DAY.winDay) {
        state.won = true;
        return EVENT_WIN;
      }
      respawnAtDawn();
    }
    // Dusk warning, once per day.
    if (prevTime < DAY.dayEnd && state.dayTime >= DAY.dayEnd) {
      addMessage('Dusk falls. Wolves will come — light a fire or raise walls.');
    }
    // Nightfall: the wolves arrive.
    if (prevTime < DAY.duskEnd && state.dayTime >= DAY.duskEnd) {
      spawnWolves(WOLF.nightSpawn + (state.day - 1));
    }
    // Dawn: the wolves slip away.
    if (prevTime < DAY.nightEnd && state.dayTime >= DAY.nightEnd) {
      if (state.wolves.length > 0) {
        state.wolves = [];
        addMessage('Dawn chases the wolves away. You survived the night.');
      }
    }

    const p = state.player;
    const len = Math.hypot(moveX, moveY);
    if (len > 0.01) {
      const nx = clamp(p.x + (moveX / len) * PLAYER.speed * dt, 30, WORLD.width - 30);
      const ny = clamp(p.y + (moveY / len) * PLAYER.speed * dt, 30, WORLD.height - 30);
      if (!insidePond(nx, p.y)) p.x = nx;
      if (!insidePond(p.x, ny)) p.y = ny;
      p.faceX = moveX / len;
      p.faceY = moveY / len;
    }
    p.swing = Math.max(0, p.swing - dt);
    p.cookIn = Math.max(0, p.cookIn - dt);
    p.hurtFlash = Math.max(0, p.hurtFlash - dt);

    // Hunger is the slow clock: eat, or it eats you.
    p.hunger -= PLAYER.hungerDrainPerSecond * dt;
    if (p.hunger <= 0) {
      p.hunger = 0;
      p.health -= PLAYER.starveDamagePerSecond * dt;
      if (p.health <= 0) {
        p.health = 0;
        state.over = true;
        return events | EVENT_OVER;
      }
    }
    // A campfire's warmth slowly mends you.
    const { dist: dFire } = nearestFire(p.x, p.y);
    if (dFire < FIRE.healRange && p.health < PLAYER.maxHealth) {
      p.health = Math.min(PLAYER.maxHealth, p.health + PLAYER.fireHealPerSecond * dt);
    }

    // Berry bushes grow back.
    for (const node of state.nodes) {
      if (node.kind === KIND_BUSH && node.hitsLeft === 0) {
        node.regrowIn -= dt;
        if (node.regrowIn <= 0) node.hitsLeft = GATHER.bushHits;
      }
    }

    if (autoGather) events |= swingAxe();
    stepWolves(dt);

    for (const part of state.particles) {
      part.x += part.vx * dt;
      part.y += part.vy * dt;
      part.vy += 160 * dt;
      part.life -= dt;
    }
    state.particles = state.particles.filter((part) => part.life > 0);
    for (const f of state.floats) {
      f.y -= 34 * dt;
      f.life -= dt;
    }
    state.floats = state.floats.filter((f) => f.life > 0);
    if (state.over) events |= EVENT_OVER;
    return events;
  }

  return {
    state,
    reset() {
      const fresh = createWorld(random);
      Object.keys(state).forEach((key) => delete state[key]);
      Object.assign(state, fresh.state);
    },
    step,
    swingAxe,
    buildCampfire,
    buildWall,
    craftTorch,
    cook,
    eat,
    isDay,
    isDusk,
    isNight,
    nearestNode,
    nearestWolf,
    nearestFire,
    addMessage,
    addFloat,
    addParticles,
    STEP,
  };
}
