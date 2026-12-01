// Emberfall Vale — tuning constants. One place for every number the rules use,
// so balancing the game means editing this file and nothing else.
export const WORLD = {
  width: 2600,
  height: 1800,
  treeCount: 40,
  rockCount: 18,
  bushCount: 18,
  pond: { x: 2050, y: 420, rx: 260, ry: 150 },
};

export const VIEW = { width: 1280, height: 720 };

// A full day: 180 seconds of play. Day is safe, dusk warns, night brings wolves.
export const DAY = {
  lengthSeconds: 180,
  dayEnd: 0.62, // 0.00-0.62 day, 0.62-0.70 dusk, 0.70-0.95 night, 0.95-1.00 dawn
  duskEnd: 0.70,
  nightEnd: 0.95,
  winDay: 4, // surviving until the dawn of day 4 wins the game
};

export const PLAYER = {
  radius: 20,
  speed: 205, // pixels per second
  gatherRange: 96,
  attackRange: 78,
  attackDamage: 34,
  attackCooldown: 0.45,
  maxHealth: 100,
  maxHunger: 100,
  hungerDrainPerSecond: 100 / 200, // an empty stomach in ~200 s without food
  starveDamagePerSecond: 2.5,
  fireHealPerSecond: 1.6,
  cookCooldownSeconds: 2.0, // one thing on the fire at a time
  nightChillPerSecond: 0, // cold is shown, not a second drain: hunger is the clock
};

export const WOLF = {
  radius: 18,
  speed: 172,
  biteDamage: 14,
  biteCooldown: 1.2,
  maxHealth: 100,
  chaseRange: 560,
  fireKeepAway: 190, // wolves will not step inside a campfire's light…
  boldAfterSeconds: 12, // …until hunger makes one brave enough to dash in
  boldDurationSeconds: 3,
  nightSpawn: 3, // wolves that arrive each night, +1 per day survived
};

export const GATHER = {
  treeHits: 3, // wood per tree
  rockHits: 3, // stone per rock
  bushHits: 3, // berries per bush
  bushRegrowSeconds: 90,
  treeRespawnAtDawn: 6,
  rockRespawnAtDawn: 3,
};

// What one pack holds: gathering past a cap finds the pack full.
export const PACK = {
  wood: 60,
  stone: 40,
  berry: 40,
  meat: 20,
  meal: 20,
  roast: 20,
};

export const COST = {
  campfire: { wood: 5, stone: 3 },
  wall: { wood: 6 },
  torch: { wood: 2 },
  cookMealBerries: 2, // berries -> 1 cooked meal (at a campfire)
  cookRoastMeat: 1, // meat -> 1 roast (at a campfire)
};

export const FOOD = {
  berryHunger: 12,
  mealHunger: 38,
  mealHeal: 12,
  roastHunger: 34,
  roastHeal: 8,
  meatHunger: 6, // raw meat is barely food: cook it first
};

export const FIRE = { lightRadius: 230, cookRange: 110, healRange: 120 };
export const TORCH = { lightRadius: 170 };
