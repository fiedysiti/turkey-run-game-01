// Gobble Dash — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 620 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Pixels of scroll that make one metre of escape distance. */
export const PX_PER_METRE = 24;

/** How far the turkey must run before it reaches the woods and escapes. */
export const ESCAPE_DISTANCE = 1400;

export const PLAYER = {
  /** Fixed run lane: the turkey stays near the left, the world scrolls past. */
  x: 280,
  minX: 120,
  maxX: 920,
  width: 56,
  height: 64,
  slideHeight: 34,
  runSpeed: 420,
  jumpVelocity: 980,
  gravity: 2600,
  /** Seconds of grace after a hit during which nothing can hurt the turkey. */
  invulnerable: 1.5,
};

export const LIVES = 3;

/** Scroll speed of the world, in pixels per second, as the run goes on. */
export const SPEED = { base: 340, perMetre: 0.12, max: 620 };

/** The farmer chasing from behind: gap 1 means far away, 0 means caught. */
export const FARMER = {
  startGap: 0.55,
  hitLoss: 0.22,
  recoverPerSecond: 0.02,
  recoverCap: 0.8,
  cornGain: 0.01,
  /** Below this gap the farmer is on screen and the turkey is SPOTTED. */
  spottedBelow: 0.25,
};

/** The three stages of the escape, by distance in metres. */
export const STAGES = [
  { name: 'Farmyard', from: 0, to: 400 },
  { name: 'Barn', from: 400, to: 900 },
  { name: 'Kitchen', from: 900, to: ESCAPE_DISTANCE },
];

/** Obstacle kinds. Jump-over kinds sit on the ground; slide-under kinds hang low. */
export const KIND_FENCE = 'fence';
export const KIND_HAY = 'hay';
export const KIND_PUMPKIN = 'pumpkin';
export const KIND_CLEAVER = 'cleaver';
export const KIND_OVEN = 'oven';
export const KIND_KNIFE = 'knife';
export const KIND_POT = 'pot';
export const KIND_PIN = 'pin';

/** Pickup kinds. */
export const KIND_CORN = 'corn';
export const KIND_FEATHER = 'feather';
export const KIND_PIE = 'pie';

export const SCORE = { corn: 10, feather: 50, metre: 1 };

/** How many obstacles and pickups can exist at once; pools are allocated once, at boot. */
export const POOL_SIZE = 96;

export const PALETTE = {
  skyTop: '#f7b267',
  skyMid: '#f4845f',
  skyLow: '#e3645a',
  sun: '#ffd97d',
  cloud: '#ffe9c9',
  hillFar: '#a86f3c',
  hillNear: '#7d4f2a',
  ground: '#8a5a2b',
  groundTop: '#b5773a',
  grass: '#7fae4c',
  barnRed: '#a83c2a',
  barnDark: '#7e2c1f',
  wood: '#6b4423',
  woodLight: '#9c6b3f',
  kitchenWall: '#e8dcc8',
  kitchenTile: '#c96f4a',
  ovenBody: '#3a3f4a',
  ovenFire: '#ff7b2f',
  ovenGlow: '#ffb347',
  turkeyBody: '#8a5230',
  turkeyDark: '#5f3a20',
  turkeyTail: ['#a0522d', '#d2691e', '#e8a33c', '#c96f4a'],
  turkeyHead: '#e8e0d0',
  turkeyWattle: '#e5534b',
  turkeyBeak: '#f2a541',
  farmerShirt: '#4a6fa5',
  farmerHat: '#d9a441',
  farmerSkin: '#e8b88a',
  farmerBeard: '#e8e0d0',
  knifeBlade: '#dfe3ea',
  knifeHandle: '#3a2a1a',
  corn: '#f2c94c',
  cornLeaf: '#6da34a',
  featherGold: '#ffd700',
  pie: '#c96f4a',
  panel: 'rgba(30, 18, 8, 0.72)',
  text: '#fff3e0',
  textDark: '#3a2410',
  muted: '#d8b48a',
  danger: '#ff4d3d',
  heart: '#ff5a6e',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

/** Where the best escape distance is kept between visits (this browser only). */
export const BEST_KEY = 'gobble-dash.best';
