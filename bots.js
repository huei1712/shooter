'use strict';
// Server-side bot players. A bot is a room slot without a socket; every simulation step it
// produces one input byte, exactly like a human client would, so it plays by the same rules.
const PB = require('./shared/game.js');
const { TILE, COLS, ROWS, PW, PH, W, H, STEP, GUNS, IN } = PB;

const NAMES = ['Lan', 'Minh', 'Tuấn', 'Hoa', 'Khoa', 'Vy', 'Nam', 'My', 'Phúc', 'Linh'];
const DIFFS = {
  easy:   { label: 'DỄ',   react: 0.42, shoot: 0.5,  dodge: 0.05, util: 0.25, idle: 0.2 },
  normal: { label: 'VỪA',  react: 0.22, shoot: 0.85, dodge: 0.3,  util: 0.7,  idle: 0.05 },
  hard:   { label: 'KHÓ',  react: 0.1,  shoot: 1,    dodge: 0.6,  util: 1,    idle: 0 },
};
const DIFF_KEYS = Object.keys(DIFFS);
// distance each gun likes to fight at
const RANGE = { pistol: 350, revolver: 450, smg: 230, rifle: 400, burst: 450, shotgun: 130, minigun: 300, flamer: 100, sniper: 650, railgun: 600, grenade: 380, rocket: 450, frost: 320, boomerang: 300 };

const solid = (map, c, r) => PB.tileAt(map, c, r) === 1;
const standable = (map, c, r) => { const t = PB.tileAt(map, c, r); return t === 1 || t === 2; };

// Rows of free fall below (col, fromRow) before something to stand on; Infinity = the void.
function dropBelow(map, col, fromRow) {
  for (let r = Math.max(0, fromRow); r < ROWS; r++) if (standable(map, col, r)) return r - fromRow;
  return Infinity;
}

// Is there something to land on up to ~6 rows higher, within a few columns toward dir?
function ledgeAbove(map, col, feetRow, dir) {
  for (let dc = 0; dc <= 4; dc++) {
    const c = col + dc * (dir || 0);
    for (let r = feetRow - 1; r >= feetRow - 6; r--) if (standable(map, c, r) && !solid(map, c, r - 1) && !solid(map, c, r - 2)) return true;
    if (!dir) break;
  }
  return false;
}

// Is the straight line between two points free of solid tiles (the ones that stop bullets)?
function lineClear(map, x0, y0, x1, y1) {
  const dx = x1 - x0, dy = y1 - y0, n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 10));
  for (let i = 1; i < n; i++) {
    const x = x0 + dx * i / n, y = y0 + dy * i / n;
    if (solid(map, Math.floor(x / TILE), Math.floor(y / TILE))) return false;
  }
  return true;
}
// Can p's gun see o? Checked from the gun pivot to o's head, chest and feet so a target
// half behind a ledge still counts as visible.
function canSee(map, p, o) {
  const pv = PB.pivot(p), ox = o.x + PW / 2;
  return lineClear(map, pv.x, pv.y, ox, o.y + 8) || lineClear(map, pv.x, pv.y, ox, o.y + PH / 2) || lineClear(map, pv.x, pv.y, ox, o.y + PH - 6);
}

function newBrain() {
  return { t: 0, seeT: 0, sees: false, underT: 0, detourT: 0, detourDir: 0, ignore: new Map(), move: 0, shoot: false, jumpHold: 0, jumpNow: false, airJumpAt: 0, util: 0, lastHp: 100, strafe: 1, strafeT: 0, stuck: 0, lastX: 0 };
}

// Slower, "human" decisions a few times a second.
function decide(room, p, s, cfg) {
  const ai = s.ai, g = room.game, map = g.map;
  const cx = p.x + PW / 2, cy = p.y + PH / 2;
  let target = null, td = Infinity;
  for (const o of g.players) {
    if (o === p || !o.alive || PB.isCloaked(o) || (p.team && o.team === p.team)) continue;
    const d = Math.hypot(o.x + PW / 2 - cx, o.y + PH / 2 - cy);
    if (d < td) { td = d; target = o; }
  }
  const ignored = key => (ai.ignore.get(key) || 0) > g.time; // things we couldn't reach lately
  let crate = null, cd = Infinity;
  for (const c of g.crates) { if (ignored('c' + c.id)) continue; const d = Math.hypot(c.x - cx, c.y - cy); if (d < cd) { cd = d; crate = c; } }

  if (Math.random() < cfg.idle) { ai.move = 0; ai.shoot = false; return; }

  // pickups worth a detour: health when hurt, armor when bare, speed when close
  let pick = null, pd = Infinity;
  for (const k of g.pickups || []) {
    if (ignored('k' + k.id)) continue;
    const d = Math.hypot(k.x - cx, k.y - cy);
    const want = k.kind === 'health' ? (p.hp < 60 ? 700 : 0) : k.kind === 'armor' ? (p.armor < 20 ? 400 : 0) : 280;
    if (d < want && d < pd) { pd = d; pick = k; }
  }

  // where to go
  let goalX = cx, goalY = cy, objective = false;
  const flags = g.flags;
  if (p.zombie) { // claws only: run them down
    if (target) { goalX = target.x + PW / 2; goalY = target.y + PH / 2; objective = true; }
  } else if (g.mode === 'koth' && g.hill && !(target && td < 160)) {
    goalX = g.hill.x + g.hill.w / 2; goalY = g.hill.y + g.hill.h - PH / 2; objective = true;
  } else if (g.mode === 'ctf' && flags) {
    const own = flags[p.team], foe = flags[p.team === 1 ? 2 : 1];
    const ownHome = own.x === own.home.x && own.y === own.home.y;
    let goal = null;
    if (p.flag) goal = own.home;                                       // bring it home
    else if (own.carrier != null) { const c = g.players.find(o => o.id === own.carrier); if (c) goal = { x: c.x + PW / 2, y: c.y + PH }; } // chase the thief
    else if (!ownHome) goal = own;                                    // return our dropped flag
    else if (p.id % 2 === 0 || foe.carrier == null) goal = foe.carrier == null ? foe : own.home; // attack, or escort/defend
    else goal = own.home;
    if (goal && !(target && td < 140 && !p.flag)) { goalX = goal.x; goalY = goal.y - PH / 2; objective = true; }
  }
  let goalKey = null;
  if (objective) { /* mode objective beats everything else */ }
  else if (pick) { goalX = pick.x; goalY = pick.y; goalKey = 'k' + pick.id; }
  else if (crate && (cd < 320 || (p.gun === 'pistol' && cd < 800))) { goalX = crate.x; goalY = crate.y; goalKey = 'c' + crate.id; }
  else if (target && !canSee(map, p, target)) { // behind a wall: go around it instead of shooting the wall
    goalX = target.x + PW / 2; goalY = target.y + PH / 2;
    if (Math.abs(goalX - cx) < 40 && p.onGround && Math.random() < 0.5 && (!map.open || ledgeAbove(map, Math.floor(cx / TILE), Math.floor((p.y + PH) / TILE), 0))) { ai.jumpNow = true; ai.jumpHold = 40; ai.airJumpAt = 0.3; }
  }
  else if (target) {
    const pref = RANGE[p.gun] || 350, dx = target.x + PW / 2 - cx;
    if (Math.abs(dx) > pref + 70) goalX = target.x + PW / 2;
    else if (Math.abs(dx) < pref - 70) goalX = cx - Math.sign(dx || 1) * 200;
    else {
      if ((ai.strafeT -= cfg.react) <= 0) { ai.strafe = Math.random() < 0.5 ? -1 : 1; ai.strafeT = 0.6 + Math.random(); }
      goalX = cx + ai.strafe * 120;
    }
    goalY = target.y + PH / 2;
  }
  // Right under (or over) something we can't jump up / drop down to: walk off to one side for a moment
  // (to reach a stepping platform), and give up on that pickup / crate for a while.
  const under = Math.abs(goalX - cx) < 48 && Math.abs(goalY - cy) > 90; // straight above or below us
  if (under && p.onGround) ai.underT += cfg.react; else if (!under) ai.underT = 0;
  if (ai.underT > 1.2) {
    ai.underT = 0; ai.detourT = 1.1; ai.detourDir = ai.detourDir ? -ai.detourDir : (Math.random() < 0.5 ? -1 : 1);
    if (goalKey) ai.ignore.set(goalKey, g.time + 8);
  }
  if (ai.detourT > 0) { ai.detourT -= cfg.react; goalX = cx + ai.detourDir * 220; }
  ai.move = Math.abs(goalX - cx) < 14 ? 0 : Math.sign(goalX - cx);

  // climb toward a higher goal - on void maps only if there's a ledge to land on
  const col = Math.floor(cx / TILE), feetRow = Math.floor((p.y + PH) / TILE);
  if (p.onGround && goalY < cy - 50 && Math.random() < 0.7 && (!map.open || ledgeAbove(map, col, feetRow, ai.move))) {
    ai.jumpNow = true; ai.jumpHold = 40; ai.airJumpAt = 0.32;
  }

  // stuck against something: jump it
  if (ai.move && Math.abs(p.x - ai.lastX) < 2 && p.onGround) { if (++ai.stuck > 1) { ai.jumpNow = true; ai.jumpHold = 40; ai.airJumpAt = 0.3; ai.stuck = 0; } }
  else ai.stuck = 0;
  ai.lastX = p.x;

  // got hit: dodge
  const tookDamage = p.hp < ai.lastHp - 0.5;
  ai.lastHp = p.hp;
  if (tookDamage && Math.random() < cfg.dodge) {
    if (p.onGround) { ai.jumpNow = true; ai.jumpHold = 20 + Math.random() * 25; }
    ai.strafe = -ai.strafe; ai.move = ai.strafe;
  }

  ai.shoot = !p.zombie && !!target && td < GUNS[p.gun].range * 0.92 && Math.random() < cfg.shoot;
  if (p.zombie && target && target.y < p.y - 40 && p.onGround && Math.random() < 0.6 && (!map.open || ledgeAbove(map, col, feetRow, ai.move))) { ai.jumpNow = true; ai.jumpHold = 40; ai.airJumpAt = 0.3; }

  // utility
  if (!ai.util && p.utilT <= 0 && p.utilCd <= 0 && Math.random() < cfg.util) {
    const near = target && td < 420, hurt = p.hp < 55;
    const use = {
      shield: near && hurt, deflect: near && (hurt || Math.random() < 0.3), strength: near,
      dash: target && (Math.abs(target.x - p.x) > 260 || (near && hurt)), heal: p.hp < 50,
      cloak: hurt && near, jetpack: target && target.y < p.y - 90,
    }[p.util];
    if (use) ai.util = 2;
  }
}

// Called once per simulation step for each bot; returns that step's input byte.
function botInput(room, p, s) {
  if (!s.ai) s.ai = newBrain();
  const ai = s.ai, cfg = DIFFS[s.diff] || DIFFS.normal, map = room.game.map;
  if (!p.alive) return 0;
  if ((ai.t -= STEP) <= 0) { decide(room, p, s, cfg); ai.t = cfg.react * (0.7 + Math.random() * 0.6); }

  let move = ai.move;
  const feetRow = Math.floor((p.y + PH) / TILE), cx = p.x + PW / 2;
  if (p.onGround && move) {
    const ahead = Math.floor((cx + move * (PW / 2 + 6)) / TILE);
    // a wall at body height: jump it
    if (solid(map, ahead, feetRow - 1) || solid(map, ahead, feetRow - 2)) { if (!ai.jumpHold) { ai.jumpNow = true; ai.jumpHold = 40; ai.airJumpAt = 0.3; } }
    // the void (open maps): never walk off
    else if (dropBelow(map, ahead, feetRow) === Infinity) move = 0;
  }
  // In the air on a void map: never drift over the void; if we're already over it, head back to
  // the nearest ground we can still reach and keep the air jump to save ourselves.
  let overVoid = false;
  if (!p.onGround && map.open) {
    const col = Math.floor(cx / TILE), from = Math.max(0, feetRow - 2);
    overVoid = dropBelow(map, col, from) === Infinity;
    const aheadOk = !move || dropBelow(map, Math.floor((cx + move * 48) / TILE), from) !== Infinity;
    if (overVoid || !aheadOk) {
      let best = null;
      for (let d = 0; d < 12 && best === null; d++)
        for (const sgn of [-1, 1]) { const c = col + sgn * d; if (c >= 0 && c < COLS && dropBelow(map, c, from) !== Infinity) { best = d ? sgn : 0; break; } }
      if (best !== null) move = best;
    }
    if (overVoid && p.vy > 60 && p.airJumps > 0) { ai.jumpNow = true; ai.jumpHold = 45; }
    if (overVoid && p.util === 'jetpack' && p.utilT <= 0 && p.utilCd <= 0) ai.util = 2;
  }
  // second jump near the top of the first (but over the void it's saved for recovery)
  if (ai.airJumpAt > 0 && !p.onGround) {
    ai.airJumpAt -= STEP;
    if (ai.airJumpAt <= 0 && p.airJumps > 0 && (!overVoid || ledgeAbove(map, Math.floor(cx / TILE), feetRow, move))) { ai.jumpNow = true; ai.jumpHold = 35; }
  }

  // Auto-aim locks onto the nearest enemy even through walls: hold fire unless that enemy is in
  // line of sight (re-checked 60 times a second while it wants to shoot).
  if ((ai.seeT -= STEP) <= 0) {
    ai.seeT = ai.shoot ? STEP * 2 : 0.05;
    const t = p.target != null ? room.game.players.find(o => o.id === p.target) : null;
    ai.sees = !!t && canSee(map, p, t);
  }
  let b = 0;
  if (move < 0) b |= IN.LEFT;
  if (move > 0) b |= IN.RIGHT;
  if (ai.shoot && ai.sees) b |= IN.SHOOT;
  if (ai.jumpNow) { b |= IN.JUMP_PRESS | IN.JUMP_HELD; ai.jumpNow = false; }
  if (ai.jumpHold > 0) { b |= IN.JUMP_HELD; ai.jumpHold--; }
  if (p.util === 'jetpack' && p.utilT > 0) b |= IN.JUMP_HELD;
  if (ai.util === 2) { b |= IN.UTIL_DOWN; ai.util = 1; }
  else if (ai.util === 1) { b |= IN.UTIL_UP; ai.util = 0; }
  return b;
}

module.exports = { botInput, NAMES, DIFFS, DIFF_KEYS };
