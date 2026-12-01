'use strict';
const path = require('path');
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const PB = require('./shared/game.js');
const BOTS = require('./bots.js');

const app = express();
const server = http.createServer(app);
// Short heartbeat so a dead connection is noticed in ~10 s instead of ~45 s.
const io = new Server(server, { cors: { origin: '*' }, perMessageDeflate: false, pingInterval: 5000, pingTimeout: 5000 });

app.use(express.static(path.join(__dirname, 'public')));
app.use('/shared', express.static(path.join(__dirname, 'shared')));
app.get('/healthz', (req, res) => res.send('ok'));

const STEP = PB.STEP;          // 120 Hz, same as the original game loop
const SNAP_EVERY = 4;          // broadcast every 4 steps = 30 Hz
const MIN_PLAYERS = 2;
const SCOREBOARD_MIN_MS = 3000;  // the round result always stays up at least this long
const AUTO_NEXT_MS = 6000;       // ...and the next round starts by itself after this
const MATCH_OVER_MIN_MS = 3000, MATCH_OVER_AUTO_MS = 15000; // champion screen, then back to the lobby
const READY_MS = 2000, VOTE_MS = 15000, SPIN_MS = 2600; // everyone ready -> 2 s -> map vote (15 s max) -> roulette
const EMOTES = 8, EMOTE_GAP_MS = 900;
const GRACE_MS = 15000;        // keep a dropped player's slot (and character) this long
const STARVE_STEPS = 15;       // no input for 125 ms -> step the player with keys released
const MAX_BACKLOG = 30;        // never let more than 250 ms of input pile up
// Per-player jitter buffer (in steps): inputs that arrive in clumps are played out evenly,
// so other people see that player move smoothly. Grows after an underrun, shrinks when calm.
const BUF_MIN = 2, BUF_MAX = 14, BUF_START = 4;
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const rooms = new Map();

function genCode() {
  let code;
  do code = Array.from({ length: 4 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');
  while (rooms.has(code));
  return code;
}

function createRoom(isPublic) {
  const room = { code: genCode(), slots: {}, host: null, nextPid: 1, public: !!isPublic, ...PB.createGame() };
  room.take = (p, draining) => takeInputs(room, p, draining);
  rooms.set(room.code, room);
  return room;
}

const sanitizeName = raw => String(raw || '').replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 14) || 'Player';
const slotsOf = room => Object.values(room.slots).sort((a, b) => a.pid - b.pid);
const onlineSlots = room => slotsOf(room).filter(s => !s.offlineAt);
const humanSlots = room => slotsOf(room).filter(s => !s.bot);

function freeColor(room, want) {
  const taken = new Set(slotsOf(room).map(s => s.colorIdx));
  const n = PB.COLORS.length;
  if (Number.isInteger(want) && want >= 0 && want < n && !taken.has(want)) return want;
  for (let i = 0; i < n; i++) if (!taken.has(i)) return i;
  return 0;
}

function ensureHost(room) { // the host is always a human; bots never run the room
  const h = room.slots[room.host];
  if (h && !h.bot && !h.offlineAt) return;
  const humans = humanSlots(room), on = humans.filter(s => !s.offlineAt);
  room.host = on.length ? on[0].pid : h && !h.bot ? h.pid : humans.length ? humans[0].pid : null;
}

function lobbyPayload(room) {
  const g = room.game;
  return {
    code: room.code, state: g.state, mapIdx: g.mapIdx, host: room.host, public: !!room.public, matchId: g.matchId || 0,
    mode: g.mode, target: g.target, timeLimit: g.timeLimit, teamWins: g.teamWins, mapEvents: g.mapEvents,
    matchWinner: g.matchWinner, matchWinnerTeam: g.matchWinnerTeam,
    startIn: room.startAt ? Math.max(0, room.startAt - Date.now()) : 0,
    vote: room.vote ? {
      endIn: Math.max(0, room.vote.endAt - Date.now()), votes: Object.entries(room.vote.votes).map(([pid, m]) => [+pid, m]),
      result: room.vote.result, spinIn: room.vote.result == null ? 0 : Math.max(0, room.vote.spinEnd - Date.now()),
    } : null,
    slots: slotsOf(room).map(s => {
      const st = g.stats[s.pid];
      return {
        pid: s.pid, name: s.name, colorIdx: s.colorIdx, acc: s.acc, util: s.util, wins: s.wins || 0, team: s.team || 1, ready: s.bot || !!s.ready, lvl: s.lvl || 1, kfx: s.kfx || 'none',
        kills: st ? st.kills : 0, off: !!s.offlineAt, bot: !!s.bot, diff: s.diff,
        st: st ? { shots: st.shots, hits: st.hits, dmg: Math.round(st.dmg), kills: st.kills, deaths: st.deaths, fav: PB.favGun(st),
          pts: Math.floor(st.pts), caps: st.caps, infects: st.infects } : null,
      };
    }),
  };
}

const cleanLvl = v => (Number.isInteger(v) && v >= 1 && v <= 99 ? v : 1);

// Put a newcomer on the smaller team.
function pickTeam(room, except) {
  const n = { 1: 0, 2: 0 };
  for (const s of slotsOf(room)) if (s !== except) n[s.team || 1]++;
  return n[1] <= n[2] ? 1 : 2;
}

// Public rooms for the room browser / quick play.
function publicRooms() {
  const out = [];
  for (const r of rooms.values()) {
    if (!r.public || !humanSlots(r).length) continue;
    const host = r.slots[r.host];
    out.push({ code: r.code, host: host ? host.name : '?', players: slotsOf(r).length, humans: humanSlots(r).length,
      max: PB.MAX_ROOM_PLAYERS, state: r.game.state, mode: r.game.mode, map: PB.MAPS[r.game.mapIdx].name });
  }
  return out.sort((a, b) => (a.state === 'MENU' ? 0 : 1) - (b.state === 'MENU' ? 0 : 1) || b.humans - a.humans);
}
const emitLobby = room => { lobbyCheck(room); io.to(room.code).emit('lobby', lobbyPayload(room)); };

function goMenu(room) {
  const g = room.game;
  g.state = 'MENU'; g.players = []; g.bullets = []; g.crates = []; g.shields = []; g.pickups = []; g.events = [];
  room.vote = null; room.startAt = 0;
  for (const s of slotsOf(room)) s.ready = false; // ready up again for the next match
}

// ---- ready-up + map vote ----
// Lobby: when every online human is ready (bots always are) and there are enough players,
// a short countdown starts; anyone un-readying, joining or leaving cancels it.
function lobbyCheck(room) {
  const g = room.game;
  if (g.state !== 'MENU') { room.startAt = 0; return; }
  const on = onlineSlots(room), humans = on.filter(s => !s.bot);
  const all = on.length >= MIN_PLAYERS && humans.length > 0 && humans.every(s => s.ready);
  if (!all) room.startAt = 0;
  else if (!room.startAt) room.startAt = Date.now() + READY_MS;
}
function beginVote(room) {
  const g = room.game, on = onlineSlots(room);
  if (PB.MODES[g.mode].teams) {
    const t1 = on.filter(s => (s.team || 1) === 1).length;
    if (t1 === 0 || t1 === on.length) on.forEach((s, i) => { s.team = i % 2 ? 2 : 1; }); // one side empty: split evenly
  }
  g.state = 'VOTE'; room.startAt = 0;
  room.vote = { endAt: Date.now() + VOTE_MS, votes: {}, result: null, spinEnd: 0 };
  emitLobby(room);
}
// More votes = more likely; a map nobody voted for can't come up (unless nobody voted at all).
function resolveVote(room) {
  const v = room.vote, tally = {};
  for (const idx of Object.values(v.votes)) tally[idx] = (tally[idx] || 0) + 1;
  const keys = Object.keys(tally).map(Number);
  let pick;
  if (!keys.length) pick = Math.floor(Math.random() * PB.MAPS.length);
  else {
    let r = Math.random() * keys.reduce((a, k) => a + tally[k], 0);
    pick = keys[keys.length - 1];
    for (const k of keys) { r -= tally[k]; if (r < 0) { pick = k; break; } }
  }
  v.result = pick; v.spinEnd = Date.now() + SPIN_MS;
  emitLobby(room);
}
function launchMatch(room) {
  const on = onlineSlots(room);
  room.game.mapIdx = room.vote.result; room.vote = null;
  if (on.length < MIN_PLAYERS) { goMenu(room); emitLobby(room); return; }
  for (const s of on) { s.queue.length = 0; s.starve = 0; s.ai = null; }
  room.startMatch(on);
  emitLobby(room);
}
setInterval(() => {
  const now = Date.now();
  for (const room of rooms.values()) {
    const g = room.game;
    if (g.state === 'MENU' && room.startAt && now >= room.startAt) beginVote(room);
    else if (g.state === 'VOTE' && room.vote) {
      const v = room.vote;
      if (onlineSlots(room).length < MIN_PLAYERS) { goMenu(room); emitLobby(room); continue; }
      if (v.result == null) {
        const humans = onlineSlots(room).filter(s => !s.bot);
        if (now >= v.endAt || humans.every(s => v.votes[s.pid] != null)) resolveVote(room);
      } else if (now >= v.spinEnd) launchMatch(room);
    }
  }
}, 100);

function newSlot(room, socket, data) {
  const slot = {
    pid: room.nextPid++, sid: socket.id, token: typeof data.token === 'string' ? data.token.slice(0, 40) : '',
    name: sanitizeName(data.name), colorIdx: freeColor(room, data.colorIdx),
    acc: PB.ACCESSORIES.includes(data.acc) ? data.acc : 'none',
    lvl: cleanLvl(data.lvl), kfx: PB.KILL_FX[data.kfx] ? data.kfx : 'none',
    util: PB.UTIL_KEYS.includes(data.util) ? data.util : 'shield',
    wins: 0, queue: [], lastRecvSeq: 0, starve: 0, offlineAt: 0, buffering: true, target: BUF_START, calm: 0, lastEmote: 0,
  };
  slot.team = pickTeam(room, slot);
  room.slots[slot.pid] = slot;
  return slot;
}

function attach(socket, room, slot) {
  socket.join(room.code);
  socket.data.room = room.code;
  socket.data.pid = slot.pid;
  ensureHost(room);
  socket.emit('joined', { pid: slot.pid, code: room.code });
  room.addLatePlayer(slot); // timed modes: join the running match right away
  emitLobby(room);
}

function ctx(socket) {
  const room = socket.data.room && rooms.get(socket.data.room);
  if (!room) return null;
  const slot = room.slots[socket.data.pid];
  return slot && slot.sid === socket.id ? { room, slot, isHost: room.host === slot.pid } : null;
}

io.on('connection', socket => {
  socket.on('pg', cb => { if (typeof cb === 'function') cb(); });

  socket.on('createRoom', data => {
    if (socket.data.room) return;
    const room = createRoom(data && data.public);
    const slot = newSlot(room, socket, data || {});
    room.host = slot.pid;
    attach(socket, room, slot);
  });

  socket.on('listRooms', cb => { if (typeof cb === 'function') cb(publicRooms()); });

  // Quick play: the fullest public lobby with room, else any public match with room, else a new public room.
  socket.on('quickPlay', data => {
    if (socket.data.room) return;
    const pick = publicRooms().find(r => r.players < r.max || (r.state === 'MENU' && slotsOf(rooms.get(r.code)).some(s => s.bot)));
    const room = pick ? rooms.get(pick.code) : null;
    if (!room) { const r = createRoom(true); const slot = newSlot(r, socket, data || {}); r.host = slot.pid; return attach(socket, r, slot); }
    if (slotsOf(room).length >= PB.MAX_ROOM_PLAYERS) {
      const bot = slotsOf(room).reverse().find(x => x.bot);
      if (bot) delete room.slots[bot.pid];
    }
    attach(socket, room, newSlot(room, socket, data || {}));
  });

  socket.on('joinRoom', data => {
    if (socket.data.room) return;
    data = data || {};
    const code = String(data.code || '').toUpperCase().trim();
    const room = rooms.get(code);
    if (!room) return socket.emit('joinError', 'Không tìm thấy phòng "' + code + '".');
    // Rejoining after a drop / reload: take back your old slot and character.
    const token = typeof data.token === 'string' ? data.token : '';
    // Same tab coming back (reload / reconnect): take its slot back even if the server hasn't
    // noticed the old connection died yet - otherwise you'd get a second, spectating player.
    const old = token && slotsOf(room).find(s => s.token === token);
    if (old) {
      const prev = old.sid && old.sid !== socket.id && io.sockets.sockets.get(old.sid);
      if (prev) {
        prev.data.room = null; prev.data.pid = null;
        prev.emit('kicked', 'Bạn đã vào phòng này ở một tab/kết nối khác.');
        prev.leave(room.code);
        prev.disconnect(true);
      }
      old.sid = socket.id; old.offlineAt = 0; old.queue = []; old.starve = 0; old.lastRecvSeq = 0; old.buffering = true;
      const p = room.game.players.find(pl => pl.id === old.pid);
      if (p) p.seq = 0; // a reloaded page restarts its input sequence
      return attach(socket, room, old);
    }
    if (slotsOf(room).length >= PB.MAX_ROOM_PLAYERS) {
      const bot = room.game.state === 'MENU' && slotsOf(room).reverse().find(s => s.bot);
      if (!bot) return socket.emit('joinError', 'Phòng đã đầy (tối đa ' + PB.MAX_ROOM_PLAYERS + ' người).');
      delete room.slots[bot.pid];
    }
    attach(socket, room, newSlot(room, socket, data));
  });

  // ---- lobby: everyone customises themselves, only the host picks the map / starts ----
  socket.on('setColor', dir => {
    const c = ctx(socket); if (!c || c.room.game.state !== 'MENU') return;
    const n = PB.COLORS.length, step = dir < 0 ? -1 : 1;
    const taken = new Set(slotsOf(c.room).filter(s => s !== c.slot).map(s => s.colorIdx));
    let i = c.slot.colorIdx;
    for (let k = 0; k < n; k++) { i = (i + step + n) % n; if (!taken.has(i)) break; }
    c.slot.colorIdx = i;
    emitLobby(c.room);
  });
  socket.on('pickColor', idx => {
    const c = ctx(socket); if (!c || c.room.game.state !== 'MENU') return;
    if (!Number.isInteger(idx) || idx < 0 || idx >= PB.COLORS.length) return;
    if (slotsOf(c.room).some(s => s !== c.slot && s.colorIdx === idx)) return socket.emit('notice', 'Màu này đã có người chọn.');
    c.slot.colorIdx = idx;
    emitLobby(c.room);
  });
  socket.on('pickUtil', key => {
    const c = ctx(socket); if (!c || c.room.game.state !== 'MENU' || !PB.UTIL_KEYS.includes(key)) return;
    c.slot.util = key;
    emitLobby(c.room);
  });
  socket.on('pickAcc', name => {
    const c = ctx(socket); if (!c || c.room.game.state !== 'MENU' || !PB.ACCESSORIES.includes(name)) return;
    c.slot.acc = name;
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
  socket.on('setMode', key => {
    const c = ctx(socket); if (!c || !c.isHost || c.room.game.state !== 'MENU' || !PB.MODES[key]) return;
    c.room.game.mode = key;
    c.room.startAt = 0; // settings changed: the ready countdown starts over
    emitLobby(c.room);
  });
  socket.on('setTarget', dir => { // round wins (ffa/team) or minutes (dm)
    const c = ctx(socket); if (!c || !c.isHost || c.room.game.state !== 'MENU') return;
    const g = c.room.game, byTime = g.mode === 'dm' || g.mode === 'koth';
    const list = byTime ? PB.TIME_LIMITS : PB.TARGETS, cur = byTime ? g.timeLimit : g.target;
    const i = Math.max(0, Math.min(list.length - 1, list.indexOf(cur) + (dir < 0 ? -1 : 1)));
    if (byTime) g.timeLimit = list[i]; else g.target = list[i];
    c.room.startAt = 0; // settings changed: the ready countdown starts over
    emitLobby(c.room);
  });
  socket.on('setProfile', d => { // level + chosen K.O. effect (progression is kept on the player's device)
    const c = ctx(socket); if (!c || !d) return;
    c.slot.lvl = cleanLvl(d.lvl);
    if (PB.KILL_FX[d.kfx]) c.slot.kfx = d.kfx;
    emitLobby(c.room);
  });
  socket.on('setEvents', on => {
    const c = ctx(socket); if (!c || !c.isHost || c.room.game.state !== 'MENU') return;
    c.room.game.mapEvents = !!on;
    c.room.startAt = 0; // settings changed: the ready countdown starts over
    emitLobby(c.room);
  });
  socket.on('setPublic', on => {
    const c = ctx(socket); if (!c || !c.isHost) return;
    c.room.public = !!on;
    emitLobby(c.room);
  });
  socket.on('setTeam', data => { // yourself, or (host) anyone in the lobby
    const c = ctx(socket); if (!c || c.room.game.state !== 'MENU' || !data) return;
    const t = data.team === 2 ? 2 : 1, target = data.pid != null && c.isHost ? c.room.slots[data.pid] : c.slot;
    if (!target) return;
    target.team = t;
    emitLobby(c.room);
  });
  socket.on('emote', i => {
    const c = ctx(socket); if (!c || !Number.isInteger(i) || i < 0 || i >= EMOTES) return;
    const now = Date.now();
    if (now - (c.slot.lastEmote || 0) < EMOTE_GAP_MS) return;
    c.slot.lastEmote = now;
    io.to(c.room.code).emit('emote', { pid: c.slot.pid, i });
  });

  socket.on('addBot', () => {
    const c = ctx(socket); if (!c || !c.isHost || c.room.game.state !== 'MENU') return;
    const room = c.room;
    if (slotsOf(room).length >= PB.MAX_ROOM_PLAYERS) return socket.emit('notice', 'Phòng đã đủ ' + PB.MAX_ROOM_PLAYERS + ' người.');
    const used = new Set(slotsOf(room).map(s => s.name));
    const name = 'Bot ' + (BOTS.NAMES.find(n => !used.has('Bot ' + n)) || room.nextPid);
    const slot = {
      pid: room.nextPid++, sid: null, token: '', bot: true, diff: 'normal', name, team: pickTeam(room), lvl: 1 + Math.floor(Math.random() * 15),
      colorIdx: freeColor(room, -1), acc: PB.ACCESSORIES[Math.floor(Math.random() * PB.ACCESSORIES.length)],
      util: PB.UTIL_KEYS[Math.floor(Math.random() * PB.UTIL_KEYS.length)],
      wins: 0, queue: [], lastRecvSeq: 0, starve: 0, offlineAt: 0,
    };
    room.slots[slot.pid] = slot;
    emitLobby(room);
  });
  socket.on('removeBot', pid => {
    const c = ctx(socket); if (!c || !c.isHost || c.room.game.state !== 'MENU') return;
    const s = c.room.slots[pid];
    if (s && s.bot) { delete c.room.slots[pid]; emitLobby(c.room); }
  });
  socket.on('botDiff', pid => {
    const c = ctx(socket); if (!c || !c.isHost || c.room.game.state !== 'MENU') return;
    const s = c.room.slots[pid];
    if (!s || !s.bot) return;
    const k = BOTS.DIFF_KEYS;
    s.diff = k[(k.indexOf(s.diff) + 1) % k.length];
    emitLobby(c.room);
  });
  // ---- match flow ----
  // Everyone readies up; the match starts by itself once all are ready.
  socket.on('setReady', on => {
    const c = ctx(socket); if (!c || c.room.game.state !== 'MENU') return;
    c.slot.ready = typeof on === 'boolean' ? on : !c.slot.ready;
    if (c.slot.ready && onlineSlots(c.room).length < MIN_PLAYERS) socket.emit('notice', 'Cần ít nhất ' + MIN_PLAYERS + ' người (thêm bot hoặc mời bạn).');
    emitLobby(c.room);
  });
  socket.on('vote', idx => {
    const c = ctx(socket); const v = c && c.room.vote;
    if (!v || c.room.game.state !== 'VOTE' || v.result != null || !Number.isInteger(idx) || idx < 0 || idx >= PB.MAPS.length) return;
    v.votes[c.slot.pid] = idx;
    emitLobby(c.room);
  });
  socket.on('nextRound', () => {
    const c = ctx(socket); if (!c || !c.isHost) return;
    const g = c.room.game;
    if (g.state === 'ROUND_OVER' && Date.now() - c.room.roundOverAt >= SCOREBOARD_MIN_MS) nextRound(c.room); // a stray key can't skip the result
    else if (g.state === 'MATCH_OVER' && Date.now() - c.room.matchOverAt >= MATCH_OVER_MIN_MS) { goMenu(c.room); emitLobby(c.room); }
  });
  socket.on('toMenu', () => {
    const c = ctx(socket); if (!c || c.room.game.state === 'MENU') return;
    if (!c.isHost) return socket.emit('notice', 'Chỉ chủ phòng mới về được phòng chờ.');
    goMenu(c.room);
    emitLobby(c.room);
  });

  // ---- input stream: [firstSeq, bits, bits, ...] one byte per 120 Hz client step ----
  // The client grabbed an item on its own screen; apply it before input step `s` (see takeInputs).
  socket.on('grab', d => {
    const c = ctx(socket);
    if (!c || !d || (d.k !== 'c' && d.k !== 'k') || !Number.isInteger(d.id) || !Number.isInteger(d.s)) return;
    const g = c.slot.grabs || (c.slot.grabs = []);
    if (g.length >= 8) g.shift();
    g.push({ k: d.k, id: d.id, s: d.s });
  });

  socket.on('in', arr => {
    const c = ctx(socket);
    if (!c || !Array.isArray(arr) || arr.length < 2 || arr.length > 64 || !Number.isInteger(arr[0])) return;
    const s = c.slot;
    for (let i = 1; i < arr.length; i++) {
      const seq = arr[0] + i - 1;
      if (seq <= s.lastRecvSeq) continue;
      s.queue.push({ s: seq, b: (arr[i] | 0) & 127 });
      s.lastRecvSeq = seq;
    }
  });

  // Leaving on purpose frees the slot right away (a dropped connection keeps it for GRACE_MS).
  socket.on('leaveRoom', () => {
    const c = ctx(socket); if (!c) return;
    const { room, slot } = c;
    socket.leave(room.code);
    socket.data.room = null; socket.data.pid = null;
    removeSlot(room, slot.pid);
  });

  socket.on('disconnect', () => {
    const c = ctx(socket); if (!c) return;
    c.slot.sid = null; c.slot.offlineAt = Date.now(); c.slot.queue = [];
    ensureHost(c.room);
    emitLobby(c.room);
  });
});

function nextRound(room) {
  const decided = room.matchDecided(room.slots);
  if (decided) { room.endMatch(decided); room.matchOverAt = Date.now(); emitLobby(room); return; }
  const on = onlineSlots(room);
  if (on.length < MIN_PLAYERS) { goMenu(room); emitLobby(room); return; }
  for (const s of on) { s.queue.length = 0; s.starve = 0; s.ai = null; }
  room.startRound(on);
  emitLobby(room);
}

function removeSlot(room, pid) {
  delete room.slots[pid];
  const i = room.game.players.findIndex(p => p.id === pid);
  if (i >= 0) room.game.players.splice(i, 1);
  if (!humanSlots(room).length) { rooms.delete(room.code); return; }
  ensureHost(room);
  if (room.game.state === 'ROUND_OVER' && onlineSlots(room).length < MIN_PLAYERS) goMenu(room);
  emitLobby(room);
}

// Inputs to run for player p this step: exactly one per step in steady state (each input is
// one simulation step, so the server matches the client's prediction), played out from a small
// jitter buffer; two to catch up after a burst; none while (re)filling the buffer.
const NONE = [], RELEASED = [0];
// Grab requests due at (or before) input step `seq`, removed from the slot's list.
function grabsUpTo(s, seq) {
  if (!s.grabs || !s.grabs.length) return [];
  const due = s.grabs.filter(g => g.s <= seq);
  if (due.length) s.grabs = s.grabs.filter(g => g.s > seq);
  return due;
}

function takeInputs(room, p, draining) {
  const s = room.slots[p.id];
  if (!s) return NONE;
  if (s.bot) return [BOTS.botInput(room, p, s)];
  const q = s.queue;
  if (draining) { // countdown: consume everything, players don't move yet
    s.buffering = true;
    if (s.grabs) s.grabs.length = 0; // nothing to grab before the fight starts
    if (!q.length) return NONE;
    p.seq = q[q.length - 1].s;
    return q.splice(0).map(i => i.b);
  }
  while (q.length > MAX_BACKLOG) { const a = q.shift(); for (const gr of grabsUpTo(s, a.s)) room.grabItem(p, gr); room.applyInput(p, a.b); p.seq = a.s; }
  if (s.buffering) {
    if (q.length >= s.target || (q.length && s.starve > STARVE_STEPS)) s.buffering = false;
    else return ++s.starve > STARVE_STEPS ? RELEASED : NONE;
  }
  if (!q.length) { // underrun: wait for a slightly deeper buffer next time
    s.buffering = true; s.calm = 0;
    s.target = Math.min(BUF_MAX, s.target + 2);
    stats.underruns++;
    return ++s.starve > STARVE_STEPS ? RELEASED : NONE;
  }
  s.starve = 0;
  let n = q.length > s.target + 8 ? 2 : 1;
  if (++s.calm > 600) { // 5 s without an underrun: trim the buffer by one step
    s.calm = 0;
    if (s.target > BUF_MIN) { s.target--; if (q.length > s.target) n = 2; }
  }
  const out = q.splice(0, n);
  p.seq = out[out.length - 1].s;
  return out.map(i => { const gr = grabsUpTo(s, i.s); return gr.length ? { b: i.b, grabs: gr } : i.b; });
}

function broadcast(room) {
  const g = room.game;
  io.to(room.code).emit('s', {
    k: g.tick, s: g.state, m: g.mapIdx, rn: g.roundNum, w: g.winner, wt: g.winnerTeam,
    mo: g.mode, tg: g.target, tl: Math.round(g.timeLeft * 10) / 10, tw: [g.teamWins[1], g.teamWins[2]], pk: g.pickups.map(PB.encPickup),
    hl: PB.encHill(g.hill), fl: PB.encFlags(g.flags), ev: g.event ? [g.event.type, Math.round(g.event.t * 10) / 10] : 0,
    mt: g.meteors.map(m => [Math.round(m.x), Math.round(m.y), Math.round(m.t * 100) / 100]),
    pt: g.mode === 'koth' ? g.players.map(p => [p.id, Math.floor((g.stats[p.id] || {}).pts || 0)]) : 0, zz: g.zero == null ? -1 : g.zero,
    nx: g.state === 'ROUND_OVER' ? Math.max(0, AUTO_NEXT_MS - (Date.now() - room.roundOverAt)) / 1000
      : g.state === 'MATCH_OVER' ? Math.max(0, MATCH_OVER_AUTO_MS - (Date.now() - room.matchOverAt)) / 1000 : 0,
    sk: (g.state === 'ROUND_OVER' && Date.now() - room.roundOverAt >= SCOREBOARD_MIN_MS) ||
      (g.state === 'MATCH_OVER' && Date.now() - room.matchOverAt >= MATCH_OVER_MIN_MS) ? 1 : 0,
    cd: Math.round(g.countdown * 1000) / 1000, bn: Math.round(g.bannerT * 1000) / 1000, sh: Math.round(g.shake * 10) / 10,
    p: g.players.map(PB.encPlayer), b: g.bullets.map(PB.encBullet),
    c: g.crates.map(PB.encCrate), h: g.shields.map(PB.encShield), e: g.events,
  });
  g.events = [];
  for (const s of Object.values(room.slots)) {
    if (!s.sid) continue;
    const p = g.players.find(pl => pl.id === s.pid);
    if (p) io.to(s.sid).emit('me', PB.encPlayer(p, true));
  }
}

function stepRoom(room) {
  const g = room.game;
  const before = g.state, kills = g.kills.length;
  try {
    room.update(STEP, room.slots, room.take);
  } catch (err) { // never let one bad room take the whole server (and every match) down
    console.error('[room ' + room.code + ']', err);
    goMenu(room); emitLobby(room);
    return;
  }
  if (g.kills.length !== kills) { g.kills.length = 0; emitLobby(room); } // scoreboards show kills from game.stats
  if (before !== g.state) {
    if (g.state === 'ROUND_OVER') room.roundOverAt = Date.now();
    if (g.state === 'MATCH_OVER') room.matchOverAt = Date.now();
    emitLobby(room);
  }
  if (g.state === 'ROUND_OVER' && Date.now() - room.roundOverAt >= AUTO_NEXT_MS) nextRound(room);
  if (g.state === 'MATCH_OVER' && Date.now() - room.matchOverAt >= MATCH_OVER_AUTO_MS) { goMenu(room); emitLobby(room); }
  if (g.state !== 'MENU' && g.state !== 'VOTE' && g.tick % SNAP_EVERY === 0) broadcast(room);
}

// Drop players whose grace period ran out; close empty rooms.
setInterval(() => {
  const now = Date.now();
  for (const room of rooms.values()) {
    let changed = false;
    for (const s of slotsOf(room)) {
      if (!s.offlineAt || now - s.offlineAt < GRACE_MS) continue;
      delete room.slots[s.pid];
      const i = room.game.players.findIndex(p => p.id === s.pid);
      if (i >= 0) room.game.players.splice(i, 1);
      changed = true;
    }
    if (!humanSlots(room).length) { rooms.delete(room.code); continue; }
    if (changed) {
      ensureHost(room);
      if (room.game.state === 'ROUND_OVER' && onlineSlots(room).length < MIN_PLAYERS) goMenu(room);
      emitLobby(room);
    }
  }
}, 1000);

// Fixed 120 Hz simulation; wakes every 2 steps (~60x/s) to stay light on small instances.
const stats = { underruns: 0, maxLateMs: 0, stalls: 0, busyMs: 0, since: Date.now() };
let nextAt = performance.now();
function loop() {
  const now = performance.now();
  const late = now - nextAt;
  if (late > stats.maxLateMs) stats.maxLateMs = late;
  if (late > 50) stats.stalls++;
  let n = 0;
  while (now >= nextAt && n < 30) {
    for (const room of rooms.values()) stepRoom(room);
    nextAt += STEP * 1000; n++;
  }
  if (n === 30) nextAt = now + STEP * 1000;
  stats.busyMs += performance.now() - now;
  setTimeout(loop, Math.max(1, nextAt + STEP * 1000 - performance.now()));
}
loop();

function statsPayload() {
  const secs = (Date.now() - stats.since) / 1000;
  let players = 0;
  for (const r of rooms.values()) players += Object.keys(r.slots).length;
  return {
    rooms: rooms.size, players, windowSec: Math.round(secs),
    cpuPercent: Math.round(stats.busyMs / 10 / secs * 10) / 10,
    maxLoopLateMs: Math.round(stats.maxLateMs), stallsOver50ms: stats.stalls, inputUnderruns: stats.underruns,
  };
}
app.get('/stats', (req, res) => res.json(statsPayload()));
setInterval(() => {
  const st = statsPayload();
  if (st.players && (st.stallsOver50ms || st.maxLoopLateMs > 30))
    console.log('[perf]', JSON.stringify(st)); // shows up in the Render log when the instance is CPU-starved
  stats.underruns = 0; stats.maxLateMs = 0; stats.stalls = 0; stats.busyMs = 0; stats.since = Date.now();
}, 60000);

process.on('uncaughtException', err => console.error('[uncaught]', err));

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log('Pixel Brawl server listening on :' + PORT));
