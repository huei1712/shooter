'use strict';
// =====================================================================
//  PIXEL BRAWL - multiplayer client
//  Rendering/visual code is adapted from the original local-multiplayer
//  build; all gameplay/physics now lives on the server (shared/game.js).
// =====================================================================
const PBW = window.PB;
const { W, H, TILE, COLS, ROWS, PW, PH, MAX_HP, GUNS, UTILS, THEMES, MAPS, TAP_MAX, RELOAD_HOLD } = PBW;
const clamp = PBW.clamp, rand = PBW.rand, rng = PBW.rng, tileAt = PBW.tileAt;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

// =====================================================================
//  small utils (ported, unchanged)
// =====================================================================
function rgb(c, j = 0) { return `rgb(${clamp(c[0] + j, 0, 255) | 0},${clamp(c[1] + j, 0, 255) | 0},${clamp(c[2] + j, 0, 255) | 0})`; }
function hexArr(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
const shadeCache = {};
function shade(hex, j) { const k = hex + j; return shadeCache[k] || (shadeCache[k] = rgb(hexArr(hex), j)); }
function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

// =====================================================================
//  PROCEDURAL TEXTURES (baked once per map, identical to the original)
// =====================================================================
function paintGrid(c, fn) {
  const g = c.getContext('2d'), P = 2;
  for (let y = 0; y < c.height / P; y++)
    for (let x = 0; x < c.width / P; x++) {
      const col = fn(x, y);
      if (col) { g.fillStyle = col; g.fillRect(x * P, y * P, P, P); }
    }
}
function makeFillFn(th, R) {
  if (th.style === 'brick') return (x, y) => {
    const row = y >> 2, off = (row & 1) * 4, bx = (x + off) & 7;
    if ((y & 3) === 3 || bx === 7) return rgb(th.mortar, (R() * 10 - 5) | 0);
    const v = ((row * 7 + ((x + off) >> 3) * 13) % 5) * 6 - 12;
    return rgb(th.fill, v + ((R() * 12 - 6) | 0) + (y % 4 === 0 ? 12 : 0));
  };
  if (th.style === 'metal') return (x, y) => {
    if (x === 0 || y === 0) return rgb(th.fill, 30);
    if (x === 15 || y === 15) return rgb(th.fill, -40);
    if ((x === 2 || x === 13) && (y === 2 || y === 13)) return rgb(th.fill, 55);
    if ((x === 2 || x === 13) && (y === 3 || y === 14)) return rgb(th.fill, -35);
    return rgb(th.fill, ((x + y) % 8 === 0 ? 8 : 0) + ((R() * 8 - 4) | 0));
  };
  return (x, y) => {
    let j = (R() * 16 - 8) | 0;
    const r = R();
    if (r < 0.07) j -= 28; else if (r < 0.11) j += 22;
    if (th.style === 'rock' && (x * 3 + y * 5) % 11 === 0) j -= 20;
    return rgb(th.fill, j);
  };
}
function makeTiles(th, seed) {
  const R = rng(seed), N = 16;
  const out = { fill: [], top: [], plat: null };
  for (let v = 0; v < 3; v++) {
    const fillFn = makeFillFn(th, R);
    const pix = [];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) pix[y * N + x] = fillFn(x, y);
    const fill = mk(32, 32), top = mk(32, 32);
    paintGrid(fill, (x, y) => pix[y * N + x]);
    const depth = []; for (let x = 0; x < N; x++) depth[x] = 3 + Math.floor(R() * 3);
    paintGrid(top, (x, y) => {
      if (th.style === 'dirt' || th.style === 'rock') {
        if (y < depth[x]) return rgb(th.top, (y === 0 ? 25 : 0) + ((R() * 20 - 10) | 0));
        if (y === depth[x]) return rgb(th.top, -45);
        return pix[y * N + x];
      }
      if (th.style === 'brick') {
        if (y < 3) return rgb(th.top, (y === 0 ? 20 : 0) + ((R() * 14 - 7) | 0));
        if (y === 3) return rgb(th.mortar, 0);
        return pix[y * N + x];
      }
      if (y < 3) return ((x + y) % 6 < 3) ? rgb(th.top, (R() * 16 - 8) | 0) : 'rgb(25,25,25)';
      if (y === 3) return 'rgb(40,40,48)';
      return pix[y * N + x];
    });
    out.fill.push(fill); out.top.push(top);
  }
  const plat = mk(32, 12);
  paintGrid(plat, (x, y) => {
    if (th.style === 'metal') {
      if (y === 0) return rgb(th.plat, 40);
      if (y === 5) return rgb(th.plat, -50);
      if (x % 3 === 1 && (y === 2 || y === 3)) return null;
      return rgb(th.plat, (R() * 10 - 5) | 0);
    }
    if (th.style === 'brick') {
      if (y === 0) return rgb(th.plat, 35);
      if (y === 5) return rgb(th.plat, -55);
      if (x === 0 || x === 15) return rgb(th.plat, -30);
      return rgb(th.plat, (R() * 18 - 9) | 0);
    }
    if (y === 0) return rgb(th.plat, 35);
    if (y === 5) return rgb(th.plat, -60);
    if (x % 8 === 7) return rgb(th.plat, -45);
    if (x % 8 === 1 && y === 2) return 'rgb(60,50,40)';
    return rgb(th.plat, ((y % 2) ? -8 : 6) + ((R() * 10 - 5) | 0));
  });
  out.plat = plat;
  return out;
}
function makeCloud(R) {
  const c = mk(60, 26), g = c.getContext('2d');
  const blobs = [];
  for (let i = 0; i < 6; i++) blobs.push([8 + R() * 44, 14 + R() * 4, 6 + R() * 7]);
  g.fillStyle = '#c9dcf2';
  for (const [x, y, r] of blobs) { g.beginPath(); g.arc(x, y + 2, r, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = '#ffffff';
  for (const [x, y, r] of blobs) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
  return c;
}
function bakeBg(th, seed) {
  const R = rng(seed), c = mk(W, H), g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, th.skyTop); gr.addColorStop(1, th.skyBot);
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  if (th.sun) {
    const sx = W * 0.78, sy = H * th.sunY;
    const rg = g.createRadialGradient(sx, sy, 10, sx, sy, 200);
    rg.addColorStop(0, th.sun); rg.addColorStop(0.15, th.sun); rg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rg; g.fillRect(0, 0, W, H);
  }
  if (th.moon) {
    g.fillStyle = '#dfe6f0'; g.beginPath(); g.arc(W * 0.2, H * 0.17, 26, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#c2cad8'; g.beginPath(); g.arc(W * 0.2 - 8, H * 0.17 - 5, 6, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(W * 0.2 + 9, H * 0.17 + 7, 4, 0, Math.PI * 2); g.fill();
  }
  function ridge(base, amp, col, step) {
    g.fillStyle = col; g.beginPath(); g.moveTo(0, H);
    let y = base;
    for (let x = 0; x <= W + step; x += step) { y += (R() - 0.5) * amp; y = clamp(y, base - amp * 2, base + amp); g.lineTo(x, y); }
    g.lineTo(W, H); g.closePath(); g.fill();
  }
  const far = rgb(th.far), near = rgb(th.near);
  if (th.deco === 'hills') {
    ridge(H * 0.5, 50, far, 16);
    ridge(H * 0.68, 26, near, 20);
    g.fillStyle = rgb(th.near, -20);
    for (let i = 0; i < 26; i++) {
      const x = R() * W, y = H * 0.7 + R() * 40, h = 20 + R() * 26;
      g.beginPath(); g.moveTo(x, y - h); g.lineTo(x - 8, y); g.lineTo(x + 8, y); g.closePath(); g.fill();
    }
  } else if (th.deco === 'city') {
    ridge(H * 0.5, 40, far, 20);
    let x = 0;
    while (x < W) {
      const w = 30 + R() * 60, h = 80 + R() * 240;
      g.fillStyle = near; g.fillRect(x, H - h, w, h);
      for (let wy = H - h + 10; wy < H - 10; wy += 14)
        for (let wx = x + 6; wx < x + w - 8; wx += 10)
          if (R() < 0.35) { g.fillStyle = R() < 0.7 ? 'rgba(255,200,120,.75)' : 'rgba(140,200,255,.6)'; g.fillRect(wx, wy, 4, 6); }
      x += w + R() * 10;
    }
  } else if (th.deco === 'cloudsea') {
    for (let i = 0; i < 6; i++) {
      const x = R() * W, y = H * 0.35 + R() * H * 0.3, w = 40 + R() * 80;
      g.fillStyle = far; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y); g.lineTo(x + w * 0.55, y + w * 0.5); g.closePath(); g.fill();
      g.fillStyle = 'rgba(150,200,150,.7)'; g.fillRect(x, y - 3, w, 3);
    }
    for (let layer = 0; layer < 2; layer++) {
      g.fillStyle = layer ? '#ffffff' : '#d9ecff';
      for (let i = 0; i < 40; i++) {
        const x = i * (W / 38) + R() * 20, r = 30 + R() * 50;
        g.beginPath(); g.arc(x, H - 30 + layer * 25 + R() * 20, r, 0, Math.PI * 2); g.fill();
      }
    }
  } else if (th.deco === 'factory') {
    ridge(H * 0.55, 30, far, 24);
    let x = 0;
    while (x < W) {
      const w = 60 + R() * 120, h = 120 + R() * 260;
      g.fillStyle = near; g.fillRect(x, H - h, w, h);
      if (R() < 0.6) { const cw = 10 + R() * 14; g.fillRect(x + R() * (w - cw), H - h - 60 - R() * 80, cw, 160); }
      for (let wy = H - h + 14; wy < H - 10; wy += 22)
        if (R() < 0.5) { g.fillStyle = R() < 0.5 ? 'rgba(90,200,255,.22)' : 'rgba(255,150,60,.2)'; g.fillRect(x + 6, wy, w - 12, 5); }
      x += w + R() * 20;
    }
    g.fillStyle = rgb(th.near, 15);
    for (let i = 0; i < 3; i++) g.fillRect(0, H * 0.45 + R() * H * 0.4, W, 6);
  }
  const vg = g.createRadialGradient(W / 2, H / 2, H * 0.4, W / 2, H / 2, W * 0.75);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.35)');
  g.fillStyle = vg; g.fillRect(0, 0, W, H);
  return c;
}
function makeFx(th, seed) {
  const R = rng(seed), fx = { stars: [], clouds: [] };
  for (let i = 0; i < th.stars; i++)
    fx.stars.push({ x: R() * W, y: R() * H * 0.45, size: R() < 0.2 ? 3 : 2, f: 1 + R() * 3, p: R() * 6, a: 0.4 + R() * 0.6 });
  for (let i = 0; i < th.clouds; i++)
    fx.clouds.push({
      img: makeCloud(R), x: R() * (W + 400), y: th.deco === 'cloudsea' ? R() * H * 0.7 : 20 + R() * H * 0.3,
      v: 8 + R() * 20, s: 2 + R() * 1.5, a: th.deco === 'cloudsea' ? 0.85 : 0.8,
    });
  return fx;
}
function bakeMap(m) {
  const th = THEMES[m.theme], T = m.tex, c = mk(W, H), g = c.getContext('2d');
  const t = (cc, r) => tileAt(m, cc, r);
  g.fillStyle = 'rgba(0,0,0,0.22)';
  for (let r = 0; r < ROWS; r++) for (let cc = 0; cc < COLS; cc++) {
    const v = t(cc, r);
    if (v === 1) g.fillRect(cc * TILE + 6, r * TILE + 6, TILE, TILE);
    else if (v === 2) g.fillRect(cc * TILE + 6, r * TILE + 8, TILE, 12);
  }
  for (let r = 0; r < ROWS; r++) for (let cc = 0; cc < COLS; cc++) {
    const v = t(cc, r), x = cc * TILE, y = r * TILE, h = ((cc * 73856093) ^ (r * 19349663)) >>> 0;
    if (v === 1) {
      const above = r === 0 ? true : t(cc, r - 1) === 1;
      g.drawImage(above ? T.fill[h % 3] : T.top[h % 3], x, y);
      g.fillStyle = 'rgba(0,0,0,0.35)';
      if (r < ROWS - 1 && t(cc, r + 1) !== 1) g.fillRect(x, y + TILE - 4, TILE, 4);
      if (t(cc - 1, r) !== 1) g.fillRect(x, y, 2, TILE);
      if (t(cc + 1, r) !== 1) g.fillRect(x + TILE - 2, y, 2, TILE);
      if (m.open && r < ROWS - 1 && t(cc, r + 1) === 0) {
        g.fillStyle = rgb(th.fill, -30);
        const d = 8 + (h % 14);
        g.beginPath(); g.moveTo(x, y + TILE); g.lineTo(x + TILE, y + TILE); g.lineTo(x + TILE / 2 + (h % 7) - 3, y + TILE + d); g.closePath(); g.fill();
      }
    } else if (v === 2) {
      g.drawImage(T.plat, x, y);
      g.fillStyle = rgb(th.plat, -50);
      if (t(cc - 1, r) !== 2) g.fillRect(x + 2, y + 12, 4, 8);
      if (t(cc + 1, r) !== 2) g.fillRect(x + TILE - 6, y + 12, 4, 8);
    }
  }
  return c;
}
MAPS.forEach((m, i) => {
  const th = THEMES[m.theme];
  m.tex = makeTiles(th, 1000 + i * 17);
  m.bg = bakeBg(th, 50 + i);
  m.layer = bakeMap(m);
  m.fx = makeFx(th, 900 + i);
});

function drawSkyFx(m, time) {
  for (const s of m.fx.stars) {
    ctx.globalAlpha = s.a * (0.5 + 0.5 * Math.sin(time * s.f + s.p));
    ctx.fillStyle = '#ffffff'; ctx.fillRect(s.x, s.y, s.size, s.size);
  }
  const smooth = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  for (const c of m.fx.clouds) {
    const x = ((c.x + time * c.v) % (W + 400)) - 200;
    ctx.globalAlpha = c.a;
    ctx.drawImage(c.img, x, c.y, c.img.width * c.s, c.img.height * c.s);
  }
  ctx.imageSmoothingEnabled = smooth;
  ctx.globalAlpha = 1;
}

// =====================================================================
//  PARTICLES (client-only cosmetic layer, driven by server "events")
// =====================================================================
let particles = [];
function addP(o) {
  if (particles.length > 1800) return;
  const q = Object.assign({ vx: 0, vy: 0, grav: 0, fr: 0, size: 3, life: 0.5, type: 'sq', color: '#fff', shrink: false }, o);
  q.max = q.life;
  particles.push(q);
}
function dustFx(x, y, n, col) {
  for (let i = 0; i < n; i++)
    addP({ x: x + rand(-8, 8), y: y - rand(0, 4), vx: rand(-70, 70), vy: rand(-90, -10), grav: 150, fr: 3, life: rand(0.25, 0.45), size: rand(3, 5), color: col, shrink: true });
}
function sparksFx(x, y, col, n) {
  for (let i = 0; i < n; i++)
    addP({ x, y, vx: rand(-220, 220), vy: rand(-260, 60), grav: 900, fr: 1, life: rand(0.15, 0.35), size: rand(2, 3), color: col, shrink: true });
}
function puffFx(x, y, col) {
  addP({ type: 'ring', x, y, r0: 6, r1: 34, life: 0.35, color: col });
  for (let i = 0; i < 10; i++) addP({ x, y, vx: rand(-150, 150), vy: rand(-150, 150), fr: 4, life: rand(0.3, 0.5), size: 4, color: col, shrink: true });
}
function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const q = particles[i];
    q.life -= dt;
    if (q.life <= 0) { particles[i] = particles[particles.length - 1]; particles.pop(); continue; }
    q.vy += q.grav * dt;
    if (q.fr) { const f = Math.exp(-q.fr * dt); q.vx *= f; q.vy *= f; }
    q.x += q.vx * dt; q.y += q.vy * dt;
  }
}
function applyEvent(ev) {
  switch (ev.t) {
    case 'dust': dustFx(ev.x, ev.y, ev.n, ev.col); break;
    case 'sparks': sparksFx(ev.x, ev.y, ev.col, ev.n); break;
    case 'puff': puffFx(ev.x, ev.y, ev.color); break;
    case 'mote': addP({ x: ev.x, y: ev.y, vy: rand(-80, -40), life: rand(0.3, 0.6), size: 3, color: '#ff5a5a', shrink: true }); break;
    case 'text': addP({ type: 'text', x: ev.x, y: ev.y, vy: ev.vy, life: Math.abs(ev.vy) > 45 ? 1 : 0.6, text: ev.s, color: ev.color, size: ev.size }); break;
    case 'ring': addP({ type: 'ring', x: ev.x, y: ev.y, r0: ev.r0, r1: ev.r1, life: ev.life, color: ev.color }); break;
    case 'flash':
      addP({ type: 'flash', x: ev.x, y: ev.y, size: ev.size, life: 0.06, color: ev.color });
      break;
    case 'casing': {
      const g = GUNS[ev.gun];
      for (let i = 0; i < 3; i++)
        addP({ x: ev.x, y: ev.y, vx: Math.cos(ev.ang) * rand(60, 160) + rand(-40, 40), vy: Math.sin(ev.ang) * rand(60, 160) + rand(-40, 40), life: rand(0.1, 0.2), size: 3, color: g.color, shrink: true });
      addP({ x: ev.x + Math.cos(ev.ang) * 6, y: ev.y - 2, vx: -ev.facing * rand(40, 90), vy: rand(-220, -140), grav: 1200, life: 0.6, size: 2, color: '#e8c25a' });
      break;
    }
    case 'kill': {
      const cx = ev.x, cy = ev.y;
      addP({ type: 'ring', x: cx, y: cy, r0: 8, r1: 70, life: 0.5, color: ev.color });
      for (let i = 0; i < 34; i++)
        addP({ x: cx, y: cy, vx: rand(-380, 380), vy: rand(-520, 120), grav: 1100, fr: 0.6, life: rand(0.6, 1.1), size: rand(3, 6), color: i % 3 ? ev.color : ev.dark });
      addP({ type: 'text', x: cx, y: cy - 30, vy: -40, life: 1.2, text: 'K.O.', color: '#ffffff', size: 26 });
      break;
    }
    case 'explode': {
      addP({ type: 'flash', x: ev.x, y: ev.y, size: 70, life: 0.12, color: '#fff2b0' });
      addP({ type: 'ring', x: ev.x, y: ev.y, r0: 10, r1: ev.splash, life: 0.35, color: '#ffd27a' });
      for (let i = 0; i < 26; i++)
        addP({ x: ev.x, y: ev.y, vx: rand(-320, 320), vy: rand(-360, 200), grav: 600, fr: 2, life: rand(0.3, 0.7), size: rand(3, 6), color: ['#ffdd55', '#ff8a2a', '#ff4a1a'][i % 3], shrink: true });
      for (let i = 0; i < 10; i++)
        addP({ type: 'smoke', x: ev.x + rand(-20, 20), y: ev.y + rand(-20, 20), vx: rand(-40, 40), vy: rand(-80, -20), size: rand(8, 14), life: rand(0.6, 1.1), color: '#777' });
      break;
    }
    case 'smoketrail': addP({ type: 'smoke', x: ev.x, y: ev.y, vx: rand(-20, 20), vy: rand(-30, 0), size: rand(3, 6), life: rand(0.3, 0.6), color: '#bbbbbb' }); break;
    case 'dot': addP({ x: ev.x, y: ev.y, life: 0.15, size: 3, color: ev.color, shrink: true }); break;
    case 'beam': addP({ type: 'beam', pts: ev.pts, life: 0.3, color: ev.color }); break;
  }
}

// =====================================================================
//  GUN / PLAYER / WORLD RENDERING (ported from the original)
// =====================================================================
function txt(s, x, y, size, color, align = 'center') {
  ctx.font = `bold ${size}px "Courier New", monospace`;
  ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
  ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(3, size / 6); ctx.strokeStyle = 'rgba(0,0,0,0.85)';
  ctx.strokeText(s, x, y);
  ctx.fillStyle = color; ctx.fillText(s, x, y);
}

function drawGunShape(key, loaded, spin, time) {
  const F = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
  switch (key) {
    case 'revolver':
      F(4, -4, 6, 7, '#5b5f6a'); F(5, -3, 4, 1, '#7d828e'); F(10, -3, 11, 3, '#9aa0ac'); F(10, -3, 11, 1, '#c8ccd6');
      F(2, 1, 4, 7, '#6a3f1f'); F(3, 2, 1, 4, '#8a5a30'); F(1, -5, 3, 2, '#3a3d45'); F(19, -5, 2, 2, '#3a3d45'); break;
    case 'rifle':
      F(-6, -2, 7, 5, '#2f3329'); F(1, -4, 18, 6, '#4a5240'); F(1, -4, 18, 2, '#626c55'); F(19, -2, 8, 2, '#222222');
      F(9, 2, 4, 8, '#222222'); F(4, 2, 3, 4, '#2f3329'); F(6, -7, 6, 3, '#222222'); break;
    case 'burst':
      F(-5, -2, 6, 5, '#2c3440'); F(1, -4, 16, 6, '#3b4a5e'); F(1, -4, 16, 2, '#58708e'); F(17, -2, 7, 2, '#1d2026');
      F(7, 2, 6, 5, '#1d2026'); F(8, -7, 7, 3, '#1d2026'); F(12, -6, 2, 1, '#ff5555'); break;
    case 'minigun': {
      const o = spin > 0 && Math.floor(time * 60) % 2 ? 1 : 0;
      F(-6, 2, 7, 7, '#5b4a2a'); F(-6, 2, 7, 2, '#7a6440'); F(0, -5, 10, 10, '#3a3d45');
      F(10, -5 + o, 20, 2, '#8a8f9c'); F(10, -1 + o, 20, 2, '#a4a9b6'); F(10, 3 - o, 20, 2, '#8a8f9c');
      F(17, -6, 3, 12, '#2a2a2a'); F(27, -6, 3, 12, '#2a2a2a'); F(2, 5, 5, 5, '#2a2a2a'); break;
    }
    case 'flamer':
      F(-8, -1, 8, 8, '#b03a2e'); F(-8, -1, 8, 2, '#d85a48'); F(-2, 4, 4, 2, '#222222'); F(0, -3, 16, 5, '#4a4a4a');
      F(0, -3, 16, 1, '#6a6a6a'); F(16, -4, 6, 7, '#2a2a2a'); F(6, 2, 3, 5, '#2a2a2a');
      F(22, -1, 2, 2, Math.floor(time * 20) % 2 ? '#ffb020' : '#ff6a10'); break;
    case 'railgun':
      F(-6, -3, 8, 6, '#2b2f3a'); F(2, -4, 28, 3, '#3d4a6b'); F(2, 1, 28, 3, '#3d4a6b');
      F(4, -1, 27, 2, loaded ? '#6cf6ff' : '#2a4a55'); F(30, -5, 3, 10, '#222222'); F(8, 4, 4, 5, '#222222');
      F(12, -6, 8, 2, '#222222'); break;
    case 'grenade':
      F(-6, -2, 6, 5, '#3a3020'); F(0, -4, 10, 9, '#4f5a3a'); F(2, -6, 6, 13, '#3e4630');
      F(10, -4, 14, 7, '#5a6646'); F(10, -4, 14, 2, '#76845c'); F(22, -5, 3, 9, '#2a2a2a'); F(4, 5, 3, 5, '#2a2a2a');
      if (loaded) F(25, -2, 2, 3, '#a6e05a');
      break;
    case 'pistol':
      F(2, -3, 13, 5, '#5b5f6a'); F(2, -3, 15, 2, '#8a8f9c'); F(4, 1, 4, 6, '#3b2a1d'); F(15, -3, 2, 2, '#2a2a2a'); break;
    case 'smg':
      F(-3, -2, 5, 3, '#2c2f36'); F(2, -4, 17, 7, '#3f4652'); F(2, -4, 17, 2, '#5d6676'); F(19, -2, 5, 3, '#1f2126');
      F(9, 3, 3, 8, '#1f2126'); F(4, 3, 3, 4, '#2c2f36'); F(10, -6, 3, 2, '#1f2126'); break;
    case 'shotgun':
      F(-6, -2, 10, 5, '#7a4a20'); F(-6, -2, 10, 2, '#9a6230'); F(4, -3, 22, 3, '#6d717c'); F(4, -3, 22, 1, '#9aa0ac');
      F(12, 0, 9, 3, '#8a5a2b'); F(4, 0, 4, 3, '#3b3f48'); break;
    case 'sniper':
      F(-8, -2, 8, 5, '#3e4f22'); F(0, -3, 14, 5, '#556b2f'); F(14, -2, 22, 2, '#2b2b2b'); F(34, -3, 3, 4, '#1a1a1a');
      F(4, -8, 12, 4, '#15171c'); F(15, -7, 2, 2, '#66ccff'); F(6, 2, 3, 5, '#2f3a1a'); break;
    case 'rocket':
      F(-8, -5, 34, 9, '#4b6b3a'); F(-8, -5, 34, 2, '#6a8f52'); F(0, -5, 3, 9, '#2f4524'); F(18, -5, 3, 9, '#2f4524');
      F(26, -6, 4, 11, '#333333'); F(-10, -6, 3, 11, '#333333'); F(6, 4, 4, 6, '#2a2a2a');
      if (loaded) { F(30, -3, 4, 5, '#dd3333'); F(33, -2, 2, 3, '#ff7777'); }
      break;
  }
}

const pivot = p => ({ x: p.x + PW / 2, y: p.y + 18 });

function drawPlayer(p, idx, time, myId) {
  if (!p.alive) return;
  const blink = p.invuln > 0 && p.invuln < 1 && Math.floor(time * 20) % 2 === 0;
  ctx.globalAlpha = blink ? 0.4 : 1;
  const white = p.flash > 0;
  const air = !p.onGround, moving = Math.abs(p.vx) > 30 && !air;
  const bob = air ? 0 : moving ? (Math.abs(Math.sin(p.runPhase)) > 0.7 ? 1 : 0) : (Math.sin(time * 3 + idx * 2) > 0.3 ? 1 : 0);
  const R = (x, y, w, h, c) => { ctx.fillStyle = white ? '#ffffff' : c; ctx.fillRect(x * 2, y * 2, w * 2, h * 2); };

  ctx.save();
  ctx.translate(Math.round(p.x + PW / 2), Math.round(p.y + PH));
  ctx.scale(p.facing * (1 + p.squash * 0.5), 1 - p.squash);
  ctx.translate(-11, -40);

  let lA = 0, lB = 0, uA = 0, uB = 0;
  if (air) { if (p.vy < 0) { lA = 1; uA = 2; lB = -1; } else { lA = 1; lB = -1; } }
  else if (moving) { const s = Math.sin(p.runPhase); lA = Math.round(s * 2); lB = -lA; uA = s > 0.3 ? 1 : 0; uB = s < -0.3 ? 1 : 0; }
  const pants = '#2e3248', boot = '#15161c';
  R(3 + lB, 14, 2, 5 - uB, shade(pants, -15)); R(3 + lB, 19 - uB, 3, 1, boot);
  R(1, 8 + bob, 2, 4, shade(p.dark, -25));
  R(2, 7 + bob, 7, 6, p.dark); R(3, 8 + bob, 2, 3, shade(p.dark, 30));
  R(6 + lA, 14, 2, 5 - uA, pants); R(6 + lA, 19 - uA, 3, 1, boot);
  R(2, 13, 7, 1, '#222222'); R(5, 13, 1, 1, '#d8b04a');
  R(3, 0 + bob, 5, 1, p.color); R(2, 1 + bob, 7, 5, p.color);
  R(3, 1 + bob, 2, 1, shade(p.color, 45)); R(3, 6 + bob, 5, 1, shade(p.color, -35));
  R(3, -1 + bob, 1, 1, shade(p.color, 45));
  R(5, 2 + bob, 4, 3, '#151a2a'); R(7, 2 + bob, 1, 1, '#bbffff'); R(6, 3 + bob, 1, 1, '#5588aa');
  ctx.restore();

  const g = GUNS[p.gun], pv = pivot(p);
  pv.y += bob * 2;
  let a = p.aim;
  if (p.reload > 0) a = (p.facing > 0 ? 1.0 : Math.PI - 1.0) + Math.sin(time * 22) * 0.12;
  ctx.save();
  ctx.translate(pv.x, pv.y);
  ctx.rotate(a);
  if (Math.cos(a) < 0) ctx.scale(1, -1);
  ctx.translate(-p.recoil * 4, 0);
  drawGunShape(p.gun, p.mag > 0 && p.reload <= 0, p.spin, time);
  ctx.fillStyle = white ? '#ffffff' : p.color; ctx.fillRect(5, 0, 4, 4);
  ctx.restore();

  if (p.gun === 'sniper' && p.target && p.reload <= 0) {
    ctx.strokeStyle = 'rgba(255,60,60,0.35)'; ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pv.x + Math.cos(p.aim) * g.len, pv.y + Math.sin(p.aim) * g.len);
    ctx.lineTo(pv.x + Math.cos(p.aim) * 1500, pv.y + Math.sin(p.aim) * 1500);
    ctx.stroke();
  }
  if (g.charge && p.spin > 0) {
    const c = p.spin / g.windup;
    const mx = pv.x + Math.cos(p.aim) * g.len, my = pv.y + Math.sin(p.aim) * g.len;
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgba(108,246,255,${0.3 + 0.5 * c})`;
    ctx.beginPath(); ctx.arc(mx, my, 3 + c * 7 + Math.sin(time * 40) * 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.globalAlpha = 1;

  const cx = p.x + PW / 2, cy = p.y + PH / 2;
  if (p.frozen > 0) {
    ctx.fillStyle = 'rgba(160,225,255,0.35)'; ctx.fillRect(p.x - 5, p.y - 4, PW + 10, PH + 6);
    ctx.strokeStyle = 'rgba(220,245,255,0.9)'; ctx.lineWidth = 2; ctx.strokeRect(p.x - 5, p.y - 4, PW + 10, PH + 6);
    ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(p.x - 2, p.y, 3, 10); ctx.fillRect(p.x + 2, p.y - 1, 6, 3);
    txt(String(Math.ceil(p.frozen)), cx, p.y - 30, 18, '#bfefff');
  }
  if (p.util === 'deflect' && p.utilT > 0) {
    ctx.strokeStyle = UTILS.deflect.color; ctx.lineWidth = 3;
    for (let k = 0; k < 3; k++) {
      const a0 = -time * 9 + k * Math.PI * 2 / 3;
      ctx.beginPath(); ctx.arc(cx, cy, 27, a0, a0 + 1.1); ctx.stroke();
    }
    ctx.globalAlpha = 0.12; ctx.fillStyle = UTILS.deflect.color;
    ctx.beginPath(); ctx.arc(cx, cy, 27, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
  }
  if (p.util === 'strength' && p.utilT > 0) {
    ctx.globalCompositeOperation = 'lighter';
    const rg = ctx.createRadialGradient(cx, cy, 6, cx, cy, 34 + Math.sin(time * 10) * 3);
    rg.addColorStop(0, 'rgba(255,60,60,0.35)'); rg.addColorStop(1, 'rgba(255,60,60,0)');
    ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(cx, cy, 38, 0, Math.PI * 2); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }
  if (p.utilHeld && p.utilHoldT > TAP_MAX && !p.holdDone) {
    const t = Math.min(1, p.utilHoldT / RELOAD_HOLD);
    ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(cx, p.y - 34, 9, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, p.y - 34, 9, -Math.PI / 2, -Math.PI / 2 + t * Math.PI * 2); ctx.stroke();
  }
  if (p.invuln > 0) {
    const a = (p.invuln < 1 ? p.invuln : 1) * (0.45 + 0.2 * Math.sin(time * 8));
    ctx.strokeStyle = `rgba(140,220,255,${a})`; ctx.lineWidth = 2;
    ctx.fillStyle = `rgba(140,220,255,${a * 0.25})`;
    ctx.beginPath(); ctx.arc(cx, cy, 32, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }

  const hx = p.x + PW / 2, hy = p.y - 10;
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(hx - 15, hy - 1, 30, 5);
  ctx.fillStyle = p.color; ctx.fillRect(hx - 14, hy, 28 * p.hp / MAX_HP, 3);
  ctx.font = 'bold 11px "Courier New", monospace'; ctx.textAlign = 'center';
  ctx.fillStyle = p.color; ctx.fillText(p.name + (p.id === myId ? ' *' : ''), hx, hy - 4);
  if (p.reload > 0) {
    const t = 1 - p.reload / g.reload;
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(hx - 15, hy - 20, 30, 4);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(hx - 14, hy - 19, 28 * t, 2);
  }
}

function drawCrate(c, time) {
  const g = GUNS[c.gun];
  const pop = Math.min(1, c.t / 0.25);
  const x = c.x, y = c.y + Math.sin(time * 3 + c.x) * 3;
  const pulse = 0.5 + 0.5 * Math.sin(time * 5);
  ctx.save();
  ctx.translate(x, y); ctx.scale(pop, pop);
  ctx.globalAlpha = 0.22 + 0.18 * pulse; ctx.fillStyle = g.color;
  ctx.beginPath(); ctx.arc(0, 0, 24 + pulse * 4, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#3b250f'; ctx.fillRect(-14, -14, 28, 28);
  ctx.fillStyle = '#9a6a35'; ctx.fillRect(-12, -12, 24, 24);
  ctx.fillStyle = '#7a4f24'; ctx.fillRect(-12, -5, 24, 2); ctx.fillRect(-12, 3, 24, 2);
  ctx.fillStyle = '#c8c8d0';
  ctx.fillRect(-12, -12, 4, 4); ctx.fillRect(8, -12, 4, 4); ctx.fillRect(-12, 8, 4, 4); ctx.fillRect(8, 8, 4, 4);
  ctx.translate(-g.len * 0.35, -26); ctx.scale(0.75, 0.75);
  drawGunShape(c.gun, true, 0, time);
  ctx.restore();
}

function strokePath(pts, color, width) {
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.stroke();
}

function drawBullets(bullets) {
  for (const b of bullets) {
    const g = GUNS[b.gun], sp = Math.hypot(b.vx, b.vy) || 1, nx = b.vx / sp, ny = b.vy / sp;
    if (b.gun === 'rocket') {
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(Math.atan2(ny, nx));
      ctx.fillStyle = Math.random() < 0.5 ? '#ffcc33' : '#ff7a1a'; ctx.fillRect(-18, -2, 8, 4);
      ctx.fillStyle = '#eeeeee'; ctx.fillRect(-11, -4, 3, 8);
      ctx.fillStyle = '#dd3333'; ctx.fillRect(-9, -3, 13, 6);
      ctx.restore();
      continue;
    }
    if (b.gun === 'grenade') {
      ctx.fillStyle = '#1e2a14'; ctx.fillRect(b.x - 6, b.y - 6, 12, 12);
      ctx.fillStyle = '#4f6b34'; ctx.fillRect(b.x - 5, b.y - 5, 10, 10);
      ctx.fillStyle = '#6f8f4a'; ctx.fillRect(b.x - 5, b.y - 5, 10, 3);
      const blink = Math.floor(b.age * (b.age > g.fuse * 0.6 ? 24 : 8)) % 2;
      ctx.fillStyle = blink ? '#ff3030' : '#601010'; ctx.fillRect(b.x - 1, b.y - 1, 3, 3);
      continue;
    }
    if (g.flame) {
      const t = clamp(b.dist / g.range, 0, 1);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.85 * (1 - t);
      ctx.fillStyle = t < 0.3 ? '#ffe070' : t < 0.65 ? '#ff8a20' : '#d83a10';
      const r = 4 + t * 12;
      ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, Math.PI * 2); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      continue;
    }
    if (b.pts) {
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.85;
      strokePath(b.pts.concat([[b.x, b.y]]), g.color, 4);
      strokePath(b.pts.concat([[b.x, b.y]]), '#ffffff', 1.5);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      continue;
    }
    const tail = Math.min(b.seg, g.tail);
    const strong = b.mult > 1;
    ctx.globalAlpha = 0.9; ctx.strokeStyle = strong ? '#ff4040' : g.color; ctx.lineWidth = (b.gun === 'sniper' ? 3 : 2) + (strong ? 1 : 0);
    ctx.beginPath(); ctx.moveTo(b.x - nx * tail, b.y - ny * tail); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.globalAlpha = 1; ctx.fillStyle = strong ? '#ffd0d0' : '#ffffff'; ctx.fillRect(b.x - 1.5, b.y - 1.5, 3, 3);
  }
}

function drawShields(shields, time) {
  for (const s of shields) {
    if (s.r < 2) continue;
    const col = UTILS.shield.color, oc = s.color;
    const shrinking = s.t <= UTILS.shield.shrink;
    const a = shrinking && Math.floor(time * 10) % 2 ? 0.5 : 1;
    const rg = ctx.createRadialGradient(s.x, s.y, s.r * 0.3, s.x, s.y, s.r);
    rg.addColorStop(0, 'rgba(127,216,255,0.04)'); rg.addColorStop(1, `rgba(127,216,255,${0.28 * a + s.flash * 2})`);
    ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = a;
    ctx.strokeStyle = s.flash > 0 ? '#ffffff' : col; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = oc; ctx.lineWidth = 2;
    for (let k = 0; k < 6; k++) {
      const a0 = time * 0.8 + k * Math.PI / 3;
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r - 5, a0, a0 + 0.5); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
}

function drawParticles() {
  for (const q of particles) {
    const t = q.life / q.max;
    switch (q.type) {
      case 'sq': {
        ctx.globalAlpha = Math.min(1, t * 2); ctx.fillStyle = q.color;
        const s = q.size * (q.shrink ? 0.3 + 0.7 * t : 1);
        ctx.fillRect(q.x - s / 2, q.y - s / 2, s, s);
        break;
      }
      case 'smoke':
        ctx.globalAlpha = t * 0.45; ctx.fillStyle = q.color;
        ctx.beginPath(); ctx.arc(q.x, q.y, q.size * (1 + (1 - t) * 1.5), 0, Math.PI * 2); ctx.fill();
        break;
      case 'ring':
        ctx.globalAlpha = t; ctx.strokeStyle = q.color; ctx.lineWidth = 1 + 3 * t;
        ctx.beginPath(); ctx.arc(q.x, q.y, q.r0 + (q.r1 - q.r0) * (1 - t), 0, Math.PI * 2); ctx.stroke();
        break;
      case 'flash': {
        ctx.globalAlpha = t; ctx.globalCompositeOperation = 'lighter';
        const rg = ctx.createRadialGradient(q.x, q.y, 0, q.x, q.y, q.size);
        rg.addColorStop(0, '#ffffff'); rg.addColorStop(0.3, q.color); rg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(q.x, q.y, q.size, 0, Math.PI * 2); ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
        break;
      }
      case 'beam':
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = t;
        strokePath(q.pts, q.color, 2 + 8 * t);
        strokePath(q.pts, '#ffffff', 2);
        ctx.globalCompositeOperation = 'source-over';
        break;
      case 'text':
        ctx.globalAlpha = Math.min(1, t * 2.5);
        txt(q.text, q.x, q.y, Math.round(q.size * (1 + Math.max(0, t - 0.8) * 2)), q.color);
        break;
    }
  }
  ctx.globalAlpha = 1;
}

function drawHUD(players, myId, snap) {
  const panelW = 240, panelH = 52, gap = 6, x0 = 12, y0 = 10;
  players.forEach((p, idx) => {
    const x = x0, y = y0 + idx * (panelH + gap), g = GUNS[p.gun];
    ctx.globalAlpha = p.alive ? 1 : 0.5;
    ctx.fillStyle = 'rgba(8,10,18,0.68)'; ctx.fillRect(x, y, panelW, panelH);
    ctx.fillStyle = p.color; ctx.fillRect(x, y, 4, panelH);
    if (p.id === myId) { ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, panelW - 2, panelH - 2); }
    txt(p.name, x + 10, y + 14, 12, p.color, 'left');
    if (p.wins) txt('★'.repeat(Math.min(p.wins, 6)), x + panelW - 8, y + 14, 11, '#ffd84a', 'right');
    ctx.fillStyle = '#1b1d26'; ctx.fillRect(x + 10, y + 20, panelW - 90, 10);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(x + 10, y + 20, (panelW - 90) * p.hpLag / MAX_HP, 10);
    ctx.fillStyle = p.color; ctx.fillRect(x + 10, y + 20, (panelW - 90) * p.hp / MAX_HP, 10);
    txt(p.alive ? Math.ceil(p.hp) + 'HP' : 'DEAD', x + panelW - 8, y + 29, 10, p.alive ? '#ffffff' : '#ff6060', 'right');
    const ammoCol = p.reload > 0 || p.mag === 0 ? '#ff7070' : '#cfd6e6';
    txt(g.name.toUpperCase() + ' ' + p.mag + '/∞', x + 10, y + 41, 10, ammoCol, 'left');
    const u = UTILS[p.util];
    let us = p.utilT > 0 ? 'ACTIVE ' + p.utilT.toFixed(1) + 's' : p.utilCd > 0 ? Math.ceil(p.utilCd) + 's' : 'READY';
    txt(u.name.toUpperCase().slice(0, 3) + ' ' + us, x + panelW - 8, y + 41, 10, p.utilCd > 0 || p.utilT > 0 ? u.color : '#7dff9a', 'right');
  });
  ctx.globalAlpha = 1;
  const map = MAPS[snap.mapIdx];
  txt(`ROUND ${snap.roundNum}  ·  ${map.name.toUpperCase()}`, W - 20, H - 12, 13, '#cfd6e6', 'right');
  txt('ESC: MENU', 20, H - 12, 13, '#cfd6e6', 'left');
  for (const p of players) {
    if (!p.alive || p.y + PH > 0) continue;
    const x = p.x + PW / 2;
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.moveTo(x, 112); ctx.lineTo(x - 8, 126); ctx.lineTo(x + 8, 126); ctx.closePath(); ctx.fill();
  }
}

// =====================================================================
//  LOBBY / MENU SCREEN
// =====================================================================
let lobbyAnimT = 0;
function renderMenu(snap, time, myId) {
  const mapIdx = snap ? snap.mapIdx : 0;
  const m = MAPS[mapIdx];
  ctx.drawImage(m.bg, 0, 0); drawSkyFx(m, time); ctx.drawImage(m.layer, 0, 0);
  ctx.fillStyle = 'rgba(5,6,12,0.72)'; ctx.fillRect(0, 0, W, H);

  ctx.font = 'bold 64px "Courier New", monospace'; ctx.textAlign = 'center';
  const ty = 72;
  ctx.fillStyle = '#ff4d5e'; ctx.fillText('PIXEL BRAWL', W / 2 - 4, ty + 4);
  ctx.fillStyle = '#4d9bff'; ctx.fillText('PIXEL BRAWL', W / 2 + 4, ty + 4);
  ctx.fillStyle = '#4dff88'; ctx.fillText('PIXEL BRAWL', W / 2, ty + 7);
  ctx.fillStyle = '#ffffff'; ctx.fillText('PIXEL BRAWL', W / 2, ty);
  txt('ONLINE MULTIPLAYER PLATFORM SHOOTER', W / 2, ty + 34, 16, '#cfd6e6');

  const cw = 230, ch = 126, gap = 20, x0 = (W - (cw * 4 + gap * 3)) / 2, cy = 120;
  MAPS.forEach((mm, i) => {
    const sel = i === mapIdx;
    const x = x0 + i * (cw + gap), y = cy + (sel ? -6 + Math.sin(time * 4) * 2 : 0);
    ctx.drawImage(mm.bg, x, y, cw, ch);
    ctx.drawImage(mm.layer, x, y, cw, ch);
    if (!sel) { ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(x, y, cw, ch); }
    ctx.strokeStyle = sel ? '#ffffff' : 'rgba(255,255,255,0.25)'; ctx.lineWidth = sel ? 4 : 2;
    ctx.strokeRect(x, y, cw, ch);
    txt(mm.name.toUpperCase(), x + cw / 2, cy + ch + 24, 17, sel ? '#ffffff' : '#8890a4');
    txt(mm.desc, x + cw / 2, cy + ch + 42, 11, sel ? '#cfd6e6' : '#6a7186');
  });
  txt('A/D hoac ◄ ►  để chọn map (ai cũng đớc chọn)', W / 2, cy + ch + 66, 12, '#8890a4');

  const slots = (snap && snap.slots) || [];
  const panelX = 60, panelY = 300, panelW = W - 120, panelH = 210;
  ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fillRect(panelX, panelY, panelW, panelH);
  txt(`NGƯỜI CHƠI ĐÃ VÀO (${slots.length})`, panelX + panelW / 2, panelY + 24, 16, '#ffffff');
  const cols = 2, rowH = 30, colW = panelW / 2;
  slots.forEach((s, i) => {
    const col = i % cols, row = Math.floor(i / cols);
    const x = panelX + 20 + col * colW, y = panelY + 46 + row * rowH;
    if (y > panelY + panelH - 20) return;
    const isMe = s.id === myId;
    ctx.fillStyle = s.color; ctx.fillRect(x, y - 11, 10, 10);
    txt(s.name + (isMe ? ' (bạn)' : ''), x + 16, y - 2, 14, isMe ? '#ffffff' : '#cfd6e6', 'left');
    txt(UTILS[s.util].name, x + colW - 70, y - 2, 12, UTILS[s.util].color, 'left');
    if (s.wins) txt('★'.repeat(Math.min(s.wins, 5)), x + colW - 18, y - 2, 11, '#ffd84a', 'left');
  });
  if (!slots.length) txt('...', panelX + panelW / 2, panelY + 60, 14, '#6a7186');

  txt('DI CHUYỂN A/D    NHẢY W    BẮN giự S (auto-aim)    KỸ NĂNG nhấn F  (giự 2s để nạp đạn)', W / 2, panelY + panelH + 28, 13, '#e6e9f2');
  txt('Nhấn F ở màn hình này để đổi kỹ năng của bạn', W / 2, panelY + panelH + 48, 12, '#8890a4');
  if (Math.floor(time * 2) % 2 === 0)
    txt('ENTER: BẮT ĐẦU TRẮN', W / 2, panelY + panelH + 76, 22, '#ffffff');
}

// =====================================================================
//  NETWORKING
// =====================================================================
const socket = io();
let joined = false, myId = null, myRoomCode = null;
let latest = { state: 'MENU', mapIdx: 0, slots: [], players: [], bullets: [], crates: [], shields: [], countdown: 0, bannerT: 0, shake: 0, roundNum: 0, winner: null };
let snapAt = performance.now();

const joinOverlay = document.getElementById('joinOverlay');
const nameInput = document.getElementById('nameInput');
const codeInput = document.getElementById('codeInput');
const createBtn = document.getElementById('createBtn');
const joinBtn = document.getElementById('joinBtn');
const joinErr = document.getElementById('joinErr');
const connStatus = document.getElementById('connStatus');
const roomBadge = document.getElementById('roomBadge');
const tabCreate = document.getElementById('tabCreate');
const tabJoin = document.getElementById('tabJoin');
const paneCreate = document.getElementById('paneCreate');
const paneJoin = document.getElementById('paneJoin');

let activeTab = 'create';
function setTab(t) {
  activeTab = t;
  tabCreate.classList.toggle('active', t === 'create');
  tabJoin.classList.toggle('active', t === 'join');
  paneCreate.classList.toggle('active', t === 'create');
  paneJoin.classList.toggle('active', t === 'join');
  joinErr.textContent = '';
}
tabCreate.onclick = () => setTab('create');
tabJoin.onclick = () => setTab('join');

function doCreate() {
  joinErr.textContent = '';
  socket.emit('createRoom', { name: nameInput.value.trim() });
}
function doJoin() {
  const code = codeInput.value.trim();
  joinErr.textContent = '';
  if (!code) { joinErr.textContent = 'Nhập mã phòng.'; return; }
  socket.emit('joinRoom', { name: nameInput.value.trim(), code });
}
createBtn.onclick = doCreate;
joinBtn.onclick = doJoin;
nameInput.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); if (activeTab === 'create') doCreate(); else doJoin(); } });
codeInput.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); doJoin(); } });
nameInput.focus();

roomBadge.onclick = () => {
  if (!myRoomCode) return;
  navigator.clipboard && navigator.clipboard.writeText(myRoomCode).catch(() => {});
  roomBadge.textContent = 'Đã copy: ' + myRoomCode;
  setTimeout(() => { roomBadge.textContent = 'Phòng: ' + myRoomCode + ' (bấm để copy)'; }, 1200);
};

socket.on('connect', () => { connStatus.textContent = 'online'; });
socket.on('disconnect', () => {
  connStatus.textContent = 'mất kết nối - đang thử lại...';
  joined = false;
});
socket.on('connect_error', () => { connStatus.textContent = 'lỗi kết nối'; });
socket.on('joinError', msg => { joinErr.textContent = msg; });
socket.on('joined', data => {
  myId = data.id; myRoomCode = data.roomCode; joined = true;
  joinOverlay.style.display = 'none';
  roomBadge.style.display = 'block';
  roomBadge.textContent = 'Phòng: ' + myRoomCode + ' (bấm để copy)';
});
socket.on('lobby', d => { latest.slots = d.slots; latest.mapIdx = d.mapIdx; latest.state = d.state; });
socket.on('state', d => {
  latest = d; snapAt = performance.now();
  for (const ev of d.events) applyEvent(ev);
});

// =====================================================================
//  INPUT
// =====================================================================
const MOVE_LEFT = new Set(['KeyA', 'ArrowLeft']);
const MOVE_RIGHT = new Set(['KeyD', 'ArrowRight']);
const JUMP_KEYS = new Set(['KeyW', 'ArrowUp', 'Space']);
const SHOOT_KEYS = new Set(['KeyS', 'ArrowDown']);
const UTIL_KEYS_LOCAL = new Set(['KeyF']);
const PREVENT = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);

const input = { left: false, right: false, down: false, jumpHeld: false };
function sendInput() { if (joined) socket.emit('input', input); }

window.addEventListener('keydown', e => {
  if (!joined || document.activeElement === nameInput) return;
  if (PREVENT.has(e.code)) e.preventDefault();
  const st = latest.state;
  if (MOVE_LEFT.has(e.code)) { input.left = true; sendInput(); if (st === 'MENU' && !e.repeat) socket.emit('selectMap', -1); }
  if (MOVE_RIGHT.has(e.code)) { input.right = true; sendInput(); if (st === 'MENU' && !e.repeat) socket.emit('selectMap', 1); }
  if (JUMP_KEYS.has(e.code)) { input.jumpHeld = true; sendInput(); if (!e.repeat) socket.emit('jump'); }
  if (SHOOT_KEYS.has(e.code)) { input.down = true; sendInput(); }
  if (UTIL_KEYS_LOCAL.has(e.code) && !e.repeat) {
    if (st === 'MENU') socket.emit('selectUtil');
    else socket.emit('utilDown');
  }
  if (!e.repeat) {
    if (e.code === 'Escape') socket.emit('toMenu');
    else if (e.code === 'Enter' || e.code === 'NumpadEnter') {
      if (st === 'MENU') socket.emit('startMatch');
      else if (st === 'ROUND_OVER') socket.emit('nextRound');
    }
  }
});
window.addEventListener('keyup', e => {
  if (!joined) return;
  const st = latest.state;
  if (MOVE_LEFT.has(e.code)) { input.left = false; sendInput(); }
  if (MOVE_RIGHT.has(e.code)) { input.right = false; sendInput(); }
  if (JUMP_KEYS.has(e.code)) { input.jumpHeld = false; sendInput(); }
  if (SHOOT_KEYS.has(e.code)) { input.down = false; sendInput(); }
  if (UTIL_KEYS_LOCAL.has(e.code) && st !== 'MENU') socket.emit('utilUp');
});
window.addEventListener('blur', () => {
  input.left = input.right = input.down = input.jumpHeld = false;
  sendInput();
});

// =====================================================================
//  MAIN LOOP
// =====================================================================
let time = 0, lastFrame = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  time += dt;
  updateParticles(dt);

  const dtSince = Math.min(0.12, (now - snapAt) / 1000);
  const renderPlayers = (latest.players || []).map(p => ({ ...p, x: p.x + p.vx * dtSince, y: p.y + p.vy * dtSince }));
  const renderBullets = (latest.bullets || []).map(b => ({ ...b, x: b.x + b.vx * dtSince, y: b.y + b.vy * dtSince }));
  const renderCrates = latest.crates || [];
  const renderShields = latest.shields || [];

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  if (!joined || latest.state === 'MENU') {
    renderMenu(latest, time, myId);
  } else {
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    ctx.save();
    if (latest.shake > 0) ctx.translate(rand(-latest.shake, latest.shake) * 0.5, rand(-latest.shake, latest.shake) * 0.5);
    const map = MAPS[latest.mapIdx];
    ctx.drawImage(map.bg, 0, 0);
    drawSkyFx(map, time);
    ctx.drawImage(map.layer, 0, 0);
    for (const c of renderCrates) drawCrate(c, time);
    drawShields(renderShields, time);
    renderPlayers.forEach((p, idx) => drawPlayer(p, idx, time, myId));
    drawBullets(renderBullets);
    drawParticles();
    ctx.restore();
    drawHUD(renderPlayers, myId, latest);

    if (latest.countdown > 0 && latest.state === 'PLAYING') {
      const n = Math.ceil(latest.countdown), f = latest.countdown - Math.floor(latest.countdown);
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = Math.min(1, f * 3 + 0.2);
      txt(String(n), W / 2, H / 2 + 30, Math.round(90 + f * 60), ['#4dff88', '#ffd84a', '#ff5a5a'][n - 1] || '#ffffff');
      ctx.globalAlpha = 1;
      txt('GET READY', W / 2, H / 2 - 70, 22, '#e6e9f2');
    }
    if (latest.bannerT > 0 && latest.state === 'PLAYING') {
      const t = latest.bannerT / 0.9;
      ctx.globalAlpha = Math.min(1, t * 3);
      txt('FIGHT!', W / 2, H / 2, Math.round(64 + (1 - t) * 30), '#ffffff');
      ctx.globalAlpha = 1;
    }
    if (latest.state === 'ROUND_OVER') {
      ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(0, 0, W, H);
      const winnerP = latest.winner ? (latest.players || []).find(p => p.id === latest.winner) : null;
      txt(winnerP ? `${winnerP.name} WINS!` : 'DRAW!', W / 2, H / 2 - 20, 60, winnerP ? winnerP.color : '#ffffff');
      const ps = latest.players || [];
      ps.forEach((p, i) => txt(`${p.name}: ${p.wins || 0}`, W / 2 + (i - (ps.length - 1) / 2) * 160, H / 2 + 30, 20, p.color));
      txt('ENTER: VÒNG TIếP      ESC: VỀ SẢNH CHỜ', W / 2, H / 2 + 80, 15, '#dddddd');
    }
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
