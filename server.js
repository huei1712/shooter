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
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I confusion

// ---- multi-room lobby: one authoritative game simulation per room code ----
const rooms = new Map(); // code -> { code, game, update, startMatch, startRound, useUtility, slots }

function genCode() {
  let code;
  do {
    code = Array.from({ length: 4 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');
  } while (rooms.has(code));
  return code;
}

function createRoom() {
  const code = genCode();
  const api = PB.createGame();
  const room = { code, slots: {}, ...api };
  rooms.set(code, room);
  return room;
}

function nextFreeIndex(room) {
  const used = new Set(Object.values(room.slots).map(s => s.index));
  for (let i = 0; i < MAX_ROOM_PLAYERS; i++) if (!used.has(i)) return i;
  return Object.keys(room.slots).length % MAX_ROOM_PLAYERS;
}

function byId(room, id) { return room.game.players.find(p => p.id === id); }

function sanitizeName(raw) {
  const s = String(raw || '').replace(/[^\w À-ỹ-]/gu, '').trim().slice(0, 16);
  return s || 'Player';
}

function slotList(room) {
  return Object.values(room.slots).map(s => ({
    id: s.id, name: s.name, color: s.color, dark: s.dark, util: s.util, wins: s.wins || 0, index: s.index,
  }));
}

function lobbyPayload(room) {
  return { slots: slotList(room), mapIdx: room.game.mapIdx, state: room.game.state, roomCode: room.code };
}

function snapshot(room) {
  const game = room.game;
  return {
    roomCode: room.code,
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
    slots: slotList(room),
  };
}

function joinRoomSocket(socket, room, name) {
  socket.join(room.code);
  socket.data.room = room.code;
  const index = nextFreeIndex(room);
  const pal = PB.PALETTE[index % PB.PALETTE.length];
  room.slots[socket.id] = {
    id: socket.id, index, name: sanitizeName(name) || pal.name,
    color: pal.color, dark: pal.dark, util: 'shield', wins: 0,
  };
  socket.emit('joined', { id: socket.id, roomCode: room.code, mapIdx: room.game.mapIdx });
  io.to(room.code).emit('lobby', lobbyPayload(room));
}

function getRoom(socket) {
  const code = socket.data.room;
  return code ? rooms.get(code) : null;
}

io.on('connection', socket => {
  socket.on('createRoom', (data) => {
    if (socket.data.room) return;
    const room = createRoom();
    joinRoomSocket(socket, room, data && data.name);
  });

  socket.on('joinRoom', (data) => {
    if (socket.data.room) return;
    const code = String((data && data.code) || '').toUpperCase().trim();
    const room = rooms.get(code);
    if (!room) { socket.emit('joinError', 'Không tìm thấy phòng "' + code + '".'); return; }
    if (Object.keys(room.slots).length >= MAX_ROOM_PLAYERS) {
      socket.emit('joinError', 'Phòng đã đầy (tối đa ' + MAX_ROOM_PLAYERS + ' người chơi).');
      return;
    }
    joinRoomSocket(socket, room, data && data.name);
  });

  socket.on('rename', (name) => {
    const room = getRoom(socket); if (!room) return;
    const s = room.slots[socket.id]; if (!s) return;
    s.name = sanitizeName(name);
    const p = byId(room, socket.id); if (p) p.name = s.name;
    io.to(room.code).emit('lobby', lobbyPayload(room));
  });

  socket.on('selectUtil', () => {
    const room = getRoom(socket); if (!room) return;
    const s = room.slots[socket.id]; if (!s) return;
    s.util = PB.UTIL_KEYS[(PB.UTIL_KEYS.indexOf(s.util) + 1) % PB.UTIL_KEYS.length];
    io.to(room.code).emit('lobby', lobbyPayload(room));
  });

  socket.on('selectMap', (dir) => {
    const room = getRoom(socket); if (!room) return;
    if (room.game.state !== 'MENU') return;
    const n = PB.MAPS.length;
    room.game.mapIdx = ((room.game.mapIdx + (dir > 0 ? 1 : -1)) % n + n) % n;
    io.to(room.code).emit('lobby', lobbyPayload(room));
  });

  socket.on('startMatch', () => {
    const room = getRoom(socket); if (!room) return;
    if (!room.slots[socket.id]) return;
    if (room.game.state !== 'MENU' && room.game.state !== 'ROUND_OVER') return;
    if (Object.keys(room.slots).length < 1) return;
    room.startMatch(room.slots);
  });

  socket.on('nextRound', () => {
    const room = getRoom(socket); if (!room) return;
    if (!room.slots[socket.id]) return;
    if (room.game.state !== 'ROUND_OVER') return;
    room.startRound(room.slots);
  });

  socket.on('toMenu', () => {
    const room = getRoom(socket); if (!room) return;
    if (!room.slots[socket.id]) return;
    room.game.state = 'MENU';
    room.game.players = []; room.game.bullets = []; room.game.crates = []; room.game.shields = [];
  });

  socket.on('input', (inp) => {
    const room = getRoom(socket); if (!room) return;
    const p = byId(room, socket.id);
    if (!p || !inp) return;
    p.input.left = !!inp.left;
    p.input.right = !!inp.right;
    p.input.down = !!inp.down;
    p.input.jumpHeld = !!inp.jumpHeld;
  });

  socket.on('jump', () => {
    const room = getRoom(socket); if (!room) return;
    const p = byId(room, socket.id);
    if (!p || !p.alive || p.frozen > 0) return;
    p.jumpBuf = PB.JUMP_BUFFER;
  });

  socket.on('utilDown', () => {
    const room = getRoom(socket); if (!room) return;
    const p = byId(room, socket.id);
    if (!p || !p.alive || p.frozen > 0) return;
    p.utilHeld = true; p.utilHoldT = 0; p.holdDone = false;
  });

  socket.on('utilUp', () => {
    const room = getRoom(socket); if (!room) return;
    const p = byId(room, socket.id);
    if (!p || !p.utilHeld) return;
    if (p.utilHoldT < PB.TAP_MAX && room.game.countdown <= 0) room.useUtility(p);
    p.utilHeld = false; p.utilHoldT = 0;
  });

  socket.on('disconnect', () => {
    const room = getRoom(socket); if (!room) return;
    delete room.slots[socket.id];
    const idx = room.game.players.findIndex(p => p.id === socket.id);
    if (idx >= 0) room.game.players.splice(idx, 1);
    if (Object.keys(room.slots).length === 0) { rooms.delete(room.code); return; }
    io.to(room.code).emit('lobby', lobbyPayload(room));
  });
});

let last = Date.now();
setInterval(() => {
  const now = Date.now();
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  for (const room of rooms.values()) {
    if (Object.keys(room.slots).length === 0) continue;
    room.update(dt || TICK_DT, room.slots);
    io.to(room.code).emit('state', snapshot(room));
  }
}, Math.round(TICK_DT * 1000));

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log('Pixel Brawl multiplayer server listening on :' + PORT));
