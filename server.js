'use strict';
const path = require('path');
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const PB = require('./shared/game.js');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' }, perMessageDeflate: false });

app.use(express.static(path.join(__dirname, 'public')));
app.use('/shared', express.static(path.join(__dirname, 'shared')));
app.get('/healthz', (req, res) => res.send('ok'));

const STEP = PB.STEP;            // 120 Hz, same as the original game loop
const SNAP_EVERY = 4;            // broadcast every 4 steps = 30 Hz
const MAX_QUEUE = 16;            // hard cap on buffered input steps per player (~133 ms)
const EDGE_BITS = PB.IN.JUMP_PRESS | PB.IN.UTIL_DOWN | PB.IN.UTIL_UP;
const HELD_BITS = PB.IN.LEFT | PB.IN.RIGHT | PB.IN.SHOOT | PB.IN.JUMP_HELD;
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const rooms = new Map();

function genCode() {
  let code;
  do code = Array.from({ length: 4 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');
  while (rooms.has(code));
  return code;
}

function createRoom() {
  const room = { code: genCode(), slots: {}, nextPid: 1, ...PB.createGame() };
  rooms.set(room.code, room);
  return room;
}

function sanitizeName(raw) {
  return String(raw || '').replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 14) || 'Player';
}

function freeColor(room, want, skipSid) {
  const taken = new Set(Object.values(room.slots).filter(s => s.sid !== skipSid).map(s => s.colorIdx));
  const n = PB.COLORS.length;
  if (Number.isInteger(want) && want >= 0 && want < n && !taken.has(want)) return want;
  for (let i = 0; i < n; i++) if (!taken.has(i)) return i;
  return 0;
}

function lobbyPayload(room) {
  return {
    code: room.code, state: room.game.state, mapIdx: room.game.mapIdx,
    slots: Object.values(room.slots).sort((a, b) => a.pid - b.pid)
      .map(s => ({ pid: s.pid, name: s.name, colorIdx: s.colorIdx, acc: s.acc, util: s.util, wins: s.wins || 0 })),
  };
}
const emitLobby = room => io.to(room.code).emit('lobby', lobbyPayload(room));

function joinRoom(socket, room, data) {
  data = data || {};
  const acc = PB.ACCESSORIES.includes(data.acc) ? data.acc : 'none';
  const util = PB.UTIL_KEYS.includes(data.util) ? data.util : 'shield';
  const slot = {
    sid: socket.id, pid: room.nextPid++, name: sanitizeName(data.name),
    colorIdx: freeColor(room, data.colorIdx), acc, util, wins: 0,
    queue: [], lastRecvSeq: 0, lastBits: 0, starve: 0, highT: 0,
  };
  room.slots[socket.id] = slot;
  socket.join(room.code);
  socket.data.room = room.code;
  socket.emit('joined', { pid: slot.pid, code: room.code });
  emitLobby(room);
}

function ctx(socket) {
  const room = socket.data.room && rooms.get(socket.data.room);
  if (!room) return null;
  const slot = room.slots[socket.id];
  return slot ? { room, slot } : null;
}

io.on('connection', socket => {
  socket.on('pg', cb => { if (typeof cb === 'function') cb(); });

  socket.on('createRoom', data => {
    if (socket.data.room) return;
    joinRoom(socket, createRoom(), data);
  });

  socket.on('joinRoom', data => {
    if (socket.data.room) return;
    const code = String((data && data.code) || '').toUpperCase().trim();
    const room = rooms.get(code);
    if (!room) return socket.emit('joinError', 'Không tìm thấy phòng "' + code + '".');
    if (Object.keys(room.slots).length >= PB.MAX_ROOM_PLAYERS)
      return socket.emit('joinError', 'Phòng đã đầy (tối đa ' + PB.MAX_ROOM_PLAYERS + ' người).');
    joinRoom(socket, room, data);
  });

  // ---- lobby customisation (only between matches) ----
  socket.on('setColor', dir => {
    const c = ctx(socket); if (!c || c.room.game.state !== 'MENU') return;
    const n = PB.COLORS.length, step = dir < 0 ? -1 : 1;
    const taken = new Set(Object.values(c.room.slots).filter(s => s !== c.slot).map(s => s.colorIdx));
    let i = c.slot.colorIdx;
    for (let k = 0; k < n; k++) { i = (i + step + n) % n; if (!taken.has(i)) break; }
    c.slot.colorIdx = i;
    emitLobby(c.room);
  });
  socket.on('setAcc', dir => {
    const c = ctx(socket); if (!c || c.room.game.state !== 'MENU') return;
    const n = PB.ACCESSORIES.length;
    c.slot.acc = PB.ACCESSORIES[(PB.ACCESSORIES.indexOf(c.slot.acc) + (dir < 0 ? -1 : 1) + n) % n];
    emitLobby(c.room);
  });
  socket.on('setUtil', dir => {
    const c = ctx(socket); if (!c || c.room.game.state !== 'MENU') return;
    const n = PB.UTIL_KEYS.length;
    c.slot.util = PB.UTIL_KEYS[(PB.UTIL_KEYS.indexOf(c.slot.util) + (dir < 0 ? -1 : 1) + n) % n];
    emitLobby(c.room);
  });
  socket.on('selectMap', dir => {
    const c = ctx(socket); if (!c || c.room.game.state !== 'MENU') return;
    const n = PB.MAPS.length;
    c.room.game.mapIdx = (c.room.game.mapIdx + (dir < 0 ? -1 : 1) + n) % n;
    emitLobby(c.room);
  });
  socket.on('setMap', idx => {
    const c = ctx(socket); if (!c || c.room.game.state !== 'MENU') return;
    if (Number.isInteger(idx) && idx >= 0 && idx < PB.MAPS.length) { c.room.game.mapIdx = idx; emitLobby(c.room); }
  });

  // ---- match flow ----
  socket.on('startMatch', () => {
    const c = ctx(socket); if (!c || c.room.game.state !== 'MENU') return;
    for (const s of Object.values(c.room.slots)) s.queue.length = 0;
    c.room.startMatch(c.room.slots);
    emitLobby(c.room);
  });
  socket.on('nextRound', () => {
    const c = ctx(socket); if (!c || c.room.game.state !== 'ROUND_OVER') return;
    for (const s of Object.values(c.room.slots)) s.queue.length = 0;
    c.room.startRound(c.room.slots);
    emitLobby(c.room);
  });
  socket.on('toMenu', () => {
    const c = ctx(socket); if (!c) return;
    const g = c.room.game;
    g.state = 'MENU'; g.players = []; g.bullets = []; g.crates = []; g.shields = [];
    emitLobby(c.room);
  });

  // ---- input stream: [firstSeq, bits, bits, ...] one byte per 120 Hz client step ----
  socket.on('in', arr => {
    const c = ctx(socket);
    if (!c || !Array.isArray(arr) || arr.length < 2 || arr.length > 64) return;
    const first = arr[0];
    if (!Number.isInteger(first)) return;
    const s = c.slot;
    for (let i = 1; i < arr.length; i++) {
      const seq = first + i - 1;
      if (seq <= s.lastRecvSeq) continue;
      s.queue.push({ s: seq, b: arr[i] & 127 });
      s.lastRecvSeq = seq;
    }
    if (s.queue.length > 120) s.queue.splice(0, s.queue.length - 120);
  });

  socket.on('disconnect', () => {
    const c = ctx(socket); if (!c) return;
    const { room, slot } = c;
    delete room.slots[socket.id];
    const idx = room.game.players.findIndex(p => p.id === slot.pid);
    if (idx >= 0) room.game.players.splice(idx, 1);
    if (Object.keys(room.slots).length === 0) { rooms.delete(room.code); return; }
    emitLobby(room);
  });
});

// Feed each player one input per simulation step. Small jitter is absorbed by the queue;
// if it stays long (clock drift / lag spike) we apply the oldest input's edges without
// simulating it, so latency can't build up.
function feedInputs(room) {
  const g = room.game;
  for (const s of Object.values(room.slots)) {
    const p = g.players.find(pl => pl.id === s.pid);
    if (!p) { s.queue.length = 0; continue; }
    const skip = () => { const a = s.queue.shift(); room.applyInput(p, a.b); p.seq = a.s; s.lastBits = a.b; };
    if (s.queue.length > 4) { if (++s.highT > 60) { skip(); s.highT = 0; } } else s.highT = 0;
    while (s.queue.length > MAX_QUEUE) skip();
    if (s.queue.length) {
      const inp = s.queue.shift();
      room.applyInput(p, inp.b);
      p.seq = inp.s; s.lastBits = inp.b; s.starve = 0;
    } else {
      // Nothing arrived in time: keep holding the same keys briefly, then release.
      room.applyInput(p, ++s.starve > 30 ? 0 : (s.lastBits & HELD_BITS));
    }
  }
}

function broadcast(room) {
  const g = room.game;
  io.to(room.code).emit('s', {
    k: g.tick, s: g.state, m: g.mapIdx, rn: g.roundNum, w: g.winner,
    cd: Math.round(g.countdown * 1000) / 1000, bn: Math.round(g.bannerT * 1000) / 1000, sh: Math.round(g.shake * 10) / 10,
    p: g.players.map(PB.encPlayer), b: g.bullets.map(PB.encBullet),
    c: g.crates.map(PB.encCrate), h: g.shields.map(PB.encShield), e: g.events,
  });
  g.events = [];
}

let acc = 0, last = performance.now();
setInterval(() => {
  const now = performance.now();
  acc += Math.min(0.25, (now - last) / 1000);
  last = now;
  let n = 0;
  while (acc >= STEP && n < 30) {
    acc -= STEP; n++;
    for (const room of rooms.values()) {
      feedInputs(room);
      room.update(STEP, room.slots);
      if (room.game.tick % SNAP_EVERY === 0) broadcast(room);
    }
  }
  if (n === 30) acc = 0;
}, 4);

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log('Pixel Brawl server listening on :' + PORT));
