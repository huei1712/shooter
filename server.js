'use strict';
const path = require('path');
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const PB = require('./shared/game.js');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

app.use(express.static(path.join(__dirname, 'public')));
app.use('/shared', express.static(path.join(__dirname, 'shared')));
app.get('/healthz', (req, res) => res.send('ok'));

const TICK_DT = 1 / 30;
const MAX_ROOM_PLAYERS = PB.PALETTE.length;

// ---- single shared room (one match in progress at a time) ----
const slots = {}; // socket.id -> { id, name, color, dark, util, wins, index }
const { game, update, startMatch, startRound, useUtility, tryManualReload } = PB.createGame();

function nextFreeIndex() {
  const used = new Set(Object.values(slots).map(s => s.index));
  for (let i = 0; i < MAX_ROOM_PLAYERS; i++) if (!used.has(i)) return i;
  return Object.keys(slots).length % MAX_ROOM_PLAYERS;
}

function byId(id) { return game.players.find(p => p.id === id); }

function sanitizeName(raw) {
  const s = String(raw || '').replace(/[^\w À-ỹ-]/gu, '').trim().slice(0, 16);
  return s || 'Player';
}

function slotList() {
  return Object.values(slots).map(s => ({
    id: s.id, name: s.name, color: s.color, dark: s.dark, util: s.util, wins: s.wins || 0, index: s.index,
  }));
}

function snapshot() {
  return {
    state: game.state,
    mapIdx: game.mapIdx,
    roundNum: game.roundNum,
    winner: game.winner,
    countdown: game.countdown,
    bannerT: game.bannerT,
    shake: game.shake,
    time: game.time,
    players: game.players.map(p => ({
      id: p.id, name: p.name, color: p.color, dark: p.dark,
      x: p.x, y: p.y, vx: p.vx, vy: p.vy, onGround: p.onGround,
      hp: p.hp, hpLag: p.hpLag, alive: p.alive,
      gun: p.gun, mag: p.mag, reload: p.reload, spin: p.spin,
      util: p.util, utilT: p.utilT, utilCd: p.utilCd,
      utilHeld: p.utilHeld, utilHoldT: p.utilHoldT, holdDone: p.holdDone,
      aim: p.aim, facing: p.facing, target: p.target,
      flash: p.flash, invuln: p.invuln, squash: p.squash, recoil: p.recoil,
      frozen: p.frozen, runPhase: p.runPhase, wins: p.wins,
    })),
    bullets: game.bullets.map(b => ({ id: b.id, x: b.x, y: b.y, vx: b.vx, vy: b.vy, gun: b.gun, dist: b.dist, seg: b.seg, age: b.age, mult: b.mult, pts: b.pts || null })),
    crates: game.crates.map(c => ({ id: c.id, x: c.x, y: c.y, gun: c.gun, t: c.t })),
    shields: game.shields.map(s => ({ x: s.x, y: s.y, r: s.r, flash: s.flash, t: s.t, color: s.color })),
    events: game.events,
    slots: slotList(),
  };
}

io.on('connection', socket => {
  socket.on('join', (data) => {
    if (slots[socket.id]) return;
    if (Object.keys(slots).length >= MAX_ROOM_PLAYERS) {
      socket.emit('joinError', 'Phòng đã đầy (tối đa ' + MAX_ROOM_PLAYERS + ' người chơi).');
      return;
    }
    const index = nextFreeIndex();
    const pal = PB.PALETTE[index % PB.PALETTE.length];
    slots[socket.id] = {
      id: socket.id, index, name: sanitizeName(data && data.name) || pal.name,
      color: pal.color, dark: pal.dark, util: 'shield', wins: 0, connected: true,
    };
    socket.emit('joined', { id: socket.id, mapIdx: game.mapIdx });
    io.emit('lobby', { slots: slotList(), mapIdx: game.mapIdx, state: game.state });
  });

  socket.on('rename', (name) => {
    const s = slots[socket.id];
    if (!s) return;
    s.name = sanitizeName(name);
    const p = byId(socket.id); if (p) p.name = s.name;
    io.emit('lobby', { slots: slotList(), mapIdx: game.mapIdx, state: game.state });
  });

  socket.on('selectUtil', () => {
    const s = slots[socket.id];
    if (!s) return;
    s.util = PB.UTIL_KEYS[(PB.UTIL_KEYS.indexOf(s.util) + 1) % PB.UTIL_KEYS.length];
    io.emit('lobby', { slots: slotList(), mapIdx: game.mapIdx, state: game.state });
  });

  socket.on('selectMap', (dir) => {
    if (game.state !== 'MENU') return;
    const n = PB.MAPS.length;
    game.mapIdx = ((game.mapIdx + (dir > 0 ? 1 : -1)) % n + n) % n;
    io.emit('lobby', { slots: slotList(), mapIdx: game.mapIdx, state: game.state });
  });

  socket.on('startMatch', () => {
    if (!slots[socket.id]) return;
    if (game.state !== 'MENU' && game.state !== 'ROUND_OVER') return;
    if (Object.keys(slots).length < 1) return;
    startMatch(slots);
  });

  socket.on('nextRound', () => {
    if (!slots[socket.id]) return;
    if (game.state !== 'ROUND_OVER') return;
    startRound(slots);
  });

  socket.on('toMenu', () => {
    if (!slots[socket.id]) return;
    game.state = 'MENU';
    game.players = []; game.bullets = []; game.crates = []; game.shields = [];
  });

  socket.on('input', (inp) => {
    const p = byId(socket.id);
    if (!p || !inp) return;
    p.input.left = !!inp.left;
    p.input.right = !!inp.right;
    p.input.down = !!inp.down;
    p.input.jumpHeld = !!inp.jumpHeld;
  });

  socket.on('jump', () => {
    const p = byId(socket.id);
    if (!p || !p.alive || p.frozen > 0) return;
    p.jumpBuf = PB.JUMP_BUFFER;
  });

  socket.on('utilDown', () => {
    const p = byId(socket.id);
    if (!p || !p.alive || p.frozen > 0) return;
    p.utilHeld = true; p.utilHoldT = 0; p.holdDone = false;
  });

  socket.on('utilUp', () => {
    const p = byId(socket.id);
    if (!p || !p.utilHeld) return;
    if (p.utilHoldT < PB.TAP_MAX && game.countdown <= 0) useUtility(p);
    p.utilHeld = false; p.utilHoldT = 0;
  });

  socket.on('disconnect', () => {
    delete slots[socket.id];
    const idx = game.players.findIndex(p => p.id === socket.id);
    if (idx >= 0) game.players.splice(idx, 1);
    io.emit('lobby', { slots: slotList(), mapIdx: game.mapIdx, state: game.state });
  });
});

let last = Date.now();
setInterval(() => {
  const now = Date.now();
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  update(dt || TICK_DT, slots);
  io.emit('state', snapshot());
}, Math.round(TICK_DT * 1000));

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log('Pixel Brawl multiplayer server listening on :' + PORT));
