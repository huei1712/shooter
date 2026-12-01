// =====================================================================
//  PIXEL BRAWL - shared game logic (runs on server AND client)
//  Gameplay is a straight port of the original single-file game. The
//  server runs it at the original fixed 120 Hz step; the client reuses
//  moveStep() to predict its own player so movement feels instant.
// =====================================================================
(function (root) {
'use strict';

const W = 1280, H = 704, TILE = 32, COLS = 40, ROWS = 22, DEG = Math.PI / 180;
const STEP = 1 / 120;

// Physics
const GRAVITY = 1900, MAX_FALL = 1100, RUN_SPEED = 260;
const GROUND_ACCEL = 2600, AIR_ACCEL = 1500, GROUND_FRICTION = 2200, AIR_FRICTION = 350;
const JUMP_V = 720, AIR_JUMP_V = 640, JUMP_CUT = 0.45, COYOTE = 0.08, JUMP_BUFFER = 0.1, AIR_JUMPS = 1;

// Players
const PW = 22, PH = 40, MAX_HP = 100;
const FALL_DAMAGE = 25, RESPAWN_FREEZE = 3, RESPAWN_INVULN = 5;
const RELOAD_HOLD = 2;
const TAP_MAX = 0.35;

const UTILS = {
  shield:   { name: 'Shield',   dur: 5,  shrink: 2, cd: 30, radius: 90, color: '#7fd8ff', desc: 'dome only you can enter, bounces shots' },
  deflect:  { name: 'Deflect',  dur: 5,  cd: 40, color: '#ffe680', desc: 'reflects bullets, not explosives' },
  strength: { name: 'Strength', dur: 20, cd: 60, mult: 1.5, color: '#ff5a5a', desc: '+50% damage' },
  dash:     { name: 'Dash',     dur: 0.2, cd: 6,  speed: 950, color: '#9dfcff', desc: 'burst sideways, untouchable while dashing' },
  heal:     { name: 'Heal',     dur: 4,  cd: 35, rate: 10, color: '#6dff8a', desc: 'regenerate 40 HP over 4s' },
  cloak:    { name: 'Cloak',    dur: 5,  cd: 35, color: '#b9a6ff', desc: 'near-invisible & un-targetable; shooting reveals you' },
  jetpack:  { name: 'Jetpack',  dur: 4,  cd: 30, thrust: 3300, maxUp: 430, color: '#ffb347', desc: 'hold jump to fly' },
};
const UTIL_KEYS = Object.keys(UTILS);
const LOW_AMMO = 0.3;
const COUNTDOWN = 3;

const CRATE_INTERVAL = 6, FIRST_CRATE = 3, MAX_CRATES = 2;

// Game modes.
//  rounds: last one / last team / last humans standing win a round, first to N round wins.
//  timed:  one long round with respawns until the clock runs out (ctf also ends at N captures).
//  teams:  players pick Red / Blue in the lobby.
const MODES = {
  ffa:    { name: 'ĐẤU ĐƠN',      rounds: true },
  team:   { name: 'ĐẤU ĐỘI',      rounds: true, teams: true },
  dm:     { name: 'DEATHMATCH',   timed: true },
  koth:   { name: 'VUA NGỌN ĐỒI', timed: true },
  ctf:    { name: 'CƯỚP CỜ',      timed: true, teams: true },
  zombie: { name: 'ZOMBIE',       rounds: true },
};
const MODE_KEYS = Object.keys(MODES);
const TARGETS = [3, 5, 7];        // round wins (ffa / team / zombie) or flag captures (ctf)
const TIME_LIMITS = [120, 180, 300]; // seconds (dm / koth)
const CTF_TIME = 300, CTF_RESPAWN = 3, FLAG_RETURN = 15, CARRIER_MUL = 0.85;
const HILL_MOVE = 25, HILL_W = 160, HILL_H = 96;
const ZOMBIE_ROUND = 30, ZOMBIE_RESPAWN = 3, ZOMBIE_MUL = 1.1, ZOMBIE_ARMOR = 0.8, ZOMBIE_WAKE = 3;
// random map events (lobby toggle): meteor shower, blackout, supply drop with the Thunder gun
const EVENTS = {
  meteor:   { name: 'MƯA THIÊN THẠCH!', color: '#ff8a3d', dur: 7 },
  blackout: { name: 'MẤT ĐIỆN!',         color: '#9aa8ff', dur: 12 },
  drop:     { name: 'THẢ HÀNG TIẾP TẾ!', color: '#ffe14d', dur: 3 },
};
const EVENT_KEYS = Object.keys(EVENTS);
// cosmetic K.O. effects unlocked by level (progression lives on each player's own device)
const KILL_FX = { none: { name: 'Mặc định', lvl: 1 }, confetti: { name: 'Pháo giấy', lvl: 3 }, stars: { name: 'Ngôi sao', lvl: 6 },
  hearts: { name: 'Trái tim', lvl: 9 }, lightning: { name: 'Sấm sét', lvl: 12 }, skull: { name: 'Đầu lâu', lvl: 16 }, galaxy: { name: 'Thiên hà', lvl: 20 } };
const KILL_FX_KEYS = Object.keys(KILL_FX);
const EVENT_FIRST = 30, EVENT_GAP = 40, METEOR_WARN = 1.1, METEOR_SPLASH = 70, METEOR_DMG = 24;
const TEAMS = { 1: { name: 'ĐỎ', color: '#ff5a5a' }, 2: { name: 'XANH', color: '#4d9bff' } };
const DM_RESPAWN = 2, DM_INVULN = 1.5;

// Pickups appear on the crate spots between rounds of crates.
const PICKUPS = {
  health: { name: '+40 HP', color: '#5dff7a', amount: 40 },
  armor:  { name: 'GIÁP',   color: '#7fb8ff', amount: 50 },
  speed:  { name: 'TỐC ĐỘ', color: '#ffe04d', dur: 8 },
};
const PICKUP_KEYS = Object.keys(PICKUPS);
const PICKUP_INTERVAL = 9, FIRST_PICKUP = 5, MAX_PICKUPS = 2, MAX_ARMOR = 50;
const SPEED_MUL = 1.35, SLOW_MUL = 0.55;
const PAD_V = 1180, TP_COOLDOWN = 0.5;

const GUNS = {
  pistol:   { name: 'Pistol',        interval: 0.25, dmg: 5,   minDmg: 1,   range: 700,  speed: 900,  mag: 12,  reload: 1.0, spread: 1,   pellets: 1, kb: 110, push: 0,   len: 17, tail: 14, shake: 0, color: '#ffe27a', weight: 0,  ammo: 'bullet' },
  revolver: { name: 'Revolver',      interval: 0.55, dmg: 14,  minDmg: 6,   range: 900,  speed: 1300, mag: 6,   reload: 1.8, spread: 0.5, pellets: 1, kb: 200, push: 40,  len: 21, tail: 22, shake: 2, color: '#fff0a0', weight: 14, ammo: 'bullet' },
  smg:      { name: 'SMG',           interval: 0.08, dmg: 2.2, minDmg: 0.6, range: 500,  speed: 1000, mag: 30,  reload: 1.6, spread: 5,   pellets: 1, kb: 40,  push: 10,  len: 24, tail: 12, shake: 0, color: '#9ff3ff', weight: 14, ammo: 'bullet' },
  rifle:    { name: 'Assault Rifle', interval: 0.13, dmg: 3.2, minDmg: 1.4, range: 800,  speed: 1300, mag: 24,  reload: 1.8, spread: 3,   pellets: 1, kb: 60,  push: 15,  len: 27, tail: 18, shake: 0, color: '#b8ff7a', weight: 13, ammo: 'bullet' },
  burst:    { name: 'Burst Rifle',   interval: 0.55, dmg: 4.5, minDmg: 2,   range: 900,  speed: 1500, mag: 18,  reload: 1.8, spread: 1.5, pellets: 1, kb: 70,  push: 15,  len: 24, tail: 20, shake: 0, color: '#7affd8', weight: 11, ammo: 'bullet', burst: 3, burstGap: 0.07 },
  shotgun:  { name: 'Shotgun',       interval: 0.85, dmg: 4.5, minDmg: 1,   range: 340,  speed: 850,  mag: 5,   reload: 2.0, spread: 12,  pellets: 6, kb: 70,  push: 160, len: 26, tail: 8,  shake: 3, color: '#ffb35a', weight: 12, ammo: 'shell' },
  minigun:  { name: 'Minigun',       interval: 0.05, dmg: 1.4, minDmg: 0.4, range: 550,  speed: 1100, mag: 100, reload: 3.0, spread: 7,   pellets: 1, kb: 30,  push: 6,   len: 31, tail: 12, shake: 0, color: '#ffd84a', weight: 8,  ammo: 'bullet', windup: 0.6, moveMul: 0.5 },
  flamer:   { name: 'Flamethrower',  interval: 0.04, dmg: 1.0, minDmg: 0.4, range: 170,  speed: 420,  mag: 75,  reload: 2.2, spread: 8,   pellets: 1, kb: 12,  push: 0,   len: 23, tail: 0,  shake: 0, color: '#ff9a2a', weight: 9,  ammo: 'fuel', pierce: true, flame: true },
  sniper:   { name: 'Sniper',        interval: 1.3,  dmg: 30,  minDmg: 22,  range: 1500, speed: 2400, mag: 4,   reload: 2.4, spread: 0,   pellets: 1, kb: 300, push: 120, len: 37, tail: 60, shake: 4, color: '#ff7af0', weight: 7,  ammo: 'bullet' },
  railgun:  { name: 'Railgun',       interval: 1.2,  dmg: 17,  minDmg: 13,  range: 40 * TILE, speed: 4000, mag: 3,   reload: 2.8, spread: 0,   pellets: 1, kb: 250, push: 150, len: 34, tail: 90, shake: 5, color: '#6cf6ff', weight: 5,  ammo: 'cell', pierce: true, beam: true, windup: 0.45, charge: true, ricochet: true },
  grenade:  { name: 'Grenade L.',    interval: 1.0,  dmg: 26,  minDmg: 20,  range: 1200, speed: 800,  mag: 4,   reload: 2.2, spread: 0,   pellets: 1, kb: 400, push: 60,  len: 26, tail: 0,  shake: 3, color: '#a6e05a', weight: 7,  ammo: 'grenade', splash: 70, selfDmg: 0.5, grav: 1100, bounce: 0.5, fuse: 1.1 },
  rocket:   { name: 'Rocket',        interval: 1.5,  dmg: 30,  minDmg: 15,  range: 900,  speed: 520,  mag: 3,   reload: 2.5, spread: 0,   pellets: 1, kb: 480, push: 220, len: 32, tail: 0,  shake: 5, color: '#ff6a3d', weight: 6,  ammo: 'rocket', splash: 80, selfDmg: 0.5 },
  // Frost Ray: weak but every hit slows the target for a moment.
  frost:    { name: 'Frost Ray',     interval: 0.11, dmg: 2.4, minDmg: 1.4, range: 600,  speed: 1400, mag: 30,  reload: 1.8, spread: 2,   pellets: 1, kb: 20,  push: 5,   len: 28, tail: 22, shake: 0, color: '#9ef0ff', weight: 9,  ammo: 'cell', slow: 1.2 },
  // Boomerang: flies out, comes back through walls, hits on the way out and back; catching it refunds ammo.
  thunder:  { name: 'Thunder',       interval: 0.5,  dmg: 34,  minDmg: 26,  range: 1400, speed: 4000, mag: 8,   reload: 2.4, spread: 0,   pellets: 1, kb: 260, push: 80,  len: 34, tail: 90, shake: 4, color: '#ffe14d', weight: 0,  ammo: 'cell', pierce: true, beam: true, super: true },
  boomerang:{ name: 'Boomerang',     interval: 0.45, dmg: 9,   minDmg: 9,   range: 440,  speed: 760,  mag: 3,   reload: 1.6, spread: 0,   pellets: 1, kb: 120, push: 0,   len: 18, tail: 0,  shake: 0, color: '#ffb84d', weight: 8,  ammo: 'boomerang', pierce: true, boomer: true },
};
const GUN_KEYS = Object.keys(GUNS);

// Character customisation (picked in the lobby). Colours are unique per room.
const COLORS = [
  { name: 'Đỏ',       color: '#ff4d5e', dark: '#a3263a' },
  { name: 'Xanh dương', color: '#4d9bff', dark: '#2650a3' },
  { name: 'Xanh lá',  color: '#4dff88', dark: '#1f9a4c' },
  { name: 'Vàng',     color: '#ffd84a', dark: '#a3851f' },
  { name: 'Tím',      color: '#c87dff', dark: '#6a2fa3' },
  { name: 'Cam',      color: '#ff9a4a', dark: '#a35a1f' },
  { name: 'Ngọc',     color: '#4ad8d8', dark: '#1f8585' },
  { name: 'Hồng',     color: '#ff6ac8', dark: '#a32f7a' },
  { name: 'Trắng',    color: '#e8ecf4', dark: '#8a92a6' },
  { name: 'Than',     color: '#7a8092', dark: '#3a3e4a' },
  { name: 'Chanh',    color: '#c4ff4a', dark: '#6a9a1f' },
  { name: 'Nâu',      color: '#c89058', dark: '#6a4422' },
];
const ACCESSORIES = ['none', 'cap', 'crown', 'tophat', 'horns', 'headband', 'halo', 'bunny', 'mohawk', 'party', 'catears', 'shades'];
const ACC_NAMES = {
  none: 'Không', cap: 'Mũ lưỡi trai', crown: 'Vương miện', tophat: 'Mũ chóp', horns: 'Sừng quỷ', headband: 'Băng đô ninja',
  halo: 'Hào quang', bunny: 'Tai thỏ', mohawk: 'Mohawk', party: 'Mũ tiệc', catears: 'Tai mèo', shades: 'Kính râm',
};
const MAX_ROOM_PLAYERS = 8;

const THEMES = {
  grass: { skyTop: '#4fa3f7', skyBot: '#cdeeff', far: [120, 160, 200], near: [80, 140, 95], style: 'dirt', fill: [124, 84, 52], top: [92, 178, 64], plat: [156, 108, 62], clouds: 6, stars: 0, sun: '#fff6b0', sunY: 0.18, deco: 'hills', dust: '#d8c8a8' },
  brick: { skyTop: '#231942', skyBot: '#f0866a', far: [86, 56, 110], near: [48, 32, 66], style: 'brick', fill: [150, 72, 56], mortar: [70, 44, 40], top: [190, 170, 150], plat: [130, 130, 140], clouds: 0, stars: 60, sun: '#ffc27a', sunY: 0.62, deco: 'city', dust: '#c9b8a8' },
  sky:   { skyTop: '#2f7ef7', skyBot: '#e3f5ff', far: [190, 215, 245], near: [235, 245, 255], style: 'rock', fill: [132, 112, 96], top: [110, 200, 80], plat: [170, 120, 70], clouds: 10, stars: 0, sun: '#ffffff', sunY: 0.15, deco: 'cloudsea', dust: '#f0f0f0' },
  metal: { skyTop: '#05070d', skyBot: '#1d2538', far: [30, 38, 56], near: [20, 26, 40], style: 'metal', fill: [92, 102, 120], top: [230, 190, 40], plat: [120, 128, 140], clouds: 0, stars: 90, sun: null, moon: true, deco: 'factory', dust: '#8a93a6' },
  snow:  { skyTop: '#7fa9d6', skyBot: '#e8f2ff', far: [168, 190, 218], near: [214, 228, 244], style: 'rock', fill: [112, 124, 148], top: [240, 248, 255], plat: [150, 168, 190], clouds: 4, stars: 0, sun: '#ffffff', sunY: 0.2, deco: 'snowpeaks', dust: '#ffffff', snow: 90 },
  lava:  { skyTop: '#140404', skyBot: '#5a1608', far: [62, 22, 16], near: [34, 12, 10], style: 'rock', fill: [66, 52, 54], top: [255, 120, 40], plat: [96, 64, 52], clouds: 0, stars: 0, sun: null, deco: 'volcano', dust: '#ffb070', embers: 70 },
  sand:  { skyTop: '#ef9a4c', skyBot: '#fde2ae', far: [222, 168, 108], near: [204, 150, 88], style: 'brick', fill: [206, 166, 106], mortar: [150, 112, 66], top: [236, 202, 142], plat: [168, 118, 68], clouds: 2, stars: 0, sun: '#fff3c0', sunY: 0.3, deco: 'dunes', dust: '#e8c890' },
  lab:   { skyTop: '#0b1a22', skyBot: '#1e3a44', far: [28, 58, 70], near: [18, 38, 46], style: 'metal', fill: [176, 188, 198], top: [60, 230, 210], plat: [150, 170, 182], clouds: 0, stars: 0, sun: null, deco: 'factory', dust: '#cfeeee' },
  neon:  { skyTop: '#07021a', skyBot: '#2c0a4c', far: [52, 20, 92], near: [26, 10, 52], style: 'metal', fill: [42, 32, 74], top: [255, 60, 200], plat: [84, 62, 146], clouds: 0, stars: 70, sun: null, deco: 'synth', dust: '#c080ff' },
};

// spawns = the original 3 (also used for respawns); extraSpawns only seat players 4+.
const MAPS = [
  {
    name: 'Classic', desc: 'Tiered platforms, solid floor', theme: 'grass', open: false,
    rects: [
      ['s', 0, 20, 40, 2], ['s', 0, 0, 1, 20], ['s', 39, 0, 1, 20], ['s', 17, 18, 6, 2],
      ['p', 4, 16, 8], ['p', 28, 16, 8], ['p', 14, 14, 12], ['p', 2, 12, 7], ['p', 31, 12, 7],
      ['p', 10, 9, 6], ['p', 24, 9, 6], ['p', 17, 6, 6],
    ],
    spawns: [[6, 16], [33, 16], [20, 14]],
    extraSpawns: [[5, 12], [34, 12], [12, 9], [27, 9], [20, 6]],
    crates: [[20, 6], [5, 12], [34, 12], [20, 18], [12, 9], [27, 9]],
  },
  {
    name: 'Towers', desc: 'Pillars & cover, close quarters', theme: 'brick', open: false,
    rects: [
      ['s', 0, 20, 40, 2], ['s', 0, 0, 1, 20], ['s', 39, 0, 1, 20],
      ['s', 8, 11, 3, 9], ['s', 19, 8, 2, 12], ['s', 29, 11, 3, 9],
      ['p', 2, 15, 5], ['p', 12, 15, 6], ['p', 22, 15, 6], ['p', 33, 15, 5],
      ['p', 2, 10, 5], ['p', 33, 10, 5], ['p', 13, 11, 4], ['p', 23, 11, 4],
      ['p', 12, 6, 6], ['p', 22, 6, 6],
    ],
    spawns: [[4, 15], [35, 15], [20, 8]],
    extraSpawns: [[4, 10], [35, 10], [14, 6], [25, 6], [14, 20]],
    crates: [[15, 6], [24, 6], [4, 10], [35, 10], [14, 20], [25, 20]],
  },
  {
    name: 'Sky Islands', desc: 'Open sky - falling costs 25 HP', theme: 'sky', open: true,
    rects: [
      ['s', 3, 15, 9, 3], ['s', 28, 15, 9, 3], ['s', 15, 11, 10, 2],
      ['p', 15, 18, 10], ['p', 1, 9, 6], ['p', 33, 9, 6], ['p', 17, 5, 6],
      ['p', 9, 7, 4], ['p', 27, 7, 4],
    ],
    spawns: [[7, 15], [32, 15], [20, 11]],
    extraSpawns: [[4, 9], [36, 9], [11, 7], [29, 7], [20, 5]],
    crates: [[4, 9], [36, 9], [20, 5], [20, 18], [11, 7], [29, 7]],
  },
  {
    name: 'Factory', desc: 'Corridors, shelves & catwalks', theme: 'metal', open: false,
    rects: [
      ['s', 0, 0, 40, 1], ['s', 0, 20, 40, 2], ['s', 0, 1, 1, 19], ['s', 39, 1, 1, 19],
      ['s', 6, 16, 4, 4], ['s', 30, 16, 4, 4], ['s', 17, 15, 6, 2],
      ['s', 1, 11, 9, 1], ['s', 30, 11, 9, 1], ['s', 14, 8, 12, 1],
      ['p', 11, 17, 5], ['p', 24, 17, 5], ['p', 11, 12, 4], ['p', 25, 12, 4],
      ['p', 3, 6, 5], ['p', 32, 6, 5], ['p', 17, 4, 6],
    ],
    spawns: [[3, 20], [36, 20], [20, 15]],
    extraSpawns: [[5, 6], [34, 6], [13, 17], [26, 17], [20, 8]],
    crates: [[20, 8], [5, 6], [34, 6], [20, 20], [13, 17], [26, 17]],
  },
  {
    name: 'Frostbite', desc: 'Ice towers & snowy ledges', theme: 'snow', open: false,
    rects: [
      ['s', 0, 20, 40, 2], ['s', 0, 0, 1, 20], ['s', 39, 0, 1, 20],
      ['s', 7, 12, 3, 8], ['s', 30, 12, 3, 8], ['s', 16, 17, 8, 3],
      ['p', 2, 15, 5], ['p', 33, 15, 5], ['p', 11, 14, 5], ['p', 24, 14, 5],
      ['p', 15, 10, 10], ['p', 3, 8, 6], ['p', 31, 8, 6], ['p', 17, 5, 6],
    ],
    spawns: [[4, 15], [35, 15], [20, 17]],
    extraSpawns: [[8, 12], [31, 12], [13, 14], [26, 14], [20, 10]],
    crates: [[20, 5], [5, 8], [34, 8], [20, 10], [13, 14], [26, 14]],
  },
  {
    name: 'Lava Core', desc: 'Islands over lava - falling costs 25 HP', theme: 'lava', open: true,
    rects: [
      ['s', 2, 16, 8, 2], ['s', 30, 16, 8, 2], ['s', 15, 13, 10, 2],
      ['p', 12, 19, 16], ['p', 1, 11, 5], ['p', 34, 11, 5],
      ['p', 9, 8, 5], ['p', 26, 8, 5], ['p', 17, 5, 6],
    ],
    spawns: [[5, 16], [34, 16], [20, 13]],
    extraSpawns: [[3, 11], [36, 11], [11, 8], [28, 8], [20, 5]],
    crates: [[20, 5], [3, 11], [36, 11], [20, 19], [11, 8], [28, 8]],
  },
  {
    name: 'Desert Temple', desc: 'Pyramid steps, open flanks', theme: 'sand', open: false,
    rects: [
      ['s', 0, 20, 40, 2], ['s', 0, 0, 1, 20], ['s', 39, 0, 1, 20],
      ['s', 13, 18, 14, 2], ['s', 15, 16, 10, 2], ['s', 17, 14, 6, 2], ['s', 19, 12, 2, 2],
      ['p', 2, 15, 6], ['p', 32, 15, 6], ['p', 5, 10, 6], ['p', 29, 10, 6],
      ['p', 11, 7, 5], ['p', 24, 7, 5], ['p', 17, 4, 6],
    ],
    spawns: [[4, 15], [35, 15], [20, 12]],
    extraSpawns: [[7, 10], [32, 10], [13, 7], [26, 7], [20, 4]],
    crates: [[20, 4], [7, 10], [32, 10], [14, 18], [25, 18], [20, 12]],
  },
  {
    name: 'Neon Arena', desc: 'Tight arena under a low roof', theme: 'neon', open: false,
    rects: [
      ['s', 0, 0, 40, 1], ['s', 0, 20, 40, 2], ['s', 0, 1, 1, 19], ['s', 39, 1, 1, 19],
      ['s', 19, 13, 2, 7], ['s', 8, 14, 4, 1], ['s', 28, 14, 4, 1],
      ['p', 13, 16, 5], ['p', 22, 16, 5], ['p', 3, 11, 6], ['p', 31, 11, 6],
      ['p', 14, 10, 12], ['p', 7, 6, 6], ['p', 27, 6, 6], ['p', 17, 4, 6],
    ],
    spawns: [[4, 20], [35, 20], [20, 10]],
    extraSpawns: [[10, 14], [30, 14], [5, 11], [34, 11], [20, 13]],
    crates: [[20, 4], [9, 6], [30, 6], [15, 16], [24, 16], [20, 13]],
  },
  {
    name: 'Skyway', desc: 'Moving platforms & jump pads', theme: 'sky', open: false,
    rects: [
      ['s', 0, 20, 40, 2], ['s', 0, 0, 1, 20], ['s', 39, 0, 1, 20], ['s', 17, 16, 6, 1],
      ['p', 2, 14, 6], ['p', 32, 14, 6], ['p', 16, 7, 8], ['p', 3, 7, 5], ['p', 32, 7, 5],
    ],
    pads: [[4, 20], [35, 20], [13, 20], [26, 20]],
    movers: [
      { c: 9, r: 11, w: 4, axis: 'x', amp: 4, period: 6, phase: 0 },
      { c: 27, r: 11, w: 4, axis: 'x', amp: 4, period: 6, phase: Math.PI },
      { c: 18, r: 12, w: 4, axis: 'y', amp: 3, period: 5, phase: 0 },
    ],
    spawns: [[5, 14], [34, 14], [20, 16]],
    extraSpawns: [[5, 7], [34, 7], [19, 7], [9, 20], [30, 20]],
    crates: [[20, 7], [5, 7], [34, 7], [20, 16], [9, 20], [30, 20]],
  },
  {
    name: 'Portal Lab', desc: 'Teleporters link the floor to the high shelves', theme: 'lab', open: false,
    rects: [
      ['s', 0, 0, 40, 1], ['s', 0, 20, 40, 2], ['s', 0, 1, 1, 19], ['s', 39, 1, 1, 19],
      ['s', 19, 8, 2, 12],
      ['p', 2, 15, 6], ['p', 32, 15, 6], ['p', 2, 10, 6], ['p', 32, 10, 6],
      ['p', 10, 13, 6], ['p', 24, 13, 6], ['p', 12, 5, 16],
    ],
    pads: [[16, 20], [23, 20]],
    teleporters: [{ a: [3, 20], b: [36, 10], color: '#4dffd8' }, { a: [36, 20], b: [3, 10], color: '#ff6ac8' }],
    spawns: [[6, 20], [33, 20], [20, 8]],
    extraSpawns: [[5, 15], [34, 15], [13, 13], [26, 13], [20, 5]],
    crates: [[20, 5], [13, 13], [26, 13], [5, 15], [34, 15], [20, 8]],
  },
];

MAPS.forEach((m, i) => {
  m.grid = new Uint8Array(COLS * ROWS);
  for (const [k, x, y, w, h = 1] of m.rects)
    for (let r = y; r < y + h; r++) for (let c = x; c < x + w; c++)
      if (r >= 0 && r < ROWS && c >= 0 && c < COLS) m.grid[r * COLS + c] = k === 's' ? 1 : 2;
  m.idx = i;
  m.padSet = new Set((m.pads || []).map(([c, r]) => r * COLS + c));
  for (const [c, r] of m.pads || []) m.grid[r * COLS + c] = 1;
  m.movers = m.movers || [];
  m.teleporters = m.teleporters || [];
});

// Moving platform position (top-left, px) at a simulation tick - a pure function of the tick so
// the server and the client's prediction agree on it.
const MOVER_H = 12;
function moverPos(mv, tick) {
  const o = Math.sin((tick * STEP) * Math.PI * 2 / mv.period + (mv.phase || 0)) * mv.amp * TILE;
  return { x: mv.c * TILE + (mv.axis === 'x' ? o : 0), y: mv.r * TILE + (mv.axis === 'y' ? o : 0) };
}

// =====================================================================
//  UTILITIES
// =====================================================================
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const rand = (a, b) => a + Math.random() * (b - a);
function angLerp(a, b, t) {
  const d = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  const r = a + d * t;
  return Math.atan2(Math.sin(r), Math.cos(r));
}
function rng(seed) { // mulberry32
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function tileAt(m, c, r) {
  if (c < 0 || c >= COLS) return 1;
  if (r < 0 || r >= ROWS) return 0;
  return m.grid[r * COLS + c];
}
function spawnPt(sp) { return { x: sp[0] * TILE + TILE / 2, y: sp[1] * TILE }; }

// =====================================================================
//  MOVEMENT - identical on server and in client-side prediction
// =====================================================================
function moveX(map, p, dx) {
  p.x += dx;
  const top = Math.floor(p.y / TILE), bot = Math.floor((p.y + PH - 0.001) / TILE);
  if (dx > 0) {
    const c = Math.floor((p.x + PW - 0.001) / TILE);
    for (let r = top; r <= bot; r++) if (tileAt(map, c, r) === 1) { p.x = c * TILE - PW; p.vx = 0; break; }
  } else if (dx < 0) {
    const c = Math.floor(p.x / TILE);
    for (let r = top; r <= bot; r++) if (tileAt(map, c, r) === 1) { p.x = (c + 1) * TILE; p.vx = 0; break; }
  }
}
function moveY(map, p, dy) {
  const prevBottom = p.y + PH;
  p.y += dy;
  p.onGround = false;
  const l = Math.floor(p.x / TILE), r = Math.floor((p.x + PW - 0.001) / TILE);
  if (dy > 0) {
    const row = Math.floor((p.y + PH - 0.001) / TILE);
    for (let c = l; c <= r; c++) {
      const t = tileAt(map, c, row);
      if (t === 1 || (t === 2 && prevBottom <= row * TILE + 0.5)) { p.y = row * TILE - PH; p.vy = 0; p.onGround = true; break; }
    }
  } else if (dy < 0) {
    const row = Math.floor(p.y / TILE);
    for (let c = l; c <= r; c++) if (tileAt(map, c, row) === 1) { p.y = (row + 1) * TILE; p.vy = 0; break; }
  }
}

// Run / jump / gravity / collision for one alive, unfrozen player. Returns the input direction.
function moveStep(p, dt, map, emit, tick) {
  const g = GUNS[p.gun], inp = p.input;
  const dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);

  // standing on a moving platform: travel with it
  if (p.onMover >= 0 && map.movers[p.onMover]) {
    const mv = map.movers[p.onMover], a = moverPos(mv, tick - 1), b = moverPos(mv, tick);
    moveX(map, p, b.x - a.x);
    p.y += b.y - a.y;
  }

  if (isDashing(p)) { // straight, gravity-free burst; normal control resumes when it ends
    p.vx = (Math.sign(p.vx) || p.facing || 1) * UTILS.dash.speed; p.vy = 0;
    moveX(map, p, p.vx * dt);
    moveY(map, p, 0.01);
    p.x = clamp(p.x, 0, W - PW);
    if (emit) emit('dash', { pid: p.id, pr: 1, x: p.x, y: p.y, f: p.facing });
    return dir;
  }

  const mul = (p.speedT > 0 ? SPEED_MUL : 1) * (p.slowT > 0 ? SLOW_MUL : 1) * (p.zombie ? ZOMBIE_MUL : 1) * (p.flag ? CARRIER_MUL : 1);
  const maxRun = RUN_SPEED * mul * (g.moveMul && inp.down ? g.moveMul : 1);
  const accel = (p.onGround ? GROUND_ACCEL : AIR_ACCEL) * Math.max(1, mul);
  const fric = p.onGround ? GROUND_FRICTION : AIR_FRICTION;
  if (dir !== 0) {
    if (p.vx * dir < maxRun) { p.vx += dir * accel * dt; if (p.vx * dir > maxRun) p.vx = dir * maxRun; }
    else p.vx = dir * Math.max(maxRun, Math.abs(p.vx) - fric * dt);
  } else {
    const f = fric * dt;
    p.vx = Math.abs(p.vx) <= f ? 0 : p.vx - Math.sign(p.vx) * f;
  }

  p.coyote = p.onGround ? COYOTE : p.coyote - dt;
  p.jumpBuf -= dt;
  if (p.jumpBuf > 0) {
    if (p.coyote > 0) {
      p.vy = -JUMP_V; p.coyote = 0; p.jumpBuf = 0; p.jumping = true; p.onGround = false;
      p.squash = -0.22;
      if (emit) emit('dust', { pid: p.id, pr: 1, x: p.x + PW / 2, y: p.y + PH, n: 6 });
    } else if (p.airJumps > 0) {
      p.vy = -AIR_JUMP_V; p.airJumps--; p.jumpBuf = 0; p.jumping = true;
      p.squash = -0.18;
      if (emit) emit('jring', { pid: p.id, pr: 1, x: p.x + PW / 2, y: p.y + PH });
    }
  }
  if (p.jumping && !inp.jumpHeld && p.vy < 0) { p.vy *= JUMP_CUT; p.jumping = false; }
  if (p.vy >= 0) p.jumping = false;
  if (p.util === 'jetpack' && p.utilT > 0 && inp.jumpHeld) {
    const J = UTILS.jetpack;
    p.vy = Math.max(-J.maxUp, p.vy - J.thrust * dt);
    p.jumping = false;
    if (emit && Math.random() < 0.6) emit('jet', { pid: p.id, pr: 1, x: p.x + PW / 2, y: p.y + PH });
  }
  p.vy = Math.min(MAX_FALL, p.vy + GRAVITY * dt);

  const wasGround = p.onGround, preVy = p.vy;
  moveX(map, p, p.vx * dt);
  const prevBottom = p.y + PH;
  moveY(map, p, p.vy * dt);
  p.x = clamp(p.x, 0, W - PW);
  if (p.y < -400) { p.y = -400; p.vy = Math.max(p.vy, 0); }

  // moving platforms are one-way: land on them from above
  p.onMover = -1;
  if (!p.onGround && p.vy >= 0) {
    for (let i = 0; i < map.movers.length; i++) {
      const mv = map.movers[i], b = moverPos(mv, tick), a = moverPos(mv, tick - 1);
      if (p.x + PW > b.x && p.x < b.x + mv.w * TILE && p.y + PH >= b.y && prevBottom <= Math.max(a.y, b.y) + 6) {
        p.y = b.y - PH; p.vy = 0; p.onGround = true; p.onMover = i; break;
      }
    }
  }
  // jump pads launch you on contact
  if (p.onGround && p.onMover < 0 && map.padSet.size) {
    const row = Math.floor((p.y + PH + 1) / TILE);
    for (let c = Math.floor(p.x / TILE); c <= Math.floor((p.x + PW - 0.001) / TILE); c++) {
      if (!map.padSet.has(row * COLS + c)) continue;
      p.vy = -PAD_V; p.onGround = false; p.jumping = false; p.airJumps = AIR_JUMPS; p.coyote = 0;
      if (emit) emit('pad', { pid: p.id, pr: 1, x: c * TILE + TILE / 2, y: row * TILE });
      break;
    }
  }
  // teleporters: step into one end, come out the other
  if (p.tpCd <= 0 && map.teleporters.length) {
    const cx = p.x + PW / 2, cy = p.y + PH / 2;
    for (const tp of map.teleporters) {
      for (const [from, to] of [[tp.a, tp.b], [tp.b, tp.a]]) {
        if (cx < from[0] * TILE || cx > (from[0] + 1) * TILE || cy < (from[1] - 2) * TILE || cy > from[1] * TILE) continue;
        if (emit) emit('tp', { pid: p.id, pr: 1, x: cx, y: cy, color: tp.color });
        p.x = to[0] * TILE + TILE / 2 - PW / 2; p.y = to[1] * TILE - PH;
        p.tpCd = TP_COOLDOWN; p.onMover = -1;
        if (emit) emit('tp', { pid: p.id, pr: 1, x: p.x + PW / 2, y: p.y + PH / 2, color: tp.color });
        return dir;
      }
    }
  }

  if (p.onGround) {
    p.airJumps = AIR_JUMPS;
    if (!wasGround && preVy > 300) {
      p.squash = Math.min(0.35, preVy / 2500);
      if (emit) emit('dust', { pid: p.id, pr: 1, x: p.x + PW / 2, y: p.y + PH, n: 5 });
    }
    p.runPhase += dt * Math.abs(p.vx) * 0.05;
    if (Math.abs(p.vx) > 150) {
      p.dustT -= dt;
      if (p.dustT <= 0) { p.dustT = 0.12; if (emit) emit('dust', { pid: p.id, pr: 1, x: p.x + PW / 2 - Math.sign(p.vx) * 8, y: p.y + PH, n: 1 }); }
    }
  }
  return dir;
}

const isDashing = p => p.util === 'dash' && p.utilT > 0;
const isCloaked = p => p.util === 'cloak' && p.utilT > 0;

// Starts the player's utility if it is ready. Only touches the player itself (so the client can
// predict it); world effects such as the shield dome are added by the server.
function tapUtility(p, emit) {
  if (!p.alive || p.frozen > 0) return false;
  const u = UTILS[p.util], cx = p.x + PW / 2, cy = p.y + PH / 2;
  if (p.utilT > 0 || p.utilCd > 0) {
    if (emit) emit('text', { pid: p.id, pr: 1, x: cx, y: p.y - 34, s: p.utilT > 0 ? 'ACTIVE' : Math.ceil(p.utilCd) + 's', color: '#9aa0ac', size: 12, vy: -30, life: 0.5 });
    return false;
  }
  p.utilT = p.util === 'shield' ? u.dur + u.shrink : u.dur;
  if (p.util === 'dash') {
    const d = ((p.input.right ? 1 : 0) - (p.input.left ? 1 : 0)) || p.facing || 1;
    p.vx = d * u.speed; p.vy = 0;
  }
  if (emit) {
    emit('util', { pid: p.id, pr: 1, x: cx, y: cy, u: p.util }); // 'k' is taken: emit() stamps the tick there
    emit('ring', { pid: p.id, pr: 1, x: cx, y: cy, r0: 10, r1: 60, color: u.color, life: 0.4 });
    emit('text', { pid: p.id, pr: 1, x: cx, y: p.y - 34, s: u.name.toUpperCase() + '!', color: u.color, size: 15, vy: -50, life: 0.9 });
  }
  return true;
}

// =====================================================================
//  PLAYER STEP - the original updatePlayer, shared by the server simulation
//  and the client's prediction of its own player. World-specific effects go
//  through env: { map, players, emit, fire(p, ang), onFall(p) -> true if dead }.
//  Effects marked pr:1 are cosmetic ones the owner already shows locally.
// =====================================================================
const pivot = p => ({ x: p.x + PW / 2, y: p.y + 18 });

function startReload(p) { if (p.reload <= 0) p.reload = GUNS[p.gun].reload; }

function ballisticAngle(dx, dy, v, grav) {
  const x = Math.max(1, Math.abs(dx)), Y = -dy, v2 = v * v;
  const disc = v2 * v2 - grav * (grav * x * x + 2 * Y * v2);
  const th = disc < 0 ? Math.PI / 4 : Math.atan((v2 - Math.sqrt(disc)) / (grav * x));
  return dx >= 0 ? -th : Math.PI + th;
}

function nearestEnemy(p, players) {
  let best = null, bd = Infinity;
  const cx = p.x + PW / 2, cy = p.y + PH / 2;
  for (const o of players) {
    if (o.id === p.id || !o.alive || isCloaked(o) || (p.team && o.team === p.team)) continue;
    const d = Math.hypot(o.x + PW / 2 - cx, o.y + PH / 2 - cy);
    if (d < bd) { bd = d; best = o; }
  }
  return best;
}

// Ammo / recoil part of firing (bullets themselves are spawned by the server only).
function fireCore(p, ang) {
  const g = GUNS[p.gun];
  if (isCloaked(p)) { p.utilT = 0; p.utilCd = UTILS.cloak.cd; }
  p.mag--; p.recoil = 1;
  p.vx -= Math.cos(ang) * g.push;
  if (!p.onGround) p.vy -= Math.sin(ang) * g.push * 0.6;
  if (p.mag <= 0) startReload(p);
}
function fireFx(p, ang) {
  const g = GUNS[p.gun], pv = pivot(p);
  return { pid: p.id, pr: 1, x: pv.x + Math.cos(ang) * g.len, y: pv.y + Math.sin(ang) * g.len, ang: r3(ang), facing: p.facing, gun: p.gun, px: r1(pv.x), py: r1(pv.y) };
}

function manualReload(p, emit) {
  const g = GUNS[p.gun];
  if (!p.alive || p.frozen > 0 || p.reload > 0 || p.mag >= g.mag) return;
  p.burstLeft = 0; p.spin = 0;
  startReload(p);
  if (emit) emit('text', { pid: p.id, pr: 1, x: p.x + PW / 2, y: p.y - 34, s: 'RELOAD', color: '#dddddd', size: 12, vy: -40, life: 0.6 });
}

function playerStep(p, dt, env) {
  const emit = env.emit;
  p.flash = Math.max(0, p.flash - dt);
  p.invuln = Math.max(0, p.invuln - dt);
  p.squash *= Math.exp(-dt * 14);
  p.recoil = Math.max(0, p.recoil - dt * 8);
  p.hpLag = p.hpLag > p.hp ? Math.max(p.hp, p.hpLag - dt * 40) : p.hp;
  p.frozen = Math.max(0, p.frozen - dt);
  p.speedT = Math.max(0, p.speedT - dt);
  p.slowT = Math.max(0, p.slowT - dt);
  p.tpCd = Math.max(0, p.tpCd - dt);
  if (p.utilT > 0) {
    if (p.util === 'heal' && p.alive) {
      p.hp = Math.min(MAX_HP, p.hp + UTILS.heal.rate * dt);
      if (emit && Math.random() < dt * 14) emit('heal', { pid: p.id, pr: 1, x: p.x + rand(0, PW), y: p.y + rand(6, PH) });
    }
    p.utilT -= dt;
    if (p.utilT <= 0) {
      p.utilT = 0; p.utilCd = UTILS[p.util].cd;
      if (p.util === 'dash') p.vx = clamp(p.vx, -RUN_SPEED, RUN_SPEED);
    }
  } else p.utilCd = Math.max(0, p.utilCd - dt);
  if (!p.alive) return;
  if (p.frozen > 0) { p.vx = 0; p.vy = 0; p.jumpBuf = 0; return; }

  if (p.utilHeld) {
    p.utilHoldT += dt;
    if (!p.holdDone && p.utilHoldT >= RELOAD_HOLD) { p.holdDone = true; manualReload(p, emit); }
  }
  if (p.util === 'strength' && p.utilT > 0 && Math.random() < dt * 20 && emit)
    emit('mote', { pid: p.id, pr: 1, x: p.x + rand(0, PW), y: p.y + rand(10, PH) });

  const g = GUNS[p.gun];
  const dir = moveStep(p, dt, env.map, emit, env.tick);

  if (p.y > H + 80 && env.onFall(p)) return;

  const t = nearestEnemy(p, env.players);
  p.target = t ? t.id : null;
  const pv = pivot(p);
  let want = null;
  if (t) {
    const dx = t.x + PW / 2 - pv.x, dy = t.y + PH / 2 - pv.y;
    want = g.grav ? ballisticAngle(dx, dy, g.speed, g.grav) : Math.atan2(dy, dx);
    p.aim = angLerp(p.aim, want, 1 - Math.exp(-dt * 25));
    p.facing = dx >= 0 ? 1 : -1;
  } else if (dir) { p.facing = dir; p.aim = dir > 0 ? 0 : Math.PI; }
  if (p.zombie) { p.reload = 0; p.spin = 0; p.burstLeft = 0; return; } // claws, no gun

  p.cd = Math.max(0, p.cd - dt);
  if (p.reload > 0) {
    p.reload -= dt;
    if (p.reload <= 0) { p.reload = 0; p.mag = g.mag; }
  } else if (p.mag <= 0) startReload(p);

  const held = !!p.input.down;
  const canCharge = held && p.reload <= 0 && p.mag > 0 && !(g.charge && p.cd > 0);
  if (g.windup) p.spin = canCharge ? Math.min(g.windup, p.spin + dt) : Math.max(0, p.spin - dt * 2);

  if (p.burstLeft > 0) {
    p.burstT -= dt;
    if (p.burstT <= 0) {
      if (p.mag > 0 && p.reload <= 0 && want !== null) { env.fire(p, want); p.burstLeft--; p.burstT = g.burstGap; }
      else p.burstLeft = 0;
    }
  }

  if (held) {
    const spunUp = !g.windup || p.spin >= g.windup;
    if (want !== null && p.reload <= 0 && p.cd <= 0 && p.mag > 0 && spunUp && p.burstLeft === 0) {
      env.fire(p, want);
      p.cd = g.interval;
      if (g.charge) p.spin = 0;
      if (g.burst) { p.burstLeft = g.burst - 1; p.burstT = g.burstGap; }
    }
  }
}

// ---- item pickup rules, shared so the client can predict its own grabs ----
// kind: 'c' = gun crate, 'k' = health / armor / speed pickup. item: { x, y, gun | kind, t }
const touchingItem = (p, x, y) => Math.abs(p.x + PW / 2 - x) < PW / 2 + 13 && Math.abs(p.y + PH / 2 - y) < PH / 2 + 13;
function canGrab(p, kind, item) {
  if (!p.alive || p.frozen > 0) return false;
  if (kind === 'c') return !p.zombie && !(GUNS[item.gun].super && item.t < 1);
  if (item.kind === 'health') return p.hp < MAX_HP;
  if (item.kind === 'armor') return p.armor < MAX_ARMOR;
  return true;
}
function grabEffect(p, kind, item) {
  if (kind === 'c') {
    const g = GUNS[item.gun];
    p.gun = item.gun; p.mag = g.mag; p.reload = 0; p.cd = 0.1; p.burstLeft = 0; p.spin = 0;
  } else {
    const P = PICKUPS[item.kind];
    if (item.kind === 'health') p.hp = Math.min(MAX_HP, p.hp + P.amount);
    else if (item.kind === 'armor') p.armor = Math.min(MAX_ARMOR, p.armor + P.amount);
    else p.speedT = P.dur;
  }
}
// The pickup's visuals; pr:1 so the grabber's own client (which already showed them) skips them.
function grabFx(emit, p, kind, item) {
  if (!emit) return;
  if (kind === 'c') {
    const g = GUNS[item.gun];
    emit('text', { pid: p.id, pr: 1, x: item.x, y: item.y - 24, s: g.name.toUpperCase(), color: g.color, size: 16, vy: -50, life: 1 });
    emit('pickup', { pid: p.id, pr: 1, x: item.x, y: item.y, gun: item.gun });
    emit('ring', { pid: p.id, pr: 1, x: item.x, y: item.y, r0: 6, r1: 36, color: g.color, life: 0.3 });
  } else {
    const P = PICKUPS[item.kind];
    emit('text', { pid: p.id, pr: 1, x: item.x, y: item.y - 22, s: P.name, color: P.color, size: 15, vy: -50, life: 0.9 });
    emit('ring', { pid: p.id, pr: 1, x: item.x, y: item.y, r0: 6, r1: 36, color: P.color, life: 0.3 });
    emit('pk', { pid: p.id, pr: 1, x: item.x, y: item.y, kind: item.kind });
  }
}

// Input bits sent by clients, one byte per 120 Hz step.
const IN = { LEFT: 1, RIGHT: 2, SHOOT: 4, JUMP_HELD: 8, JUMP_PRESS: 16, UTIL_DOWN: 32, UTIL_UP: 64 };

// One step's input applied exactly the way the original keydown/keyup handlers did.
// onTap(p) fires the utility (server only).
function applyInputBits(p, b, state, countdown, onTap) {
  p.input.left = !!(b & IN.LEFT);
  p.input.right = !!(b & IN.RIGHT);
  p.input.down = !!(b & IN.SHOOT);
  p.input.jumpHeld = !!(b & IN.JUMP_HELD);
  const active = state !== 'MENU' && countdown <= 0 && p.alive && p.frozen <= 0;
  if ((b & IN.JUMP_PRESS) && active) p.jumpBuf = JUMP_BUFFER;
  if ((b & IN.UTIL_DOWN) && active) { p.utilHeld = true; p.utilHoldT = 0; p.holdDone = false; }
  if ((b & IN.UTIL_UP) && state === 'PLAYING' && p.utilHeld) {
    if (p.utilHoldT < TAP_MAX && countdown <= 0 && onTap) onTap(p);
    p.utilHeld = false; p.utilHoldT = 0;
  }
}

// =====================================================================
//  COMPACT NETWORK ENCODING (arrays instead of keyed objects)
// =====================================================================
const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000;

// exact = true keeps full precision: the owner reconciles from this, and rounding a timer can flip
// how many 1/120 s steps it lasts (e.g. a dash ending one step early on the client).
function encPlayer(p, exact) {
  const a = exact ? v => v : r2, b = exact ? v => v : r3;
  return [p.id, a(p.x), a(p.y), a(p.vx), a(p.vy),
    (p.onGround ? 1 : 0) | (p.alive ? 2 : 0) | (p.jumping ? 4 : 0) | (p.utilHeld ? 8 : 0) | (p.holdDone ? 16 : 0),
    a(p.hp), a(p.hpLag), GUN_KEYS.indexOf(p.gun), p.mag, b(p.reload), b(p.spin), UTIL_KEYS.indexOf(p.util),
    exact ? p.utilT : r2(p.utilT), exact ? p.utilCd : r2(p.utilCd), b(p.utilHoldT), b(p.aim), p.facing, p.target == null ? -1 : p.target,
    b(p.flash), a(p.invuln), b(p.squash), b(p.recoil), b(p.frozen), a(p.runPhase),
    b(p.coyote), b(p.jumpBuf), p.airJumps, b(p.dustT), p.seq || 0,
    b(p.cd), p.burstLeft, b(p.burstT),
    p.team || 0, a(p.armor), b(p.speedT), b(p.slowT), p.onMover, b(p.tpCd), b(p.respawnT), p.stepTick || 0,
    p.zombie ? 1 : 0, p.flag || 0];
}
function decPlayer(a) {
  return {
    id: a[0], x: a[1], y: a[2], vx: a[3], vy: a[4],
    onGround: !!(a[5] & 1), alive: !!(a[5] & 2), jumping: !!(a[5] & 4), utilHeld: !!(a[5] & 8), holdDone: !!(a[5] & 16),
    hp: a[6], hpLag: a[7], gun: GUN_KEYS[a[8]], mag: a[9], reload: a[10], spin: a[11], util: UTIL_KEYS[a[12]],
    utilT: a[13], utilCd: a[14], utilHoldT: a[15], aim: a[16], facing: a[17], target: a[18] < 0 ? null : a[18],
    flash: a[19], invuln: a[20], squash: a[21], recoil: a[22], frozen: a[23], runPhase: a[24],
    coyote: a[25], jumpBuf: a[26], airJumps: a[27], dustT: a[28], seq: a[29],
    cd: a[30], burstLeft: a[31], burstT: a[32],
    team: a[33], armor: a[34], speedT: a[35], slowT: a[36], onMover: a[37], tpCd: a[38], respawnT: a[39], stepTick: a[40],
    zombie: !!a[41], flag: a[42] || 0,
  };
}
function encBullet(b) {
  return [b.id, r1(b.x), r1(b.y), r1(b.vx), r1(b.vy), GUN_KEYS.indexOf(b.gun), r1(b.dist), r1(b.seg), r3(b.age), b.mult, b.owner,
    b.pts ? b.pts.map(q => [r1(q[0]), r1(q[1])]) : 0];
}
function decBullet(a) {
  return { id: a[0], x: a[1], y: a[2], vx: a[3], vy: a[4], gun: GUN_KEYS[a[5]], dist: a[6], seg: a[7], age: a[8], mult: a[9], owner: a[10], pts: a[11] || null };
}
function encHill(h) { return h ? [Math.round(h.x), Math.round(h.y), h.w, h.h, h.owner, r1(h.t)] : 0; }
function decHill(a) { return a ? { x: a[0], y: a[1], w: a[2], h: a[3], owner: a[4], t: a[5] } : null; }
function encFlags(f) { return f ? [1, 2].map(t => [r1(f[t].x), r1(f[t].y), f[t].carrier == null ? -1 : f[t].carrier, r1(f[t].home.x), r1(f[t].home.y)]) : 0; }
function decFlags(a) { return a ? a.map((f, i) => ({ team: i + 1, x: f[0], y: f[1], carrier: f[2] < 0 ? null : f[2], home: { x: f[3], y: f[4] } })) : null; }
function encCrate(c) { return [c.id, r1(c.x), r1(c.y), GUN_KEYS.indexOf(c.gun), r2(c.t)]; }
function decCrate(a) { return { id: a[0], x: a[1], y: a[2], gun: GUN_KEYS[a[3]], t: a[4] }; }
function encShield(s) { return [s.id, r1(s.x), r1(s.y), r1(s.r), r3(s.flash), r2(s.t), s.owner]; }
function decShield(a) { return { id: a[0], x: a[1], y: a[2], r: a[3], flash: a[4], t: a[5], owner: a[6] }; }
function encPickup(k) { return [k.id, r1(k.x), r1(k.y), PICKUP_KEYS.indexOf(k.kind), r2(k.t)]; }
function decPickup(a) { return { id: a[0], x: a[1], y: a[2], kind: PICKUP_KEYS[a[3]], t: a[4] }; }

const newStats = () => ({ shots: 0, hits: 0, dmg: 0, kills: 0, deaths: 0, guns: {}, pts: 0, caps: 0, infects: 0 });
// Most-used gun from a stats object ("shots fired with it").
function favGun(st) {
  let best = null, n = 0;
  for (const k in st.guns) if (st.guns[k] > n) { n = st.guns[k]; best = k; }
  return best;
}

// =====================================================================
//  GAME (one authoritative instance per room, owned by the server)
// =====================================================================
function createGame() {
  const game = {
    state: 'MENU', mapIdx: 0, map: MAPS[0], tick: 0,
    mode: 'ffa', target: 5, timeLimit: 180, timeLeft: 0,
    players: [], bullets: [], crates: [], shields: [], pickups: [],
    crateTimer: 0, pickupTimer: 0, roundNum: 0, endTimer: 0, winner: null, winnerTeam: 0, roundStartCount: 0,
    teamWins: { 1: 0, 2: 0 }, stats: {}, matchWinner: null, matchWinnerTeam: 0,
    hill: null, flags: null, zero: null, lastInfector: null, mapEvents: true, event: null, eventTimer: EVENT_FIRST, meteors: [],
    shake: 0, time: 0, bannerT: 0, countdown: 0,
    events: [], // cosmetic fx since the last broadcast; the server flushes it
    kills: [],  // {by, victim} since the server last read it
    _bid: 0, _cid: 0, _sid: 0, _kid: 0,
  };

  function emit(type, data) {
    data.t = type; data.k = game.tick;
    if (data.x !== undefined) data.x = r1(data.x);
    if (data.y !== undefined) data.y = r1(data.y);
    game.events.push(data);
  }
  const statsOf = pid => game.stats[pid] || (game.stats[pid] = newStats());
  const teamOf = pid => { const p = byId(pid); return p ? p.team : 0; };

  function makePlayer(slot, sp) {
    const col = COLORS[slot.colorIdx] || COLORS[0];
    return {
      id: slot.pid, color: col.color, dark: col.dark, team: MODES[game.mode].teams ? (slot.team || 1) : game.mode === 'zombie' ? 1 : 0, zombie: false, flag: 0,
      x: sp.x - PW / 2, y: sp.y - PH, vx: 0, vy: 0,
      onGround: true, coyote: 0, frozen: 0, jumpBuf: 0, airJumps: AIR_JUMPS, jumping: false,
      hp: MAX_HP, hpLag: MAX_HP, alive: true, armor: 0, speedT: 0, slowT: 0, onMover: -1, tpCd: 0, respawnT: 0,
      gun: 'pistol', mag: GUNS.pistol.mag, reload: 0, cd: 0, burstLeft: 0, burstT: 0, spin: 0,
      util: slot.util, utilT: 0, utilCd: 0, utilHeld: false, utilHoldT: 0, holdDone: false,
      aim: 0, facing: 1, target: null,
      flash: 0, invuln: 0, squash: 0, runPhase: 0, recoil: 0, dustT: 0,
      dmgAcc: 0, dmgAccT: 0, stepTick: 0, autoGrab: !!slot.bot, // humans grab on their own client (see grabItem)
      input: { left: false, right: false, down: false, jumpHeld: false },
      seq: slot.lastRecvSeq || 0,
    };
  }

  // list = the (online) slots that take part. The server sets game.mode / target / timeLimit first.
  function startMatch(list) {
    game.matchId = (game.matchId || 0) + 1;
    game.map = MAPS[game.mapIdx];
    for (const s of list) s.wins = 0;
    game.roundNum = 0; game.teamWins = { 1: 0, 2: 0 }; game.stats = {};
    game.matchWinner = null; game.matchWinnerTeam = 0;
    for (const s of list) statsOf(s.pid);
    startRound(list);
  }

  function startRound(slotList) {
    game.map = MAPS[game.mapIdx];
    game.roundNum++;
    const list = slotList.slice().sort((a, b) => a.pid - b.pid);
    const m = game.map, all = m.spawns.concat(m.extraSpawns);
    // teams start on opposite sides; free-for-all spreads everyone out
    const sides = !!MODES[game.mode].teams;
    const order = sides
      ? list.slice().sort((a, b) => (a.team || 1) - (b.team || 1) || a.pid - b.pid)
      : list;
    const left = all.filter(sp => sp[0] < COLS / 2).sort((a, b) => a[0] - b[0]);
    const right = all.filter(sp => sp[0] >= COLS / 2).sort((a, b) => b[0] - a[0]);
    let li = 0, ri = 0;
    game.players = order.map((s, i) => {
      let sp;
      if (sides) sp = (s.team || 1) === 1 ? left[li++ % left.length] : right[ri++ % right.length];
      else sp = i < m.spawns.length ? m.spawns[i] : m.extraSpawns[(i - m.spawns.length) % m.extraSpawns.length];
      const p = makePlayer(s, spawnPt(sp));
      if (p.x > W / 2) { p.aim = Math.PI; p.facing = -1; }
      return p;
    });
    game.bullets = []; game.crates = []; game.shields = []; game.pickups = [];
    game.crateTimer = FIRST_CRATE; game.pickupTimer = FIRST_PICKUP;
    game.endTimer = 0; game.winner = null; game.winnerTeam = 0; game.shake = 0;
    game.state = 'PLAYING'; game.bannerT = 0; game.countdown = COUNTDOWN;
    game.roundStartCount = game.players.length;
    game.timeLeft = game.mode === 'ctf' ? CTF_TIME : game.mode === 'zombie' ? ZOMBIE_ROUND : game.timeLimit;
    game.event = null; game.meteors = []; game.eventTimer = EVENT_FIRST;
    game.hill = null; game.flags = null; game.zero = null; game.lastInfector = null;
    if (game.mode === 'koth') moveHill();
    if (game.mode === 'ctf') {
      const home = t => { const sp = spawnPt(t === 1 ? left[0] : right[0]); return { x: sp.x, y: sp.y - 4 }; };
      game.flags = { 1: { team: 1, home: home(1), x: 0, y: 0, carrier: null, dropT: 0 }, 2: { team: 2, home: home(2), x: 0, y: 0, carrier: null, dropT: 0 } };
      for (const f of Object.values(game.flags)) { f.x = f.home.x; f.y = f.home.y; }
    }
    if (game.mode === 'zombie' && game.players.length > 1) { // patient zero
      const z = game.players[Math.floor(Math.random() * game.players.length)];
      game.zero = z.id; turnZombie(z); z.frozen = ZOMBIE_WAKE; // humans get a head start
    }
    for (const p of game.players) puff(p.x + PW / 2, p.y + PH / 2, p.color);
  }

  // ---- fx helpers (replayed as particles on clients) ----
  function sparks(x, y, col, n) { emit('sparks', { x, y, col, n }); }
  function puff(x, y, col) { emit('puff', { x, y, color: col }); }
  function text(x, y, s, color, size, vy, life) { emit('text', { x, y, s, color, size, vy, life }); }
  function ring(x, y, r0, r1_, color, life) { emit('ring', { x, y, r0, r1: r1_, color, life }); }

  function respawn(p) {
    const sp = spawnPt(game.map.spawns[Math.floor(Math.random() * game.map.spawns.length)]);
    p.x = sp.x - PW / 2; p.y = sp.y - PH; p.vx = 0; p.vy = 0; p.onGround = true; p.onMover = -1;
    p.invuln = RESPAWN_INVULN;
    p.frozen = RESPAWN_FREEZE;
    p.burstLeft = 0; p.spin = 0;
    puff(sp.x, sp.y - PH / 2, p.color);
  }

  // Deathmatch: come back at the spawn farthest from everyone else, fresh.
  function dmRevive(p) {
    const m = game.map, foes = game.players.filter(o => o !== p && o.alive);
    let best = null, bd = -1;
    for (const sp of m.spawns.concat(m.extraSpawns)) {
      const pt = spawnPt(sp);
      const d = foes.length ? Math.min(...foes.map(o => Math.hypot(o.x + PW / 2 - pt.x, o.y + PH - pt.y))) : Math.random();
      if (d > bd) { bd = d; best = pt; }
    }
    Object.assign(p, {
      x: best.x - PW / 2, y: best.y - PH, vx: 0, vy: 0, onGround: true, onMover: -1, alive: true,
      hp: MAX_HP, hpLag: MAX_HP, armor: 0, speedT: 0, slowT: 0, invuln: DM_INVULN, frozen: 0, respawnT: 0,
      gun: 'pistol', mag: GUNS.pistol.mag, reload: 0, cd: 0, burstLeft: 0, spin: 0, utilT: 0, lastBy: null,
    });
    puff(best.x, best.y - PH / 2, p.color);
    if (game.mode === 'ctf' || p.zombie) { // ctf: back at your own side; zombies keep their claws
      if (game.mode === 'ctf') {
        const own = m.spawns.concat(m.extraSpawns).filter(sp => (p.team === 1) === (sp[0] < COLS / 2));
        if (own.length) { const pt = spawnPt(own[Math.floor(Math.random() * own.length)]); p.x = pt.x - PW / 2; p.y = pt.y - PH; }
      }
      if (p.zombie) { p.armor = 0; p.gun = 'pistol'; }
    }
  }

  // Someone joined while a timed match (deathmatch / hill / flags) is running: there is no
  // "next round" to wait for, so drop them in after a short respawn delay.
  function addLatePlayer(slot) {
    if (game.state !== 'PLAYING' || !MODES[game.mode].timed || game.players.some(p => p.id === slot.pid)) return false;
    const p = makePlayer(slot, spawnPt(game.map.spawns[0]));
    p.alive = false; p.hp = 0; p.respawnT = 1;
    game.players.push(p);
    statsOf(slot.pid);
    return true;
  }

  // ---- zombie ----
  function turnZombie(p) {
    p.zombie = true; p.team = 2; p.flag = 0;
    p.gun = 'pistol'; p.mag = 0; p.reload = 0; p.spin = 0; p.burstLeft = 0; p.armor = 0;
    if (p.util === 'shield' && p.utilT > 0) p.utilT = 0.01;
  }
  function infect(h, z) {
    turnZombie(h);
    h.frozen = 0.4; h.invuln = 0.8;
    statsOf(z.id).infects++; statsOf(z.id).kills++; statsOf(h.id).deaths++;
    game.lastInfector = z.id;
    game.kills.push({ by: z.id, victim: h.id });
    emit('kill', { x: h.x + PW / 2, y: h.y + PH / 2, color: '#7dff5a', dark: '#2d6a1f', v: h.id, by: z.id, g: 'infect', fell: false });
    text(h.x + PW / 2, h.y - 30, 'BỊ NHIỄM!', '#7dff5a', 18, -50, 1);
  }
  function updateZombies() {
    for (const z of game.players) {
      if (!z.alive || !z.zombie || z.frozen > 0) continue;
      for (const h of game.players) {
        if (h.zombie || !h.alive || h.invuln > 0 || isDashing(h)) continue;
        if (Math.abs(z.x - h.x) < PW - 2 && Math.abs(z.y - h.y) < PH - 4) infect(h, z);
      }
    }
  }

  // ---- king of the hill ----
  function moveHill() {
    const low = game.map.crates.filter(sp => sp[1] * TILE > 300); // keep the hill clear of the HUD
    const spots = low.length >= 2 ? low : game.map.crates, prev = game.hill;
    let pick = spots[Math.floor(Math.random() * spots.length)];
    for (let i = 0; i < 6 && prev && pick[0] * TILE + TILE / 2 === prev.x + HILL_W / 2; i++) pick = spots[Math.floor(Math.random() * spots.length)];
    const cx = pick[0] * TILE + TILE / 2, surf = pick[1] * TILE;
    game.hill = { x: cx - HILL_W / 2, y: surf - HILL_H, w: HILL_W, h: HILL_H, owner: 0, t: HILL_MOVE };
    if (prev) { ring(cx, surf - HILL_H / 2, 10, 90, '#ffd84a', 0.6); text(cx, surf - HILL_H - 10, 'ĐỒI MỚI!', '#ffd84a', 18, -40, 1.2); emit('hill', { x: cx, y: surf }); }
  }
  function updateHill(dt) {
    const h = game.hill;
    if ((h.t -= dt) <= 0) { moveHill(); return; }
    const inside = game.players.filter(p => p.alive && p.x + PW / 2 > h.x && p.x + PW / 2 < h.x + h.w && p.y + PH > h.y && p.y + PH <= h.y + h.h + 2);
    h.owner = inside.length === 1 ? inside[0].id : inside.length > 1 ? -1 : 0;
    if (inside.length === 1) statsOf(inside[0].id).pts += dt;
  }

  // ---- capture the flag ----
  function dropFlag(p) {
    if (!p.flag || !game.flags) return;
    const f = game.flags[p.flag];
    p.flag = 0; f.carrier = null; f.dropT = 0;
    if (p.y > H) { f.x = f.home.x; f.y = f.home.y; text(f.x, f.y - 30, 'CỜ VỀ NHÀ', TEAMS[f.team].color, 15, -40, 1); return; }
    f.x = clamp(p.x + PW / 2, 20, W - 20); f.y = clamp(p.y + PH - 4, 20, H - 20);
    emit('flag', { f: 'drop', team: f.team, x: f.x, y: f.y });
  }
  function updateFlags(dt) {
    for (const f of Object.values(game.flags)) {
      if (f.carrier != null) {
        const c = byId(f.carrier);
        if (!c || !c.alive) { f.carrier = null; f.x = f.home.x; f.y = f.home.y; continue; }
        f.x = c.x + PW / 2; f.y = c.y + PH - 4;
      } else if ((f.x !== f.home.x || f.y !== f.home.y) && (f.dropT += dt) >= FLAG_RETURN) {
        f.x = f.home.x; f.y = f.home.y; f.dropT = 0;
        emit('flag', { f: 'return', team: f.team, x: f.x, y: f.y });
      }
    }
    for (const p of game.players) {
      if (!p.alive || p.frozen > 0) continue;
      for (const f of Object.values(game.flags)) {
        if (f.carrier != null || !touching(p, f.x, f.y - 14)) continue;
        const atHome = f.x === f.home.x && f.y === f.home.y;
        if (f.team !== p.team) { // grab the enemy flag
          f.carrier = p.id; p.flag = f.team;
          emit('flag', { f: 'take', team: f.team, pid: p.id, x: f.x, y: f.y });
        } else if (!atHome) { // return your own dropped flag
          f.x = f.home.x; f.y = f.home.y; f.dropT = 0; statsOf(p.id).pts += 1;
          emit('flag', { f: 'return', team: f.team, pid: p.id, x: f.x, y: f.y });
        }
      }
      // capture: carrying their flag, standing at your own flag while it's home
      const own = game.flags[p.team];
      if (p.flag && own && own.carrier == null && own.x === own.home.x && own.y === own.home.y && touching(p, own.home.x, own.home.y - 14)) {
        const f = game.flags[p.flag];
        p.flag = 0; f.carrier = null; f.x = f.home.x; f.y = f.home.y; f.dropT = 0;
        game.teamWins[p.team]++; statsOf(p.id).caps++;
        emit('flag', { f: 'cap', team: p.team, pid: p.id, x: own.home.x, y: own.home.y });
        game.shake = Math.max(game.shake, 6);
      }
    }
  }

  // ---- random map events ----
  function landingY(x) { // first surface in that column, from the top
    const c = Math.floor(x / TILE);
    for (let r = 0; r < ROWS; r++) { const t = tileAt(game.map, c, r); if (t === 1 || t === 2) return r * TILE; }
    return null;
  }
  function startEvent(type) {
    game.event = { type, t: EVENTS[type].dur };
    emit('event', { type });
    if (type === 'drop') {
      const free = game.map.crates.filter(([cc, r]) => !spotTaken(cc, r));
      const [cc, r] = free.length ? free[Math.floor(Math.random() * free.length)] : game.map.crates[0];
      game.crates = game.crates.filter(c => !(c.cc === cc && c.r === r));
      game.crates.push({ id: ++game._cid, cc, r, x: cc * TILE + TILE / 2, y: r * TILE - 16, gun: 'thunder', t: 0, dead: false });
    }
  }
  function updateEvents(dt) {
    if (game.event) {
      const e = game.event;
      if (e.type === 'meteor' && e.t > 1 && Math.random() < dt / 0.3) {
        const x = rand(48, W - 48), y = landingY(x);
        if (y != null) game.meteors.push({ x, y, t: METEOR_WARN });
      }
      if ((e.t -= dt) <= 0) game.event = null;
    } else if (game.mapEvents && game.state === 'PLAYING' && (game.eventTimer -= dt) <= 0) {
      game.eventTimer = EVENT_GAP + rand(0, 15);
      startEvent(EVENT_KEYS[Math.floor(Math.random() * EVENT_KEYS.length)]);
    }
    for (const m of game.meteors) {
      if ((m.t -= dt) > 0) continue;
      m.dead = true;
      for (const p of game.players) {
        if (!p.alive) continue;
        const dx = p.x + PW / 2 - m.x, dy = p.y + PH / 2 - (m.y - 10), d = Math.hypot(dx, dy), reach = METEOR_SPLASH + PW / 2;
        if (d > reach) continue;
        const f = 1 - clamp(d / reach, 0, 1) * 0.6, n = d || 1;
        hurt(p, METEOR_DMG * f, dx / n, dy / n - 0.4, 380 * f, null, 'meteor', 0);
      }
      emit('explode', { x: m.x, y: m.y - 10, splash: METEOR_SPLASH });
      game.shake = Math.max(game.shake, 10);
    }
    game.meteors = game.meteors.filter(m => !m.dead);
  }

  // Fell off the bottom: original fall damage + respawn. Returns true if that killed the player.
  function onFall(p) {
    p.hp -= FALL_DAMAGE;
    text(clamp(p.x + PW / 2, 30, W - 30), H - 30, '-' + FALL_DAMAGE, '#ff5050', 20, -60, 1);
    if (p.hp <= 0) { p.hp = 0; p.y = H - PH; killPlayer(p, true); return true; }
    respawn(p);
    return false;
  }

  const env = { map: null, players: null, emit, fire, onFall, tick: 0 };
  function updatePlayer(p, dt) {
    env.map = game.map; env.players = game.players; env.tick = game.tick;
    p.stepTick = game.tick;
    playerStep(p, dt, env);
  }

  function useUtility(p) {
    if (tapUtility(p, emit) && p.util === 'shield') {
      const u = UTILS.shield;
      game.shields.push({ id: ++game._sid, owner: p.id, team: p.team, x: p.x + PW / 2, y: p.y + PH / 2, r: u.radius, t: u.dur + u.shrink, flash: 0 });
    }
  }
  const strMult = p => (p.util === 'strength' && p.utilT > 0 ? UTILS.strength.mult : 1);
  const deflecting = p => p.util === 'deflect' && p.utilT > 0;
  const inCircle = (s, x, y) => (x - s.x) ** 2 + (y - s.y) ** 2 < s.r * s.r;
  const byId = id => game.players.find(p => p.id === id);
  const friendly = (team, p) => !!team && p.team === team; // same team (only in team mode)

  function updateShields(dt) {
    const U = UTILS.shield;
    for (const s of game.shields) {
      s.t -= dt; s.flash = Math.max(0, s.flash - dt);
      s.r = s.t > U.shrink ? U.radius : U.radius * Math.max(0, s.t / U.shrink);
    }
    game.shields = game.shields.filter(s => { const o = byId(s.owner); return s.t > 0 && o && o.alive; });
    for (const s of game.shields) for (const p of game.players) {
      if (!p.alive || p.id === s.owner || friendly(s.team, p)) continue; // teammates may shelter inside
      const dx = p.x + PW / 2 - s.x, dy = p.y + PH / 2 - s.y, d = Math.hypot(dx, dy), minD = s.r + PW / 2;
      if (d >= minD || s.r < 4) continue;
      const nx = d > 0.01 ? dx / d : (p.x + PW / 2 >= s.x ? 1 : -1), ny = d > 0.01 ? dy / d : 0, push = minD - d;
      moveX(game.map, p, nx * push);
      if (Math.abs(ny * push) > 0.01) moveY(game.map, p, ny * push);
      const vn = p.vx * nx + p.vy * ny;
      if (vn < 0) { p.vx -= vn * nx; p.vy -= vn * ny; }
    }
  }

  function fire(p, ang) {
    const g = GUNS[p.gun], pv = pivot(p);
    const mx = pv.x + Math.cos(ang) * g.len, my = pv.y + Math.sin(ang) * g.len;
    for (let n = 0; n < g.pellets; n++) {
      let a = ang;
      if (g.pellets > 1) a += ((n / (g.pellets - 1)) * 2 - 1) * g.spread * DEG + rand(-3, 3) * DEG;
      else a += rand(-1, 1) * g.spread * DEG;
      const sp = g.speed * (g.pellets > 1 || g.flame ? rand(0.85, 1.1) : 1);
      game.bullets.push({
        id: ++game._bid, x: mx, y: my, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, owner: p.id, team: p.team, gun: p.gun, dist: 0, seg: 0, age: 0, dead: false,
        hit: g.pierce ? new Set() : null, mult: strMult(p), pts: g.beam ? [[mx, my]] : null, back: false, scored: false,
      });
    }
    const st = statsOf(p.id);
    st.shots += g.pellets; st.guns[p.gun] = (st.guns[p.gun] || 0) + 1;
    emit(g.flame ? 'flame' : 'fire', fireFx(p, ang));
    fireCore(p, ang);
    if (g.shake) game.shake = Math.max(game.shake, g.shake);
  }

  function dmgAt(g, dist) { return g.dmg + (g.minDmg - g.dmg) * clamp(dist / g.range, 0, 1); }

  // Returns the damage actually dealt (0 if blocked: invulnerable, dashing, teammate...).
  function hurt(p, dmg, nx, ny, kb, src, gun, srcTeam) {
    if (!p.alive || p.invuln > 0 || dmg <= 0 || isDashing(p)) return 0;
    if (src !== p.id && friendly(srcTeam, p)) return 0; // no friendly fire
    if (src != null && src !== p.id) { p.lastBy = src; p.lastGun = gun; p.lastHitT = game.time; }
    if (src == null && gun) { p.lastEnv = gun; p.lastEnvT = game.time; }
    if (p.zombie) dmg *= ZOMBIE_ARMOR;
    let left = dmg;
    if (p.armor > 0) { const a = Math.min(p.armor, left); p.armor -= a; left -= a; }
    const dealt = Math.min(p.hp, left) + (dmg - left);
    p.hp = Math.max(0, p.hp - left);
    p.flash = 0.08;
    p.vx += nx * kb;
    p.vy += ny * kb * 0.6 - kb * 0.2;
    p.dmgAcc += dmg;
    if (p.dmgAccT <= 0) p.dmgAccT = 0.07;
    if (dmg >= 10) game.shake = Math.max(game.shake, dmg * 0.25);
    if (src != null && src !== p.id) statsOf(src).dmg += dealt;
    if (p.hp <= 0) killPlayer(p);
    return dealt;
  }

  function killPlayer(p, fell) {
    p.alive = false; p.hp = 0;
    const cx = p.x + PW / 2, cy = clamp(p.y + PH / 2, 0, H - 10);
    const recent = p.lastBy != null && game.time - p.lastHitT < 5;
    const by = recent ? p.lastBy : null;
    game.kills.push({ by, victim: p.id });
    statsOf(p.id).deaths++;
    if (by != null && by !== p.id) statsOf(by).kills++;
    if (game.mode === 'dm' || game.mode === 'koth') p.respawnT = DM_RESPAWN;
    if (game.mode === 'ctf') { dropFlag(p); p.respawnT = CTF_RESPAWN; }
    if (game.mode === 'zombie') { // humans come back as zombies; zombies just respawn
      p.respawnT = ZOMBIE_RESPAWN;
      if (!p.zombie) { turnZombie(p); if (by != null) game.lastInfector = by; }
    }
    const env = !recent && p.lastEnv && game.time - p.lastEnvT < 3 ? p.lastEnv : null;
    emit('kill', { x: cx, y: cy, color: p.color, dark: p.dark, v: p.id, by, g: recent ? p.lastGun : env, fell: !!fell });
    game.shake = Math.max(game.shake, 9);
  }

  function explode(b) {
    const g = GUNS[b.gun], base = dmgAt(g, b.dist);
    let hitFoe = false;
    for (const p of game.players) {
      if (!p.alive) continue;
      const cx = p.x + PW / 2, cy = p.y + PH / 2;
      const dx = cx - b.x, dy = cy - b.y, d = Math.hypot(dx, dy);
      const reach = g.splash + PW / 2;
      if (d > reach) continue;
      if (game.shields.some(s => inCircle(s, cx, cy) && !inCircle(s, b.x, b.y))) continue;
      const f = 1 - clamp(d / reach, 0, 1) * 0.6, n = d || 1;
      const dealt = hurt(p, base * f * (p.id === b.owner ? g.selfDmg : b.mult), dx / n, dy / n - 0.3, g.kb * f, b.owner, b.gun, b.team);
      if (dealt > 0 && p.id !== b.owner) hitFoe = true;
    }
    if (hitFoe && !b.scored) { b.scored = true; statsOf(b.owner).hits++; }
    emit('explode', { x: b.x, y: b.y, splash: g.splash });
    game.shake = Math.max(game.shake, 12);
  }

  function updateBullets(dt) {
    for (const b of game.bullets) {
      if (b.dead) continue;
      const g = GUNS[b.gun];
      b.age += dt;
      if (g.fuse && b.age >= g.fuse) { b.dead = true; explode(b); continue; }
      if (g.grav) b.vy = Math.min(1400, b.vy + g.grav * dt);
      if (g.boomer) { // out until half range or a wall, then home back to the thrower through walls
        const o = byId(b.owner);
        if (!b.back && b.dist >= g.range / 2) { b.back = true; b.hit = new Set(); }
        if (b.back) {
          if (!o || !o.alive || b.age > 4) { b.dead = true; continue; }
          const tx = o.x + PW / 2 - b.x, ty = o.y + PH / 2 - b.y, tl = Math.hypot(tx, ty) || 1;
          if (tl < 22) { // caught
            b.dead = true;
            if (o.gun === 'boomerang' && o.mag < g.mag && o.reload <= 0) o.mag++;
            emit('catch', { pid: o.id, x: b.x, y: b.y });
            continue;
          }
          const spd = g.speed * 1.1;
          b.vx = tx / tl * spd; b.vy = ty / tl * spd;
        }
      }
      const sp = Math.hypot(b.vx, b.vy) || 1;
      const steps = Math.max(1, Math.ceil(sp * dt / 8)), sdt = dt / steps;
      if (g.splash && Math.random() < 0.6) emit('smoke', { x: b.x - b.vx * 0.02, y: b.y - b.vy * 0.02 });
      for (let s = 0; s < steps && !b.dead; s++) {
        const ox = b.x, oy = b.y;
        b.x += b.vx * sdt; b.y += b.vy * sdt; b.dist += sp * sdt; b.seg += sp * sdt;
        if (!g.fuse && !g.boomer && b.dist >= g.range) {
          b.dead = true;
          if (g.splash) explode(b);
          else if (!g.flame) emit('dot', { x: b.x, y: b.y, color: g.color });
          break;
        }
        if (b.x < -40 || b.x > W + 40 || b.y < -400 || b.y > H + 60) { b.dead = true; break; }

        let bounced = false;
        for (const sh of game.shields) {
          if (sh.owner === b.owner || friendly(sh.team, { team: b.team }) || sh.r < 4 || !inCircle(sh, b.x, b.y)) continue;
          if (g.flame || inCircle(sh, ox, oy)) { b.dead = true; break; }
          const dx = ox - sh.x, dy = oy - sh.y, d = Math.hypot(dx, dy) || 1, nx = dx / d, ny = dy / d;
          const dot = b.vx * nx + b.vy * ny;
          b.vx -= 2 * dot * nx; b.vy -= 2 * dot * ny;
          b.x = ox; b.y = oy; b.seg = 0; sh.flash = 0.15;
          if (b.pts) b.pts.push([ox, oy]);
          sparks(ox, oy, UTILS.shield.color, 3);
          bounced = true; break;
        }
        if (b.dead) break;
        if (bounced) continue;

        if (!(g.boomer && b.back) && tileAt(game.map, Math.floor(b.x / TILE), Math.floor(b.y / TILE)) === 1) {
          if (g.boomer) { b.x = ox; b.y = oy; b.back = true; b.hit = new Set(); sparks(ox, oy, g.color, 3); break; }
          if (g.bounce || g.ricochet) {
            const hitX = tileAt(game.map, Math.floor(b.x / TILE), Math.floor(oy / TILE)) === 1;
            const hitY = tileAt(game.map, Math.floor(ox / TILE), Math.floor(b.y / TILE)) === 1;
            const k = g.ricochet ? 1 : g.bounce;
            b.x = ox; b.y = oy; b.seg = 0;
            if (hitX || !hitY) b.vx *= -k;
            if (hitY || !hitX) { b.vy *= -k; if (!g.ricochet) b.vx *= 0.75; }
            if (b.pts) b.pts.push([ox, oy]);
            if (sp > 200) sparks(b.x, b.y, g.ricochet ? g.color : '#dddddd', g.ricochet ? 5 : 2);
            if (g.ricochet) continue;
            break;
          }
          b.dead = true;
          if (g.splash) explode(b);
          else if (!g.flame) sparks(ox, oy, g.color, 4);
          break;
        }
        for (const p of game.players) {
          if (!p.alive || p.id === b.owner || (b.hit && b.hit.has(p.id)) || isDashing(p) || friendly(b.team, p)) continue;
          if (b.x > p.x - 3 && b.x < p.x + PW + 3 && b.y > p.y - 3 && b.y < p.y + PH + 3) {
            if (deflecting(p) && !g.splash) {
              const src = byId(b.owner);
              let tx = -b.vx, ty = -b.vy;
              if (src && src.alive) { tx = src.x + PW / 2 - b.x; ty = src.y + PH / 2 - b.y; }
              const tl = Math.hypot(tx, ty) || 1;
              b.vx = tx / tl * sp; b.vy = ty / tl * sp;
              b.owner = p.id; b.team = p.team; b.mult = strMult(p); b.seg = 0; b.back = false;
              if (b.hit) b.hit = new Set([p.id]);
              if (b.pts) b.pts.push([b.x, b.y]);
              sparks(b.x, b.y, UTILS.deflect.color, 6);
              break;
            }
            if (g.splash) { b.dead = true; explode(b); break; }
            const dealt = hurt(p, dmgAt(g, b.dist) * b.mult, b.vx / sp, b.vy / sp, g.kb, b.owner, b.gun, b.team);
            if (dealt > 0) {
              if (!b.scored) { b.scored = true; statsOf(b.owner).hits++; }
              if (g.slow && p.alive) { p.slowT = Math.max(p.slowT, g.slow); emit('frost', { x: b.x, y: b.y }); }
            }
            if (g.pierce) { b.hit.add(p.id); if (!g.flame) sparks(b.x, b.y, g.slow ? g.color : '#ffffff', 8); }
            else { b.dead = true; sparks(b.x, b.y, g.slow ? g.color : '#ffffff', 5); break; }
          }
        }
      }
      if (b.dead && b.pts) {
        b.pts.push([b.x, b.y]);
        emit('beam', { pts: b.pts.map(q => [r1(q[0]), r1(q[1])]), color: g.color });
        b.pts = null;
      }
    }
    game.bullets = game.bullets.filter(b => !b.dead);
  }

  function pickGun() {
    const list = GUN_KEYS.filter(k => GUNS[k].weight > 0);
    let r = Math.random() * list.reduce((s, k) => s + GUNS[k].weight, 0);
    for (const k of list) { r -= GUNS[k].weight; if (r <= 0) return k; }
    return list[0];
  }
  const spotTaken = (cc, r) => game.crates.some(c => c.cc === cc && c.r === r) || game.pickups.some(k => k.cc === cc && k.r === r);
  function spawnCrate() {
    if (game.crates.filter(c => !GUNS[c.gun].super).length >= MAX_CRATES) return;
    const free = game.map.crates.filter(([cc, r]) => !spotTaken(cc, r));
    if (!free.length) return;
    const [cc, r] = free[Math.floor(Math.random() * free.length)];
    const c = { id: ++game._cid, cc, r, x: cc * TILE + TILE / 2, y: r * TILE - 16, gun: pickGun(), t: 0, dead: false };
    game.crates.push(c);
    ring(c.x, c.y, 4, 40, GUNS[c.gun].color, 0.4);
    emit('crate', { x: c.x, y: c.y });
  }
  const touching = (p, x, y) => Math.abs(p.x + PW / 2 - x) < PW / 2 + 13 && Math.abs(p.y + PH / 2 - y) < PH / 2 + 13;
  function updateCrates(dt) {
    if (game.state === 'PLAYING') { game.crateTimer -= dt; if (game.crateTimer <= 0) { game.crateTimer = game.mode === 'zombie' ? CRATE_INTERVAL * 0.6 : CRATE_INTERVAL; spawnCrate(); } }
    for (const c of game.crates) {
      c.t += dt;
      for (const p of game.players) {
        if (!p.autoGrab || !touching(p, c.x, c.y) || !canGrab(p, 'c', c)) continue;
        grabEffect(p, 'c', c); grabFx(emit, p, 'c', c);
        c.dead = true;
        break;
      }
    }
    game.crates = game.crates.filter(c => !c.dead);
  }

  // ---- health / armor / speed pickups ----
  function spawnPickup() {
    if (game.pickups.length >= MAX_PICKUPS) return;
    const free = game.map.crates.filter(([cc, r]) => !spotTaken(cc, r));
    if (!free.length) return;
    const [cc, r] = free[Math.floor(Math.random() * free.length)];
    const roll = Math.random(), kind = roll < 0.4 ? 'health' : roll < 0.7 ? 'armor' : 'speed';
    game.pickups.push({ id: ++game._kid, cc, r, x: cc * TILE + TILE / 2, y: r * TILE - 14, kind, t: 0, dead: false });
    ring(cc * TILE + TILE / 2, r * TILE - 14, 4, 34, PICKUPS[kind].color, 0.4);
  }
  function updatePickups(dt) {
    if (game.state === 'PLAYING') { game.pickupTimer -= dt; if (game.pickupTimer <= 0) { game.pickupTimer = PICKUP_INTERVAL; spawnPickup(); } }
    for (const k of game.pickups) {
      k.t += dt;
      for (const p of game.players) {
        if (!p.autoGrab || !touching(p, k.x, k.y) || !canGrab(p, 'k', k)) continue;
        grabEffect(p, 'k', k); grabFx(emit, p, 'k', k);
        k.dead = true;
        break;
      }
    }
    game.pickups = game.pickups.filter(k => !k.dead);
  }

  function applyInput(p, b) { applyInputBits(p, b, game.state, game.countdown, useUtility); }

  // A client saw its player touch an item and grabbed it straight away; the request carries the
  // input step it happened before, so the server applies it at that same step. First come, first
  // served: the item must still be there and (give or take a little) within reach.
  const GRAB_SLACK = 48;
  function grabItem(p, req) {
    if (game.state !== 'PLAYING' || game.countdown > 0) return false;
    const list = req.k === 'c' ? game.crates : game.pickups, item = list.find(i => i.id === req.id && !i.dead);
    if (!item || !canGrab(p, req.k, item)) return false;
    if (Math.abs(p.x + PW / 2 - item.x) > PW / 2 + 13 + GRAB_SLACK || Math.abs(p.y + PH / 2 - item.y) > PH / 2 + 13 + GRAB_SLACK) return false;
    grabEffect(p, req.k, item); grabFx(emit, p, req.k, item);
    item.dead = true;
    if (req.k === 'c') game.crates = game.crates.filter(c => !c.dead); else game.pickups = game.pickups.filter(k => !k.dead);
    return true;
  }
  // take() yields plain input bytes, or { b, grabs } when grab requests ride on that step
  const bitsOf = x => (typeof x === 'number' ? x : x.b);

  // Who has won the whole match (rounds modes)? Returns {pid} or {team} or null.
  function matchDecided(slots) {
    if (MODES[game.mode].teams) {
      for (const t of [1, 2]) if (game.teamWins[t] >= game.target) return { team: t };
      return null;
    }
    const top = Object.values(slots).filter(s => (s.wins || 0) >= game.target).sort((a, b) => b.wins - a.wins)[0];
    return top ? { pid: top.pid } : null;
  }
  function endMatch(winner) {
    game.state = 'MATCH_OVER';
    game.matchWinner = winner && winner.pid != null ? winner.pid : null;
    game.matchWinnerTeam = winner && winner.team ? winner.team : 0;
    game.bullets = [];
  }

  // take(p, draining) -> the input bytes to run for player p this tick. Each input is exactly one
  // player step, so the server runs the same steps the client predicted (no guessing, no skipping).
  function update(dt, slots, take) {
    game.tick++;
    game.time += dt;
    if (game.state === 'MENU' || game.state === 'MATCH_OVER' || game.state === 'VOTE') return;
    game.shake = Math.max(0, game.shake - dt * 30);
    game.bannerT = Math.max(0, game.bannerT - dt);
    if (game.countdown > 0) {
      for (const p of game.players) for (const x of take(p, true)) { applyInput(p, bitsOf(x)); p.stepTick = game.tick; }
      const before = Math.ceil(game.countdown);
      game.countdown -= dt;
      if (game.countdown <= 0) { game.countdown = 0; game.bannerT = 0.9; }
      else if (Math.ceil(game.countdown) !== before) game.shake = Math.max(game.shake, 3);
      return;
    }
    for (const p of game.players) for (const x of take(p, false)) {
      if (x.grabs) for (const g of x.grabs) grabItem(p, g);
      applyInput(p, bitsOf(x)); updatePlayer(p, dt);
    }
    updateShields(dt);
    updateBullets(dt);
    updateCrates(dt);
    updatePickups(dt);
    if (game.state === 'PLAYING') { // the round's result is final once the scoreboard is up
      updateEvents(dt);
      if (game.mode === 'zombie') updateZombies();
      if (game.mode === 'koth') updateHill(dt);
      if (game.mode === 'ctf') updateFlags(dt);
    }
    for (const p of game.players) {
      if (p.dmgAccT > 0) {
        p.dmgAccT -= dt;
        if (p.dmgAccT <= 0) {
          const d = p.dmgAcc;
          text(p.x + PW / 2 + rand(-6, 6), p.y - 22, d < 10 ? d.toFixed(1) : String(Math.round(d)), d >= 20 ? '#ff5050' : d >= 8 ? '#ffb040' : '#ffffff', d >= 20 ? 22 : 15, -70, 0.8);
          p.dmgAcc = 0;
        }
      }
    }

    if (MODES[game.mode].timed || game.mode === 'zombie')
      for (const p of game.players) if (!p.alive && p.respawnT > 0 && (p.respawnT -= dt) <= 0) dmRevive(p);

    if (MODES[game.mode].timed) {
      if (game.state !== 'PLAYING') return;
      if (game.mode === 'ctf') { const d = matchDecided(slots); if (d) { endMatch(d); return; } }
      if ((game.timeLeft -= dt) <= 0) {
        game.timeLeft = 0;
        if (game.mode === 'ctf') { const [a, b] = [game.teamWins[1], game.teamWins[2]]; endMatch(a === b ? null : { team: a > b ? 1 : 2 }); return; }
        const key = game.mode === 'koth' ? 'pts' : 'kills';
        const ids = game.players.map(p => p.id).filter(id => game.stats[id]);
        const best = ids.sort((a, b) => (game.stats[b][key] - game.stats[a][key]) || (game.stats[a].deaths - game.stats[b].deaths))[0];
        endMatch(best != null && game.stats[best][key] > 0 ? { pid: best } : null);
      }
      return;
    }

    if (game.state !== 'PLAYING' || game.roundStartCount <= 1) return;
    if (game.mode === 'zombie') {
      if (game.players.length > 1 && !game.players.some(p => p.zombie)) { // the only zombie left the game
        const alive = game.players.filter(p => p.alive);
        if (alive.length) { const z = alive[Math.floor(Math.random() * alive.length)]; game.zero = z.id; turnZombie(z); z.frozen = ZOMBIE_WAKE; text(z.x + PW / 2, z.y - 30, 'ZOMBIE MỚI!', '#7dff5a', 18, -50, 1.2); }
      }
      const humans = game.players.filter(p => p.alive && !p.zombie).length, anyHuman = game.players.some(p => !p.zombie);
      const timeUp = (game.timeLeft -= dt) <= 0;
      if (anyHuman && humans > 0 && !timeUp) { game.endTimer = 0; return; }
      game.timeLeft = Math.max(0, game.timeLeft);
      if ((game.endTimer += dt) <= 0.9 && !timeUp) return;
      game.winner = null;
      const credit = id => { const s = slots[id]; if (s) s.wins = (s.wins || 0) + 1; };
      if (humans > 0) { game.winnerTeam = 1; for (const p of game.players) if (p.alive && !p.zombie) credit(p.id); }
      else { game.winnerTeam = 2; if (game.zero != null) credit(game.zero); if (game.lastInfector != null && game.lastInfector !== game.zero) credit(game.lastInfector); }
      game.state = 'ROUND_OVER';
      return;
    }
    const alive = game.players.filter(p => p.alive);
    const teamsAlive = new Set(alive.map(p => p.team));
    const over = game.mode === 'team' ? teamsAlive.size <= 1 : alive.length <= 1;
    if (!over) { game.endTimer = 0; return; }
    game.endTimer += dt;
    if (game.endTimer <= 0.9) return;
    if (game.mode === 'team') {
      game.winnerTeam = alive.length ? alive[0].team : 0;
      if (game.winnerTeam) {
        game.teamWins[game.winnerTeam]++;
        for (const p of game.players) if (p.team === game.winnerTeam) { const s = slots[p.id]; if (s) s.wins = (s.wins || 0) + 1; }
      }
      game.winner = null;
    } else {
      game.winner = alive.length === 1 ? alive[0].id : null;
      if (game.winner != null) { const ws = slots[game.winner]; if (ws) ws.wins = (ws.wins || 0) + 1; }
    }
    game.state = 'ROUND_OVER';
  }

  return { game, update, startMatch, startRound, applyInput, matchDecided, endMatch, startEvent, grabItem, addLatePlayer };
}

const api = {
  W, H, TILE, COLS, ROWS, PW, PH, MAX_HP, STEP, MOVER_H,
  GUNS, GUN_KEYS, UTILS, UTIL_KEYS, THEMES, MAPS, COLORS, ACCESSORIES, ACC_NAMES, MAX_ROOM_PLAYERS, IN,
  MODES, MODE_KEYS, TARGETS, TIME_LIMITS, TEAMS, PICKUPS, PICKUP_KEYS, MAX_ARMOR,
  COUNTDOWN, TAP_MAX, RELOAD_HOLD, LOW_AMMO, JUMP_BUFFER,
  clamp, rand, rng, angLerp, tileAt, spawnPt, moverPos, favGun,
  moveStep, playerStep, applyInputBits, touchingItem, canGrab, grabEffect, grabFx, fireCore, fireFx, pivot, tapUtility, isDashing, isCloaked,
  encPlayer, decPlayer, encBullet, decBullet, encCrate, decCrate, encShield, decShield, encPickup, decPickup,
  encHill, decHill, encFlags, decFlags, KILL_FX, KILL_FX_KEYS, EVENTS, EVENT_KEYS, METEOR_WARN, CTF_TIME, ZOMBIE_ROUND, HILL_MOVE,
  createGame,
};

if (typeof module !== 'undefined' && module.exports) module.exports = api;
else root.PB = api;

})(typeof window !== 'undefined' ? window : globalThis);
