'use strict';
// =====================================================================
//  PIXEL BRAWL - online client
//  - Own player: predicted locally every 120 Hz step (zero input lag),
//    reconciled against the server's acknowledged input sequence.
//  - Everyone else: interpolated ~100 ms behind the server for smoothness.
//  Rendering is the original game's code.
// =====================================================================
const PBW = window.PB;
const { W, H, TILE, COLS, ROWS, PW, PH, MAX_HP, STEP, GUNS, UTILS, UTIL_KEYS, THEMES, MAPS, COLORS, ACCESSORIES, ACC_NAMES,
  TAP_MAX, RELOAD_HOLD, LOW_AMMO, JUMP_BUFFER, IN, MAX_ROOM_PLAYERS, MODES, MODE_KEYS, TEAMS, PICKUPS, MAX_ARMOR } = PBW;
const { clamp, rand, rng, tileAt, angLerp } = PBW;

const canvas = document.getElementById('game');
let ctx = canvas.getContext('2d'); // swapped briefly to draw character silhouettes off-screen
let time = 0;

// =====================================================================
//  COLOUR UTILS
// =====================================================================
function rgb(c, j = 0) { return `rgb(${clamp(c[0] + j, 0, 255) | 0},${clamp(c[1] + j, 0, 255) | 0},${clamp(c[2] + j, 0, 255) | 0})`; }
function hexArr(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
const shadeCache = {};
function shade(hex, j) { const k = hex + j; return shadeCache[k] || (shadeCache[k] = rgb(hexArr(hex), j)); }
function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

// =====================================================================
//  PROCEDURAL TEXTURES (unchanged from the original)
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
  } else if (th.deco === 'snowpeaks') {
    for (let i = 0; i < 9; i++) { // jagged peaks with snow caps
      const cx = -80 + i * 170 + R() * 60, hgt = 180 + R() * 170, base = H * 0.66, half = 120 + R() * 80;
      g.fillStyle = far; g.beginPath(); g.moveTo(cx - half, base); g.lineTo(cx, base - hgt); g.lineTo(cx + half, base); g.closePath(); g.fill();
      g.fillStyle = rgb(th.far, -18); g.beginPath(); g.moveTo(cx, base - hgt); g.lineTo(cx + half, base); g.lineTo(cx + half * 0.3, base); g.closePath(); g.fill();
      const k = 0.3;
      g.fillStyle = '#f6fbff'; g.beginPath(); g.moveTo(cx - half * k, base - hgt * (1 - k)); g.lineTo(cx, base - hgt);
      g.lineTo(cx + half * k, base - hgt * (1 - k)); g.lineTo(cx + half * k * 0.4, base - hgt * (1 - k) + 10); g.lineTo(cx - half * k * 0.2, base - hgt * (1 - k) + 6); g.closePath(); g.fill();
    }
    ridge(H * 0.72, 22, near, 20);
    for (let i = 0; i < 34; i++) { // snowy pines
      const x = R() * W, y = H * 0.74 + R() * 50, h = 24 + R() * 26;
      g.fillStyle = '#4a6a78'; g.beginPath(); g.moveTo(x, y - h); g.lineTo(x - 9, y); g.lineTo(x + 9, y); g.closePath(); g.fill();
      g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(x, y - h); g.lineTo(x - 4, y - h + 9); g.lineTo(x + 4, y - h + 9); g.closePath(); g.fill();
    }
  } else if (th.deco === 'volcano') {
    ridge(H * 0.55, 40, far, 18);
    const vx = W * 0.64, vy = H * 0.3; // volcano cone with a glowing crater
    g.fillStyle = rgb(th.near, 8); g.beginPath(); g.moveTo(vx - 360, H * 0.8); g.lineTo(vx - 60, vy); g.lineTo(vx + 60, vy); g.lineTo(vx + 380, H * 0.8); g.closePath(); g.fill();
    const cg = g.createRadialGradient(vx, vy, 4, vx, vy, 160);
    cg.addColorStop(0, 'rgba(255,170,60,0.9)'); cg.addColorStop(0.3, 'rgba(255,80,20,0.45)'); cg.addColorStop(1, 'rgba(255,40,0,0)');
    g.fillStyle = cg; g.fillRect(vx - 170, vy - 170, 340, 340);
    g.fillStyle = '#ff7a20';
    for (let i = 0; i < 5; i++) { const lx = vx - 40 + R() * 80; g.fillRect(lx, vy, 3, 40 + R() * 120); }
    ridge(H * 0.78, 18, near, 24);
    const lg = g.createLinearGradient(0, H * 0.82, 0, H); // lava sea
    lg.addColorStop(0, 'rgba(255,90,20,0)'); lg.addColorStop(0.35, '#ff5a14'); lg.addColorStop(1, '#ffc23a');
    g.fillStyle = lg; g.fillRect(0, H * 0.82, W, H * 0.18);
    g.fillStyle = 'rgba(255,230,140,0.7)';
    for (let i = 0; i < 40; i++) g.fillRect(R() * W, H * 0.9 + R() * H * 0.08, 10 + R() * 30, 2);
  } else if (th.deco === 'dunes') {
    for (let i = 0; i < 3; i++) { // far pyramids
      const px = 180 + i * 420 + R() * 80, ph = 120 + R() * 90, base = H * 0.66;
      g.fillStyle = far; g.beginPath(); g.moveTo(px - ph * 1.3, base); g.lineTo(px, base - ph); g.lineTo(px + ph * 1.3, base); g.closePath(); g.fill();
      g.fillStyle = rgb(th.far, -26); g.beginPath(); g.moveTo(px, base - ph); g.lineTo(px + ph * 1.3, base); g.lineTo(px + ph * 0.2, base); g.closePath(); g.fill();
    }
    for (let layer = 0; layer < 3; layer++) { // rolling dunes
      const base = H * (0.66 + layer * 0.09), amp = 26 - layer * 5, ph = R() * 6;
      g.fillStyle = rgb(th.near, 14 - layer * 12); g.beginPath(); g.moveTo(0, H);
      for (let x = 0; x <= W; x += 16) g.lineTo(x, base + Math.sin(x / (160 + layer * 60) + ph) * amp);
      g.lineTo(W, H); g.closePath(); g.fill();
    }
    g.fillStyle = '#5a7a3a';
    for (let i = 0; i < 7; i++) { const x = R() * W, y = H * 0.8 + R() * 60; g.fillRect(x, y - 30, 6, 30); g.fillRect(x - 8, y - 22, 8, 4); g.fillRect(x - 8, y - 30, 4, 8); g.fillRect(x + 6, y - 18, 7, 4); g.fillRect(x + 10, y - 26, 4, 8); }
  } else if (th.deco === 'synth') {
    const sx = W / 2, sy = H * 0.5, sr = 150; // striped synthwave sun
    const sg = g.createLinearGradient(0, sy - sr, 0, sy + sr);
    sg.addColorStop(0, '#ffe45c'); sg.addColorStop(0.5, '#ff6ab0'); sg.addColorStop(1, '#a23cff');
    g.fillStyle = sg; g.beginPath(); g.arc(sx, sy, sr, 0, Math.PI * 2); g.fill();
    g.fillStyle = th.skyBot;
    for (let i = 0; i < 7; i++) { const y = sy + 10 + i * 18; g.fillRect(sx - sr, y, sr * 2, 3 + i * 1.6); }
    const hz = H * 0.62;
    g.fillStyle = '#12052a'; g.fillRect(0, hz, W, H - hz);
    g.strokeStyle = 'rgba(255,60,200,0.55)'; g.lineWidth = 2;
    for (let i = 0; i < 14; i++) { const y = hz + Math.pow(i / 13, 2) * (H - hz); g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    for (let i = -16; i <= 16; i++) { g.beginPath(); g.moveTo(sx + i * 22, hz); g.lineTo(sx + i * 150, H); g.stroke(); }
    g.fillStyle = 'rgba(255,60,200,0.25)'; g.fillRect(0, hz - 2, W, 3);
  }
  const vg = g.createRadialGradient(W / 2, H / 2, H * 0.4, W / 2, H / 2, W * 0.75);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.35)');
  g.fillStyle = vg; g.fillRect(0, 0, W, H);
  return c;
}
function makeFx(th, seed) {
  const R = rng(seed), fx = { stars: [], clouds: [], snow: [], embers: [], lava: th.deco === 'volcano' };
  for (let i = 0; i < (th.snow || 0); i++) fx.snow.push({ x: R() * W, y: R() * H, v: 30 + R() * 50, s: R() < 0.3 ? 3 : 2, ph: R() * 6 });
  for (let i = 0; i < (th.embers || 0); i++) fx.embers.push({ x: R() * W, y: R() * H, v: 30 + R() * 70, s: R() < 0.3 ? 3 : 2, ph: R() * 6 });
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
      if (m.padSet && m.padSet.has(r * COLS + cc)) { // jump pad: spring + glowing plate
        g.fillStyle = '#2a2e3c'; g.fillRect(x + 3, y - 7, 26, 7);
        g.strokeStyle = '#9aa0ac'; g.lineWidth = 2; g.beginPath();
        for (let i = 0; i <= 4; i++) g.lineTo(x + 8 + i * 4, y - (i % 2 ? 2 : 6));
        g.stroke();
        g.fillStyle = '#4dff88'; g.fillRect(x + 1, y - 10, 30, 4); g.fillStyle = '#b8ffd0'; g.fillRect(x + 1, y - 10, 30, 1);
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
  m.thumb = mk(172, 94);
  const tg = m.thumb.getContext('2d');
  tg.drawImage(m.bg, 0, 0, 172, 94); tg.drawImage(m.layer, 0, 0, 172, 94);
});

function drawSkyFx(m) {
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
  for (const f of m.fx.snow) {
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect((f.x + Math.sin(time * 1.3 + f.ph) * 14 + W) % W, (f.y + time * f.v) % H, f.s, f.s);
  }
  for (const f of m.fx.embers) {
    const y = H - ((f.y + time * f.v) % H);
    ctx.globalAlpha = 0.4 + 0.5 * Math.abs(Math.sin(time * 4 + f.ph)) * (y / H);
    ctx.fillStyle = Math.sin(time * 3 + f.ph) > 0 ? '#ffb040' : '#ff6020';
    ctx.fillRect(f.x + Math.sin(time + f.ph) * 10, y, f.s, f.s);
  }
  if (m.fx.lava) { // the lava sea breathes
    ctx.globalAlpha = 0.18 + 0.1 * Math.sin(time * 2);
    ctx.fillStyle = '#ff7a20'; ctx.fillRect(0, H - 90, W, 90);
  }
  ctx.globalAlpha = 1;
}

// =====================================================================
//  PARTICLES - same as the original, spawned from server fx events
// =====================================================================
let particles = [];
function addP(o) {
  if (particles.length > 1800) return;
  const q = Object.assign({ vx: 0, vy: 0, grav: 0, fr: 0, size: 3, life: 0.5, type: 'sq', color: '#fff', shrink: false }, o);
  q.max = q.life;
  particles.push(q);
}
function dustColor() { return THEMES[MAPS[newest ? newest.mapIdx : lobby.mapIdx].theme].dust; }
function dust(x, y, n) {
  const col = dustColor();
  for (let i = 0; i < n; i++)
    addP({ x: x + rand(-8, 8), y: y - rand(0, 4), vx: rand(-70, 70), vy: rand(-90, -10), grav: 150, fr: 3, life: rand(0.25, 0.45), size: rand(3, 5), color: col, shrink: true });
}
function sparks(x, y, col, n) {
  for (let i = 0; i < n; i++)
    addP({ x, y, vx: rand(-220, 220), vy: rand(-260, 60), grav: 900, fr: 1, life: rand(0.15, 0.35), size: rand(2, 3), color: col, shrink: true });
}
function puff(x, y, col) {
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
// Sound for a game event (the same events that spawn particles).
function sfxFor(ev) {
  if (!Audio8.ready) return;
  const own = ev.pid != null && ev.pid === myPid;
  const pan = ev.x != null ? (ev.x / W * 2 - 1) * 0.7 : 0, v = own ? 1 : 0.7;
  switch (ev.t) {
    case 'fire': Audio8.play('', { gun: ev.gun, pan, vol: v, throttle: ev.gun === 'minigun' || ev.gun === 'smg' ? 0.035 : 0, key: 'g' + ev.pid }); break;
    case 'flame': Audio8.play('flame', { pan, vol: v, throttle: 0.09, key: 'fl' + ev.pid }); break;
    case 'explode': Audio8.play('explode', { pan }); break;
    case 'kill': Audio8.play(ev.v === myPid ? 'myDeath' : 'ko', { pan }); break;
    case 'dust': if (ev.n === 6) Audio8.play('jump', { pan, vol: own ? 1 : 0.5 }); else if (ev.n === 5 && own) Audio8.play('land', { pan }); break;
    case 'jring': Audio8.play('jump2', { pan, vol: own ? 1 : 0.5 }); break;
    case 'sparks':
      if (ev.col === '#ffffff') Audio8.play('hit', { pan, throttle: 0.04, key: 'hit' });
      else if (ev.col === UTILS.shield.color) Audio8.play('shieldHit', { pan, throttle: 0.05, key: 'sh' });
      else Audio8.play('ricochet', { pan, throttle: 0.06, key: 'ric' });
      break;
    case 'util': Audio8.play(ev.u, { pan, vol: own ? 1 : 0.75 }); break;
    case 'text': if (own && (ev.s === 'ACTIVE' || /^\d+s$/.test(ev.s))) Audio8.play('noUtil'); break;
    case 'pickup': Audio8.play('pickup', { pan, vol: own ? 1 : 0.6 }); break;
    case 'crate': Audio8.play('crate', { pan }); break;
    case 'jet': Audio8.play('jet', { pan, vol: own ? 1 : 0.6, throttle: 0.07, key: 'jet' + ev.pid }); break;
    case 'pk': Audio8.play('pk', { pan, vol: own ? 1 : 0.6 }); break;
    case 'pad': Audio8.play('pad', { pan, vol: own ? 1 : 0.6, throttle: 0.1, key: 'pad' + ev.pid }); break;
    case 'tp': Audio8.play('tp', { pan, vol: own ? 1 : 0.6, throttle: 0.2, key: 'tp' + ev.pid }); break;
    case 'frost': Audio8.play('frost', { pan, throttle: 0.08, key: 'frost' }); break;
    case 'catch': if (own) Audio8.play('catch', { pan }); break;
  }
}

function applyEvent(ev, dx = 0, dy = 0) {
  sfxFor(ev);
  switch (ev.t) {
    case 'dust': dust(ev.x, ev.y, ev.n); break;
    case 'jring': addP({ type: 'ring', x: ev.x, y: ev.y, r0: 4, r1: 22, life: 0.25, color: '#ffffff' }); break;
    case 'sparks': sparks(ev.x, ev.y, ev.col, ev.n); break;
    case 'puff': puff(ev.x, ev.y, ev.color); break;
    case 'mote': addP({ x: ev.x, y: ev.y, vy: rand(-80, -40), life: rand(0.3, 0.6), size: 3, color: '#ff5a5a', shrink: true }); break;
    case 'heal': addP({ type: 'text', x: ev.x, y: ev.y, vy: -45, life: 0.6, text: '+', color: '#6dff8a', size: 14 }); break;
    case 'dash': addP({ type: 'ghost', x: ev.x, y: ev.y, life: 0.22, color: '#9dfcff' }); break;
    case 'jet':
      addP({ x: ev.x + rand(-4, 4), y: ev.y, vx: rand(-30, 30), vy: rand(160, 260), life: rand(0.15, 0.3), size: rand(3, 5), color: Math.random() < 0.5 ? '#ffb347' : '#ff6a20', shrink: true });
      if (Math.random() < 0.3) addP({ type: 'smoke', x: ev.x, y: ev.y + 6, vx: rand(-20, 20), vy: rand(40, 80), size: rand(3, 5), life: rand(0.3, 0.5), color: '#999' });
      break;
    case 'text': addP({ type: 'text', x: ev.x, y: ev.y, vy: ev.vy, life: ev.life, text: ev.s, color: ev.color, size: ev.size }); break;
    case 'ring': addP({ type: 'ring', x: ev.x, y: ev.y, r0: ev.r0, r1: ev.r1, life: ev.life, color: ev.color }); break;
    case 'fire': {
      const g = GUNS[ev.gun], mx = ev.x + dx, my = ev.y + dy, ang = ev.ang;
      addP({ type: 'flash', x: mx, y: my, size: (g.pellets > 1 || g.splash || g.beam) ? 22 : 14, life: 0.06, color: g.color });
      for (let i = 0; i < 3; i++)
        addP({ x: mx, y: my, vx: Math.cos(ang) * rand(60, 160) + rand(-40, 40), vy: Math.sin(ang) * rand(60, 160) + rand(-40, 40), life: rand(0.1, 0.2), size: 3, color: g.color, shrink: true });
      if (!g.splash && !g.beam)
        addP({ x: ev.px + dx + Math.cos(ang) * 6, y: ev.py + dy - 2, vx: -ev.facing * rand(40, 90), vy: rand(-220, -140), grav: 1200, life: 0.6, size: 2, color: '#e8c25a' });
      break;
    }
    case 'kill': {
      addP({ type: 'ring', x: ev.x, y: ev.y, r0: 8, r1: 70, life: 0.5, color: ev.color });
      for (let i = 0; i < 34; i++)
        addP({ x: ev.x, y: ev.y, vx: rand(-380, 380), vy: rand(-520, 120), grav: 1100, fr: 0.6, life: rand(0.6, 1.1), size: rand(3, 6), color: i % 3 ? ev.color : ev.dark });
      addP({ type: 'text', x: ev.x, y: ev.y - 30, vy: -40, life: 1.2, text: 'K.O.', color: '#ffffff', size: 26 });
      if (ev.v != null) { killFeed.unshift({ v: ev.v, by: ev.by, g: ev.g, fell: ev.fell, t: time }); if (killFeed.length > 5) killFeed.pop(); }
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
    case 'smoke': addP({ type: 'smoke', x: ev.x, y: ev.y, vx: rand(-20, 20), vy: rand(-30, 0), size: rand(3, 6), life: rand(0.3, 0.6), color: '#bbbbbb' }); break;
    case 'dot': addP({ x: ev.x, y: ev.y, life: 0.15, size: 3, color: ev.color, shrink: true }); break;
    case 'beam': addP({ type: 'beam', x: 0, y: 0, pts: ev.pts, life: 0.3, color: ev.color }); break;
    case 'pk': {
      const P = PICKUPS[ev.kind];
      addP({ type: 'ring', x: ev.x, y: ev.y, r0: 6, r1: 40, life: 0.35, color: P.color });
      for (let i = 0; i < 12; i++) addP({ x: ev.x, y: ev.y, vx: rand(-160, 160), vy: rand(-220, 40), grav: 500, life: rand(0.3, 0.6), size: 3, color: P.color, shrink: true });
      addP({ type: 'text', x: ev.x, y: ev.y - 22, vy: -50, life: 0.9, text: P.name, color: P.color, size: 14 });
      break;
    }
    case 'pad':
      addP({ type: 'ring', x: ev.x, y: ev.y - 6, r0: 4, r1: 30, life: 0.3, color: '#4dff88' });
      for (let i = 0; i < 6; i++) addP({ x: ev.x + rand(-12, 12), y: ev.y - 6, vx: rand(-40, 40), vy: rand(-260, -120), life: 0.35, size: 3, color: '#b8ffd0', shrink: true });
      break;
    case 'tp':
      addP({ type: 'ring', x: ev.x, y: ev.y, r0: 30, r1: 4, life: 0.3, color: ev.color });
      for (let i = 0; i < 14; i++) { const a = rand(0, Math.PI * 2); addP({ x: ev.x + Math.cos(a) * 18, y: ev.y + Math.sin(a) * 24, vx: Math.cos(a) * 90, vy: Math.sin(a) * 90, life: 0.4, size: 3, color: ev.color, shrink: true }); }
      break;
    case 'frost':
      for (let i = 0; i < 5; i++) addP({ x: ev.x, y: ev.y, vx: rand(-90, 90), vy: rand(-90, 60), life: rand(0.2, 0.4), size: rand(2, 4), color: i % 2 ? '#9ef0ff' : '#ffffff', shrink: true });
      break;
    case 'catch': sparks(ev.x, ev.y, '#ffb84d', 5); break;
  }
}

// =====================================================================
//  RENDERING
// =====================================================================
function txt(s, x, y, size, color, align = 'center') {
  ctx.font = `bold ${size}px "Courier New", monospace`;
  ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
  ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(3, size / 6); ctx.strokeStyle = 'rgba(0,0,0,0.85)';
  ctx.strokeText(s, x, y);
  ctx.fillStyle = color; ctx.fillText(s, x, y);
}

function drawGunShape(key, loaded, spin = 0) {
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
    case 'frost':
      F(-6, -2, 7, 5, '#2b3a4a'); F(1, -4, 18, 7, '#3d5a73'); F(1, -4, 18, 2, '#5f87a8'); F(19, -2, 7, 3, '#20303c');
      F(4, -1, 14, 1, loaded ? '#9ef0ff' : '#2a4a55'); F(8, 3, 4, 6, '#20303c'); F(25, -3, 2, 5, '#9ef0ff'); break;
    case 'boomerang':
      if (loaded) { F(4, -9, 4, 10, '#ffb84d'); F(4, -2, 12, 4, '#ffb84d'); F(5, -8, 1, 8, '#a8641f'); }
      F(2, 1, 4, 6, '#6a3f1f'); break;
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

// ---- character sprite (original pixel art) + accessories ----
const HIDES_ANTENNA = new Set(['cap', 'crown', 'tophat', 'bunny', 'mohawk', 'party', 'catears']);
function drawAccessory(acc, b, R, color) {
  switch (acc) {
    case 'cap':
      R(2, -1 + b, 7, 2, '#2f6fe0'); R(2, -1 + b, 7, 1, '#5a90ff'); R(8, 0 + b, 3, 1, '#1d4aa8'); R(5, -2 + b, 1, 1, '#ffffff'); break;
    case 'crown':
      R(2, -1 + b, 7, 2, '#ffd84a'); R(2, 0 + b, 7, 1, '#c8a020');
      R(2, -3 + b, 1, 2, '#ffd84a'); R(5, -3 + b, 1, 2, '#ffd84a'); R(8, -3 + b, 1, 2, '#ffd84a');
      R(3, -1 + b, 1, 1, '#ff3b5c'); R(5, -1 + b, 1, 1, '#4d9bff'); R(7, -1 + b, 1, 1, '#4dff88'); break;
    case 'tophat':
      R(1, -1 + b, 9, 1, '#15151c'); R(3, -6 + b, 5, 5, '#1e1e28'); R(3, -2 + b, 5, 1, '#c8303a'); R(4, -6 + b, 1, 4, '#3a3a48'); break;
    case 'horns':
      R(2, -1 + b, 1, 1, '#c62828'); R(1, -2 + b, 1, 1, '#c62828'); R(1, -3 + b, 1, 1, '#ff6a6a');
      R(8, -1 + b, 1, 1, '#c62828'); R(9, -2 + b, 1, 1, '#c62828'); R(9, -3 + b, 1, 1, '#ff6a6a'); break;
    case 'headband':
      R(2, 1 + b, 7, 1, '#e03030'); R(0, 1 + b, 2, 1, '#e03030'); R(-1, 2 + b, 2, 1, '#c02020'); R(-2, 3 + b, 1, 1, '#c02020'); break;
    case 'halo':
      R(3, -4 + b, 5, 1, '#ffe680'); R(2, -3 + b, 1, 1, '#ffe680'); R(8, -3 + b, 1, 1, '#ffe680'); R(3, -2 + b, 5, 1, '#fff3b0'); break;
    case 'bunny':
      R(3, -5 + b, 2, 5, '#f4f4f8'); R(6, -6 + b, 2, 6, '#f4f4f8'); R(3, -4 + b, 1, 3, '#ffa8cc'); R(6, -5 + b, 1, 4, '#ffa8cc'); break;
    case 'mohawk':
      R(2, -1 + b, 1, 1, '#ff3bd0'); R(3, -2 + b, 1, 2, '#ff3bd0'); R(4, -3 + b, 1, 3, '#ff6ae0');
      R(5, -3 + b, 1, 3, '#ff3bd0'); R(6, -2 + b, 1, 2, '#ff6ae0'); R(7, -1 + b, 1, 1, '#ff3bd0'); break;
    case 'party':
      R(3, -1 + b, 5, 1, '#4dd8ff'); R(4, -2 + b, 3, 1, '#ff6ac8'); R(4, -3 + b, 3, 1, '#4dd8ff');
      R(5, -4 + b, 1, 1, '#ff6ac8'); R(5, -5 + b, 1, 1, '#ffd84a'); break;
    case 'catears':
      R(2, -1 + b, 2, 1, color); R(2, -2 + b, 1, 1, color); R(7, -1 + b, 2, 1, color); R(8, -2 + b, 1, 1, color);
      R(3, -1 + b, 1, 1, '#ffb0c8'); R(7, -1 + b, 1, 1, '#ffb0c8'); break;
    case 'shades':
      R(4, 2 + b, 5, 2, '#0b0b10'); R(8, 2 + b, 1, 1, '#9aa0ac'); R(2, 2 + b, 2, 1, '#0b0b10'); break;
  }
}
// Draws the body in sprite space (ctx already translated so the sprite's top-left is 0,0).
function drawBody(info, bob, white, air, moving, vy, runPhase) {
  const R = (x, y, w, h, c) => { ctx.fillStyle = white ? '#ffffff' : c; ctx.fillRect(x * 2, y * 2, w * 2, h * 2); };
  let lA = 0, lB = 0, uA = 0, uB = 0;
  if (air) { if (vy < 0) { lA = 1; uA = 2; lB = -1; } else { lA = 1; lB = -1; } }
  else if (moving) { const s = Math.sin(runPhase); lA = Math.round(s * 2); lB = -lA; uA = s > 0.3 ? 1 : 0; uB = s < -0.3 ? 1 : 0; }
  const pants = '#2e3248', boot = '#15161c', color = info.color, dark = info.dark;
  R(3 + lB, 14, 2, 5 - uB, shade(pants, -15)); R(3 + lB, 19 - uB, 3, 1, boot);
  R(1, 8 + bob, 2, 4, shade(dark, -25));
  R(2, 7 + bob, 7, 6, dark); R(3, 8 + bob, 2, 3, shade(dark, 30));
  R(6 + lA, 14, 2, 5 - uA, pants); R(6 + lA, 19 - uA, 3, 1, boot);
  R(2, 13, 7, 1, '#222222'); R(5, 13, 1, 1, '#d8b04a');
  R(3, 0 + bob, 5, 1, color); R(2, 1 + bob, 7, 5, color);
  R(3, 1 + bob, 2, 1, shade(color, 45)); R(3, 6 + bob, 5, 1, shade(color, -35));
  if (!HIDES_ANTENNA.has(info.acc)) R(3, -1 + bob, 1, 1, shade(color, 45));
  R(5, 2 + bob, 4, 3, '#151a2a'); R(7, 2 + bob, 1, 1, '#bbffff'); R(6, 3 + bob, 1, 1, '#5588aa');
  drawAccessory(info.acc, bob, R, color);
}

const pivot = p => ({ x: p.x + PW / 2, y: p.y + 18 });

function drawPlayer(p, idx, info, isMe) {
  if (!p.alive) return;
  const cx = p.x + PW / 2, cy = p.y + PH / 2;
  if (isMe) { // ground ring so you can always spot yourself
    ctx.globalAlpha = 0.5 + 0.2 * Math.sin(time * 6);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(cx, p.y + PH + 1, 17, 5, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  const blink = p.invuln > 0 && p.invuln < 1 && Math.floor(time * 20) % 2 === 0;
  const cloaked = p.util === 'cloak' && p.utilT > 0;
  // cloaked: you see yourself ghosted, everyone else only sees a faint shimmer
  const bodyA = cloaked ? (isMe ? 0.4 : 0.06 + 0.05 * Math.abs(Math.sin(time * 5))) : 1;
  ctx.globalAlpha = (blink ? 0.4 : 1) * bodyA;
  const white = p.flash > 0;
  const air = !p.onGround, moving = Math.abs(p.vx) > 30 && !air;
  const bob = air ? 0 : moving ? (Math.abs(Math.sin(p.runPhase)) > 0.7 ? 1 : 0) : (Math.sin(time * 3 + idx * 2) > 0.3 ? 1 : 0);

  const g = GUNS[p.gun], pv = pivot(p);
  pv.y += bob * 2;
  let a = p.aim;
  if (p.reload > 0) a = (p.facing > 0 ? 1.0 : Math.PI - 1.0) + Math.sin(time * 22) * 0.12;
  const paint = () => paintCharacter(p, info, bob, white, air, moving, pv, a);
  paint();
  // outline: you (and your team) in green, the enemy team in red; cloaked enemies stay hidden
  const hl = highlightFor(p, isMe);
  if (hl && !(cloaked && !isMe)) drawOutline(p, paint, hl, cloaked ? 0.35 : 1);

  if (p.gun === 'sniper' && p.target != null && p.reload <= 0) {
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

  if (p.slowT > 0) { // Frost slow: icy tint + drifting flakes
    ctx.fillStyle = `rgba(158,240,255,${0.18 + 0.08 * Math.sin(time * 8)})`; ctx.fillRect(p.x - 2, p.y - 2, PW + 4, PH + 4);
    if (Math.random() < 0.25) addP({ x: p.x + rand(0, PW), y: p.y + rand(0, PH), vy: rand(10, 40), life: 0.4, size: 2, color: '#e0fbff', shrink: true });
  }
  if (p.speedT > 0 && Math.abs(p.vx) > 120 && Math.random() < 0.5) // speed boost: yellow streaks
    addP({ x: cx - Math.sign(p.vx) * 10, y: p.y + rand(6, PH - 4), vx: -p.vx * 0.2, life: 0.18, size: 3, color: '#ffe04d', shrink: true });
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
  if (cloaked && !isMe) return; // no gun glint, name or HP bar to give them away
  if (p.util === 'heal' && p.utilT > 0) {
    ctx.globalCompositeOperation = 'lighter';
    const rg = ctx.createRadialGradient(cx, cy, 4, cx, cy, 30);
    rg.addColorStop(0, 'rgba(90,255,140,0.3)'); rg.addColorStop(1, 'rgba(90,255,140,0)');
    ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(cx, cy, 30, 0, Math.PI * 2); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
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
    const a2 = (p.invuln < 1 ? p.invuln : 1) * (0.45 + 0.2 * Math.sin(time * 8));
    ctx.strokeStyle = `rgba(140,220,255,${a2})`; ctx.lineWidth = 2;
    ctx.fillStyle = `rgba(140,220,255,${a2 * 0.25})`;
    ctx.beginPath(); ctx.arc(cx, cy, 32, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }

  const hx = p.x + PW / 2, hy = p.y - 10;
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(hx - 15, hy - 1, 30, 5);
  ctx.fillStyle = info.color; ctx.fillRect(hx - 14, hy, 28 * p.hp / MAX_HP, 3);
  if (p.armor > 0) { ctx.fillStyle = PICKUPS.armor.color; ctx.fillRect(hx - 14, hy + 4, 28 * p.armor / MAX_ARMOR, 2); }
  ctx.font = 'bold 11px "Courier New", monospace'; ctx.textAlign = 'center';
  if (p.team) { // team tag: coloured underline + chevron so allies read at a glance
    const tc = TEAMS[p.team].color, nw = ctx.measureText(info.name).width;
    ctx.fillStyle = tc; ctx.fillRect(hx - nw / 2 - 2, hy - 3, nw + 4, 2);
    ctx.beginPath(); ctx.moveTo(hx - nw / 2 - 10, hy - 11); ctx.lineTo(hx - nw / 2 - 5, hy - 7); ctx.lineTo(hx - nw / 2 - 10, hy - 3); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = info.color; ctx.fillText(info.name, hx, hy - 4);
  drawEmote(p.id, hx, p.y - (isMe ? 84 : 40));
  if (p.reload > 0) {
    const t = 1 - p.reload / g.reload;
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(hx - 15, hy - 20, 30, 4);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(hx - 14, hy - 19, 28 * t, 2);
  }
  if (isMe) { // bouncing "BẠN" arrow above your own character
    const tip = p.y - 48 + Math.sin(time * 6) * 3;
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(hx, tip); ctx.lineTo(hx - 8, tip - 9); ctx.lineTo(hx + 8, tip - 9); ctx.closePath();
    ctx.stroke(); ctx.fill();
    txt('BẠN', hx, tip - 13, 16, '#ffffff');
  }
}

// Body + gun in world coordinates (shared by the normal draw and the outline pass).
function paintCharacter(p, info, bob, white, air, moving, pv, a) {
  ctx.save();
  ctx.translate(Math.round(p.x + PW / 2), Math.round(p.y + PH));
  ctx.scale(p.facing * (1 + p.squash * 0.5), 1 - p.squash);
  ctx.translate(-11, -40);
  drawBody(info, bob, white, air, moving, p.vy, p.runPhase);
  ctx.restore();
  ctx.save();
  ctx.translate(pv.x, pv.y);
  ctx.rotate(a);
  if (Math.cos(a) < 0) ctx.scale(1, -1);
  ctx.translate(-p.recoil * 4, 0);
  drawGunShape(p.gun, p.mag > 0 && p.reload <= 0, p.spin);
  ctx.fillStyle = white ? '#ffffff' : info.color; ctx.fillRect(5, 0, 4, 4);
  ctx.restore();
}

// ---- friend / foe outline ----
const HL_ALLY = '#3dff7a', HL_ENEMY = '#ff3b3b';
let hlMyTeam = 0; // set every frame from your own player (0 = free-for-all or spectating)
function highlightFor(p, isMe) {
  if (newest && newest.mode === 'team' && hlMyTeam) return p.team === hlMyTeam ? HL_ALLY : HL_ENEMY;
  return isMe ? HL_ALLY : null;
}
const HL_W = 140, HL_H = 120, HL_FX = 70, HL_FY = 96; // off-screen box, feet at (HL_FX, HL_FY)
const hlSil = mk(HL_W, HL_H), hlSilCtx = hlSil.getContext('2d');
const hlOut = mk(HL_W, HL_H), hlOutCtx = hlOut.getContext('2d');
function drawOutline(p, paint, color, alpha) {
  const fx = Math.round(p.x + PW / 2), fy = Math.round(p.y + PH);
  // 1) silhouette of the character, drawn by the same code as the real sprite
  const main = ctx;
  hlSilCtx.setTransform(1, 0, 0, 1, 0, 0); hlSilCtx.clearRect(0, 0, HL_W, HL_H);
  hlSilCtx.translate(HL_FX - fx, HL_FY - fy);
  ctx = hlSilCtx;
  try { paint(); } finally { ctx = main; }
  // 2) grow it by 2 px in every direction, colour it, cut the inside out
  const o = hlOutCtx;
  o.globalCompositeOperation = 'source-over'; o.clearRect(0, 0, HL_W, HL_H);
  for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2], [-2, -2], [2, -2], [-2, 2], [2, 2], [-1, -2], [1, 2]]) o.drawImage(hlSil, dx, dy);
  o.globalCompositeOperation = 'source-in'; o.fillStyle = color; o.fillRect(0, 0, HL_W, HL_H);
  o.globalCompositeOperation = 'destination-out'; o.drawImage(hlSil, 0, 0);
  o.globalCompositeOperation = 'source-over';
  // 3) soft glow + crisp outline on the main canvas
  const x = fx - HL_FX, y = fy - HL_FY, pulse = 0.75 + 0.25 * Math.sin(time * 5);
  ctx.save();
  ctx.globalAlpha = alpha * pulse;
  ctx.shadowColor = color; ctx.shadowBlur = 10;
  ctx.drawImage(hlOut, x, y);
  ctx.shadowBlur = 0; ctx.globalAlpha = alpha;
  ctx.drawImage(hlOut, x, y);
  ctx.restore();
}

// Speech bubble for a quick-chat emote (keys 1-4, plus 5-8 extras).
const EMOTES = ['GG!', 'Haha', 'Cẩn thận!', 'Ez', 'Xin lỗi', 'Cứu!', 'Đẹp!', '😡'];
const emotes = new Map(); // pid -> { i, t }
function drawEmote(pid, x, y) {
  const e = emotes.get(pid);
  if (!e) return;
  const age = time - e.t;
  if (age > 2.4) { emotes.delete(pid); return; }
  const a = Math.min(1, (2.4 - age) / 0.3), pop = Math.min(1, age / 0.12);
  ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y - (1 - pop) * 6); ctx.scale(0.7 + 0.3 * pop, 0.7 + 0.3 * pop);
  ctx.font = 'bold 14px "Courier New", monospace';
  const s = EMOTES[e.i] || '?', w = ctx.measureText(s).width + 18;
  rr(-w / 2, -26, w, 24, 8); ctx.fillStyle = '#ffffff'; ctx.fill();
  ctx.beginPath(); ctx.moveTo(-6, -3); ctx.lineTo(6, -3); ctx.lineTo(0, 5); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#12141f'; ctx.textAlign = 'center'; ctx.fillText(s, 0, -9);
  ctx.restore();
}

// Teleporter portals, jump-pad arrows and moving platforms (drawn at the render tick).
function drawMechanics(map, rt) {
  for (const tp of map.teleporters) for (const end of [tp.a, tp.b]) {
    const x = end[0] * TILE + TILE / 2, y = end[1] * TILE - TILE;
    ctx.save(); ctx.translate(x, y); ctx.globalCompositeOperation = 'lighter';
    const rg = ctx.createRadialGradient(0, 0, 2, 0, 0, 30);
    rg.addColorStop(0, hexA(tp.color, 0.5)); rg.addColorStop(1, hexA(tp.color, 0));
    ctx.fillStyle = rg; ctx.beginPath(); ctx.ellipse(0, 0, 18, 30, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = tp.color; ctx.lineWidth = 3;
    for (let k = 0; k < 3; k++) { const a0 = time * 4 + k * 2.1; ctx.beginPath(); ctx.ellipse(0, 0, 14 - k * 3, 27 - k * 6, 0, a0, a0 + 2.3); ctx.stroke(); }
    ctx.restore();
  }
  for (const [c, r] of map.pads || []) { // bouncing arrows over jump pads
    const x = c * TILE + TILE / 2, y = r * TILE - 18 - ((time * 40) % 18);
    ctx.globalAlpha = 0.35 + 0.35 * Math.sin(time * 6);
    ctx.strokeStyle = '#4dff88'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x - 7, y + 5); ctx.lineTo(x, y - 2); ctx.lineTo(x + 7, y + 5); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  for (const mv of map.movers) {
    const p = PBW.moverPos(mv, rt), w = mv.w * TILE, cx0 = mv.c * TILE + w / 2, cy0 = mv.r * TILE + 6;
    ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 2; ctx.setLineDash([4, 6]); ctx.beginPath();
    if (mv.axis === 'x') { ctx.moveTo(cx0 - mv.amp * TILE, cy0); ctx.lineTo(cx0 + mv.amp * TILE, cy0); }
    else { ctx.moveTo(cx0, cy0 - mv.amp * TILE); ctx.lineTo(cx0, cy0 + mv.amp * TILE); }
    ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(p.x + 6, p.y + 8, w, 12);
    for (let i = 0; i < mv.w; i++) ctx.drawImage(map.tex.plat, p.x + i * TILE, p.y);
    ctx.fillStyle = '#ffd84a'; ctx.fillRect(p.x, p.y + 10, w, 2);
    ctx.fillStyle = Math.floor(time * 3) % 2 ? '#ffe680' : '#c8a020'; ctx.fillRect(p.x + 3, p.y + 3, 4, 4); ctx.fillRect(p.x + w - 7, p.y + 3, 4, 4);
  }
}

function drawPickup(k) {
  const P = PICKUPS[k.kind], pop = Math.min(1, k.t / 0.25), y = k.y + Math.sin(time * 3 + k.x) * 3, pulse = 0.5 + 0.5 * Math.sin(time * 5);
  ctx.save(); ctx.translate(k.x, y); ctx.scale(pop, pop);
  ctx.globalAlpha = 0.2 + 0.15 * pulse; ctx.fillStyle = P.color;
  ctx.beginPath(); ctx.arc(0, 0, 20 + pulse * 4, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
  rr(-12, -12, 24, 24, 6); ctx.fillStyle = '#151824'; ctx.fill(); ctx.strokeStyle = P.color; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = P.color;
  if (k.kind === 'health') { ctx.fillRect(-3, -8, 6, 16); ctx.fillRect(-8, -3, 16, 6); }
  else if (k.kind === 'armor') {
    ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(8, -5); ctx.lineTo(6, 4); ctx.lineTo(0, 9); ctx.lineTo(-6, 4); ctx.lineTo(-8, -5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.fillRect(-1, -5, 2, 9);
  } else { ctx.beginPath(); ctx.moveTo(2, -9); ctx.lineTo(-6, 1); ctx.lineTo(-1, 1); ctx.lineTo(-3, 9); ctx.lineTo(6, -2); ctx.lineTo(1, -2); ctx.closePath(); ctx.fill(); }
  ctx.restore();
}

function drawCrate(c) {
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
  drawGunShape(c.gun, true);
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
    if (b.gun === 'boomerang') {
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.age * 18);
      ctx.fillStyle = '#ffb84d'; ctx.fillRect(-10, -2, 10, 4); ctx.fillRect(-2, -10, 4, 10);
      ctx.fillStyle = '#a8641f'; ctx.fillRect(-10, 1, 10, 1); ctx.fillRect(1, -10, 1, 10);
      ctx.restore();
      continue;
    }
    if (b.gun === 'frost' && Math.random() < 0.3) addP({ x: b.x, y: b.y, vx: rand(-20, 20), vy: rand(-20, 20), life: 0.25, size: 2, color: '#e0fbff', shrink: true });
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

function drawShields(shields) {
  for (const s of shields) {
    if (s.r < 2) continue;
    const col = UTILS.shield.color, oc = infoFor(s.owner).color;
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
      ctx.beginPath(); ctx.arc(s.x, s.y, Math.max(0, s.r - 5), a0, a0 + 0.5); ctx.stroke(); // r dips below 5 while the dome shrinks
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
      case 'ghost': // dash afterimage
        ctx.globalAlpha = t * 0.45; ctx.fillStyle = q.color;
        ctx.fillRect(q.x + 2, q.y + 2, PW - 4, PH - 4);
        break;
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

// ---- UI kit ----
function rr(x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function hexA(hex, a) { const c = hexArr(hex); return `rgba(${c[0]},${c[1]},${c[2]},${a})`; }
function panel(x, y, w, h, title, accent) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 20; ctx.shadowOffsetY = 6;
  rr(x, y, w, h, 12); ctx.fillStyle = 'rgba(13,15,27,0.88)'; ctx.fill();
  ctx.restore();
  rr(x + 0.5, y + 0.5, w - 1, h - 1, 12); ctx.strokeStyle = 'rgba(255,255,255,0.09)'; ctx.lineWidth = 1; ctx.stroke();
  if (title) {
    txt(title, x + 20, y + 30, 15, '#ffffff', 'left');
    ctx.fillStyle = accent || '#ffd84a'; ctx.fillRect(x + 20, y + 38, 26, 3);
  }
}
function bar(x, y, w, h, t, col) {
  rr(x, y, w, h, h / 2); ctx.fillStyle = '#1b1d26'; ctx.fill();
  if (t > 0) { rr(x, y, Math.max(h, w * clamp(t, 0, 1)), h, h / 2); ctx.fillStyle = col; ctx.fill(); }
}
// Button; pass fn = null to draw it disabled.
function uiButton(x, y, w, h, label, o, fn) {
  const enabled = !!fn, hov = enabled && inRect({ x, y, w, h }, mouse.x, mouse.y), size = o.size || 14;
  rr(x, y, w, h, 8);
  ctx.fillStyle = !enabled ? 'rgba(255,255,255,0.06)' : hov ? (o.hover || '#ffffff') : (o.fill || 'rgba(255,255,255,0.12)');
  ctx.fill();
  if (o.stroke || !enabled) { ctx.strokeStyle = o.stroke || 'rgba(255,255,255,0.15)'; ctx.lineWidth = 1; ctx.stroke(); }
  ctx.font = `bold ${size}px "Courier New", monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = !enabled ? '#7a8196' : hov ? (o.hoverText || '#0a0b12') : (o.text || '#ffffff');
  ctx.fillText(label, x + w / 2, y + h / 2 + size * 0.36);
  if (enabled) addBtn(x, y, w, h, fn);
}
function keycap(x, y, label) {
  ctx.font = 'bold 12px "Courier New", monospace';
  const w = Math.max(24, ctx.measureText(label).width + 12);
  rr(x, y - 14, w, 22, 5); ctx.fillStyle = '#8a91a6'; ctx.fill();
  rr(x, y - 16, w, 21, 5); ctx.fillStyle = '#e8ecf4'; ctx.fill();
  ctx.fillStyle = '#12141f'; ctx.textAlign = 'center'; ctx.fillText(label, x + w / 2, y - 1);
  return w;
}
function drawCrown(x, y, s) {
  const F = (a, b, c, d) => ctx.fillRect(x + a * s, y + b * s, c * s, d * s);
  ctx.fillStyle = '#ffd84a'; F(0, 2, 7, 3); F(0, 0, 1, 2); F(3, 0, 1, 2); F(6, 0, 1, 2);
  ctx.fillStyle = '#c8a020'; F(0, 4, 7, 1);
  ctx.fillStyle = '#ff3b5c'; F(3, 3, 1, 1);
}
function pillText(x, y, label, bg, fg, size) {
  ctx.font = `bold ${size}px "Courier New", monospace`;
  const w = ctx.measureText(label).width + 10;
  rr(x, y - size, w, size + 5, 4); ctx.fillStyle = bg; ctx.fill();
  ctx.fillStyle = fg; ctx.textAlign = 'left'; ctx.fillText(label, x + 5, y);
  return w;
}

// ---- HUD: compact player cards (avatar, HP, ammo, utility) ----
const HUD_H = 62;
let hudBottom = 80;
function hudLayout(n) {
  const pw = n <= 2 ? 330 : 296, gap = 10, pos = [];
  for (let i = 0; i < n; i++) {
    if (n <= 2) pos.push({ x: i === 0 ? 16 : W - 16 - pw, y: 10 });
    else {
      const row = Math.floor(i / 4), inRow = Math.min(4, n - row * 4), rw = inRow * pw + (inRow - 1) * gap;
      pos.push({ x: (W - rw) / 2 + (i % 4) * (pw + gap), y: 10 + row * (HUD_H + 8) });
    }
  }
  return { pw, pos, bottom: 10 + Math.ceil(n / 4) * (HUD_H + 8) };
}
function drawHudPanel(p, info, isMe, x, y, w) {
  const g = GUNS[p.gun], u = UTILS[p.util];
  ctx.save(); ctx.translate(x, y);
  ctx.globalAlpha = p.alive ? 1 : 0.45;
  rr(0, 0, w, HUD_H, 9); ctx.fillStyle = 'rgba(9,11,20,0.8)'; ctx.fill();
  ctx.strokeStyle = isMe ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.08)'; ctx.lineWidth = isMe ? 2 : 1; ctx.stroke();
  ctx.fillStyle = p.team ? TEAMS[p.team].color : info.color; ctx.fillRect(0, 10, p.team ? 5 : 3, HUD_H - 20);
  rr(8, 8, 36, 46, 6); ctx.fillStyle = hexA(info.color, 0.12); ctx.fill();
  drawSprite(info, 26, 52, 1, p.id);

  txt(info.name, 52, 19, 13, info.color, 'left');
  ctx.font = 'bold 13px "Courier New", monospace';
  let nx = 52 + ctx.measureText(info.name).width + 6;
  if (isMe) nx += pillText(nx, 18, 'BẠN', '#ffffff', '#0a0b12', 10) + 4;
  if (newest && newest.mode === 'dm') { nx += pillText(nx, 18, '☠ ' + (info.kills || 0), 'rgba(255,120,120,0.25)', '#ffb0b0', 10) + 4; }
  else if (info.wins) { txt('★' + info.wins, nx, 19, 12, '#ffd84a', 'left'); ctx.font = 'bold 12px "Courier New", monospace'; nx += ctx.measureText('★' + info.wins).width + 6; }
  if (p.speedT > 0) nx += pillText(nx, 18, '⚡' + Math.ceil(p.speedT), 'rgba(255,224,77,0.25)', '#ffe04d', 10) + 4;
  if (p.slowT > 0) pillText(nx, 18, '❄', 'rgba(158,240,255,0.25)', '#9ef0ff', 10);
  if (info.off) txt('offline', w - 10, 19, 10, '#ff8a8a', 'right');
  else txt(g.name.toUpperCase(), w - 10, 19, 11, g.color, 'right');

  const bw = w - 118;
  bar(52, 26, bw, 9, 0, '#000');
  if (p.hpLag > 0) { rr(52, 26, Math.max(9, bw * p.hpLag / MAX_HP), 9, 4.5); ctx.fillStyle = '#ffffff'; ctx.fill(); }
  if (p.hp > 0) { rr(52, 26, Math.max(9, bw * p.hp / MAX_HP), 9, 4.5); ctx.fillStyle = info.color; ctx.fill(); }
  if (p.armor > 0) { ctx.fillStyle = PICKUPS.armor.color; ctx.fillRect(52, 36, bw * p.armor / MAX_ARMOR, 2); }
  txt(!p.alive && p.respawnT > 0 ? `HỒI ${p.respawnT.toFixed(1)}s` : p.alive ? `${Math.ceil(p.hp)}${p.armor > 0 ? '+' + Math.ceil(p.armor) : ''} HP` : 'DEAD', w - 10, 35, 12, !p.alive ? '#ff6060' : p.hp < 30 ? '#ff7070' : '#ffffff', 'right');

  drawAmmoIcon(g.ammo, 52, 39);
  txt(`${p.mag}/∞`, 68, 53, 12, p.reload > 0 || p.mag === 0 ? '#ff7070' : '#ffffff', 'left');
  const ux = w - 104, sx = 114, sw = ux - 10 - sx;
  if (p.reload > 0) { txt('RELOAD', sx, 50, 9, '#ffffff', 'left'); bar(sx, 53, sw, 4, 1 - p.reload / g.reload, '#dddddd'); }
  else if (g.windup && p.spin > 0) { txt(g.charge ? 'CHARGE' : 'SPIN UP', sx, 50, 9, g.color, 'left'); bar(sx, 53, sw, 4, p.spin / g.windup, g.color); }
  else if (p.mag <= g.mag * LOW_AMMO && p.alive && Math.floor(time * 3) % 2 === 0) txt('LOW AMMO', sx, 53, 10, '#ff7070', 'left');

  drawUtilIcon(p.util, ux, 40);
  if (p.utilT > 0) {
    const tot = p.util === 'shield' ? u.dur + u.shrink : u.dur;
    txt(`${p.utilT.toFixed(1)}s`, ux + 22, 51, 11, u.color, 'left'); bar(ux + 22, 54, 72, 3, p.utilT / tot, u.color);
  } else if (p.utilCd > 0) {
    txt(`${Math.ceil(p.utilCd)}s`, ux + 22, 51, 11, '#9aa0ac', 'left'); bar(ux + 22, 54, 72, 3, 1 - p.utilCd / u.cd, '#55596a');
  } else txt('READY', ux + 22, 53, 11, Math.floor(time * 2) % 2 ? '#7dff9a' : '#c8ffd4', 'left');
  ctx.restore();
}

function drawHUD(players, snap) {
  const L = hudLayout(players.length);
  players.forEach((p, i) => drawHudPanel(p, infoFor(p.id), p.id === myPid, L.pos[i].x, L.pos[i].y, L.pw));
  hudBottom = L.bottom;
  drawModeBar(snap);

  const fade = ctx.createLinearGradient(0, H - 40, 0, H);
  fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = fade; ctx.fillRect(0, H - 40, W, 40);
  txt(`${snap.mode === 'dm' ? 'DEATHMATCH' : 'ROUND ' + snap.roundNum}  ·  ${MAPS[snap.mapIdx].name.toUpperCase()}`, 20, H - 12, 13, '#cfd6e6', 'left');
  txt(`PHÒNG ${myRoomCode || ''}  ·  ${ping}ms`, W / 2 + 40, H - 12, 12, ping > 150 ? '#ff9a6a' : '#8890a4', 'right');
  uiButton(W / 2 + 56, H - 31, 104, 24, 'RỜI PHÒNG',
    { size: 11, fill: 'rgba(0,0,0,0.5)', stroke: 'rgba(255,120,120,0.45)', text: '#ff9a9a', hover: '#ff5a5a', hoverText: '#ffffff' },
    () => leaveRoom(curState === 'PLAYING'));
  uiButton(W / 2 + 166, H - 31, 34, 24, '⚙', { size: 13, fill: 'rgba(0,0,0,0.5)', stroke: 'rgba(255,255,255,0.3)' }, openSettings);
  if (isHost()) txt('ESC: MAP SELECT', W - 20, H - 12, 13, '#cfd6e6', 'right');

  for (const p of players) { // off-screen (above) markers
    if (!p.alive || p.y + PH > 0) continue;
    const x = p.x + PW / 2;
    ctx.fillStyle = infoFor(p.id).color;
    ctx.beginPath(); ctx.moveTo(x, hudBottom + 2); ctx.lineTo(x - 8, hudBottom + 16); ctx.lineTo(x + 8, hudBottom + 16); ctx.closePath(); ctx.fill();
  }
}

// Mode status under the HUD: team score, first-to-N, deathmatch clock.
const fmtTime = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
function drawModeBar(snap) {
  const y = hudBottom + 2;
  ctx.font = 'bold 13px "Courier New", monospace';
  if (snap.mode === 'team') {
    const [r, b] = [snap.teamWins[0] || 0, snap.teamWins[1] || 0];
    rr(W / 2 - 150, y, 300, 28, 14); ctx.fillStyle = 'rgba(8,10,18,0.82)'; ctx.fill();
    rr(W / 2 - 150, y, 110, 28, 14); ctx.fillStyle = hexA(TEAMS[1].color, 0.3); ctx.fill();
    rr(W / 2 + 40, y, 110, 28, 14); ctx.fillStyle = hexA(TEAMS[2].color, 0.3); ctx.fill();
    txt(`${TEAMS[1].name} ${r}`, W / 2 - 95, y + 19, 14, TEAMS[1].color);
    txt(`${b} ${TEAMS[2].name}`, W / 2 + 95, y + 19, 14, TEAMS[2].color);
    txt(`CHẠM ${snap.target}`, W / 2, y + 19, 11, '#cfd6e6');
  } else if (snap.mode === 'dm') {
    const el = Math.max(0, (performance.now() - snap.at) / 1000);
    const left = Math.max(0, snap.timeLeft - (snap.state === 'PLAYING' && snap.countdown <= 0 ? el : 0));
    const hurry = left < 15 && snap.state === 'PLAYING';
    rr(W / 2 - 90, y, 180, 30, 15); ctx.fillStyle = hurry ? 'rgba(80,10,14,0.88)' : 'rgba(8,10,18,0.82)'; ctx.fill();
    txt(fmtTime(Math.ceil(left)), W / 2, y + 22, 20, hurry && Math.floor(time * 4) % 2 ? '#ff6a6a' : '#ffffff');
  } else {
    rr(W / 2 - 80, y, 160, 24, 12); ctx.fillStyle = 'rgba(8,10,18,0.72)'; ctx.fill();
    txt(`CHẠM ${snap.target} ★`, W / 2, y + 17, 12, '#ffd84a');
  }
  hudBottom = y + 30;
}

// Big centred respawn countdown for your own character in deathmatch.
function drawRespawn(players) {
  const me = players.find(p => p.id === myPid);
  if (!me || me.alive || !(me.respawnT > 0)) return;
  rr(W / 2 - 150, H / 2 - 40, 300, 70, 14); ctx.fillStyle = 'rgba(8,10,18,0.75)'; ctx.fill();
  txt('BẠN ĐÃ BỊ HẠ', W / 2, H / 2 - 12, 16, '#ff8a8a');
  txt(`HỒI SINH SAU ${me.respawnT.toFixed(1)}s`, W / 2, H / 2 + 16, 18, '#ffffff');
}

// ---- kill feed (top right) ----
let killFeed = [];
function drawKillFeed() {
  killFeed = killFeed.filter(k => time - k.t < 5);
  let y = hudBottom + 8;
  for (const k of killFeed) {
    const age = time - k.t;
    ctx.globalAlpha = age > 4 ? 5 - age : 1;
    const vi = infoFor(k.v), parts = [];
    if (k.by != null) {
      const ki = infoFor(k.by);
      parts.push([ki.name, ki.color, 13], [' ' + (k.g ? GUNS[k.g].name : '►') + ' ', k.g ? GUNS[k.g].color : '#cccccc', 10], [vi.name, vi.color, 13]);
    } else parts.push([vi.name, vi.color, 13], [k.fell ? '  rơi xuống vực' : '  tự hạ gục', '#cfd6e6', 11]);
    let tw = 0;
    for (const [s, , sz] of parts) { ctx.font = `bold ${sz}px "Courier New", monospace`; tw += ctx.measureText(s).width; }
    const x0 = W - 16 - tw - 20;
    rr(x0, y, tw + 20, 24, 6); ctx.fillStyle = 'rgba(8,10,18,0.78)'; ctx.fill();
    if (k.by === myPid || k.v === myPid) { ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1; ctx.stroke(); }
    let x = x0 + 10;
    for (const [s, col, sz] of parts) {
      ctx.font = `bold ${sz}px "Courier New", monospace`; ctx.textAlign = 'left'; ctx.fillStyle = col;
      ctx.fillText(s, x, y + 16); x += ctx.measureText(s).width;
    }
    y += 28;
  }
  ctx.globalAlpha = 1;
}

// ---- end of round: winner + scoreboard ----
function drawRoundOver(snap) {
  ctx.fillStyle = 'rgba(3,4,10,0.62)'; ctx.fillRect(0, 0, W, H);
  const rows = lobby.slots.slice().sort((a, b) => (b.wins - a.wins) || ((b.kills || 0) - (a.kills || 0)));
  const pw = 580, ph = 206 + rows.length * 46, px = (W - pw) / 2, py = Math.max(16, (H - ph) / 2 - 10);
  panel(px, py, pw, ph);
  const wi = snap.winner != null ? infoFor(snap.winner) : null;
  if (snap.mode === 'team' && snap.winnerTeam) {
    const T = TEAMS[snap.winnerTeam]; drawCrown(W / 2 - 21, py + 18, 6); txt(`ĐỘI ${T.name} THẮNG!`, W / 2, py + 84, 34, T.color);
  } else if (wi && snap.mode !== 'team') { drawCrown(W / 2 - 21, py + 18, 6); txt(`${wi.name} THẮNG!`, W / 2, py + 84, 34, wi.color); }
  else txt('HOÀ!', W / 2, py + 76, 34, '#ffffff');
  const sc = snap.mode === 'team' ? `ĐỎ ${snap.teamWins[0]} - ${snap.teamWins[1]} XANH  ·  ` : '';
  txt(`VÒNG ${snap.roundNum}  ·  ${sc}AI ĐẠT ${snap.target} ★ TRƯỚC SẼ VÔ ĐỊCH`, W / 2, py + 106, 12, '#8890a4');
  const hy = py + 136;
  txt('NGƯỜI CHƠI', px + 84, hy, 11, '#6a7186', 'left');
  txt('THẮNG', px + pw - 120, hy, 11, '#6a7186', 'center');
  txt('HẠ GỤC', px + pw - 46, hy, 11, '#6a7186', 'center');
  rows.forEach((s, i) => {
    const info = infoFor(s.pid), y = hy + 10 + i * 46, isMe = s.pid === myPid;
    rr(px + 16, y, pw - 32, 40, 8); ctx.fillStyle = isMe ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.04)'; ctx.fill();
    txt(String(i + 1), px + 36, y + 26, 16, i === 0 ? '#ffd84a' : '#8890a4');
    if (snap.mode === 'team' && s.team) { ctx.fillStyle = TEAMS[s.team].color; ctx.fillRect(px + 16, y + 6, 4, 28); }
    drawSprite(info, px + 64, y + 38, 0.75, s.pid);
    txt(info.name + (isMe ? ' (BẠN)' : ''), px + 84, y + 26, 15, info.color, 'left');
    if (s.pid === snap.winner) drawCrown(px + 84 + (ctx.measureText(info.name + (isMe ? ' (BẠN)' : '')).width) + 10, y + 12, 2);
    txt('★ ' + (s.wins || 0), px + pw - 120, y + 26, 15, '#ffd84a');
    txt(String(s.kills || 0), px + pw - 46, y + 26, 15, '#ff9a9a');
  });
  // the next round starts by itself: show when, so the GET READY never comes as a surprise
  const left = Math.max(0, snap.nextIn - (performance.now() - snap.at) / 1000);
  const by = py + ph - 44;
  txt(`VÒNG TIẾP THEO SAU ${Math.ceil(left)}s`, W / 2, by, 14, '#ffffff');
  bar(px + 140, by + 8, pw - 280, 5, 1 - left / 6, '#4dff88');
  const skip = snap.canSkip || left <= 3;
  txt(isHost() ? (skip ? 'ENTER: vào luôn     ESC: về phòng chờ' : 'ESC: về phòng chờ') : `chủ phòng: ${infoFor(lobby.host).name}`,
    W / 2, py + ph - 12, 11, '#8890a4');
}

// Match over: podium + per-player stats (K/D, damage, accuracy, favourite gun).
let confetti = [];
function drawMatchOver(snap) {
  ctx.fillStyle = 'rgba(3,4,10,0.72)'; ctx.fillRect(0, 0, W, H);
  const team = snap.mode === 'team', wt = lobby.matchWinnerTeam, wp = lobby.matchWinner;
  const champColor = team && wt ? TEAMS[wt].color : wp != null ? infoFor(wp).color : '#ffd84a';
  if (confetti.length < 120 && Math.random() < 0.8)
    confetti.push({ x: rand(0, W), y: -10, vx: rand(-30, 30), vy: rand(60, 140), r: rand(0, 6), c: [champColor, '#ffd84a', '#ffffff', '#ff6ac8'][confetti.length % 4] });
  for (const c of confetti) { c.x += c.vx / 60; c.y += c.vy / 60; c.r += 0.08; ctx.fillStyle = c.c; ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.r); ctx.fillRect(-4, -2, 8, 4); ctx.restore(); }
  confetti = confetti.filter(c => c.y < H + 10);

  const rows = lobby.slots.slice().sort((a, b) => team ? ((b.team === wt) - (a.team === wt)) || ((b.st ? b.st.kills : 0) - (a.st ? a.st.kills : 0))
    : (b.pid === wp) - (a.pid === wp) || (snap.mode === 'dm' ? 0 : (b.wins - a.wins)) || ((b.st ? b.st.kills : 0) - (a.st ? a.st.kills : 0)));
  const rowH = rows.length > 6 ? 34 : 38, pw = 900, ph = 326 + rows.length * rowH, px = (W - pw) / 2, py = Math.max(4, (H - ph) / 2);
  panel(px, py, pw, ph);
  txt('VÔ ĐỊCH', W / 2, py + 32, 16, '#ffd84a');
  const bounce = Math.sin(time * 3) * 3;
  if (team && wt) {
    const mem = lobby.slots.filter(s => s.team === wt);
    drawCrown(W / 2 - 21, py + 40 + bounce, 6);
    mem.forEach((s, i) => drawSprite(infoFor(s.pid), W / 2 + (i - (mem.length - 1) / 2) * 64, py + 182, 2, s.pid, true));
    txt(`ĐỘI ${TEAMS[wt].name}`, W / 2, py + 220, 30, TEAMS[wt].color);
  } else if (wp != null) {
    const info = infoFor(wp);
    drawCrown(W / 2 - 21, py + 40 + bounce, 6);
    drawSprite(info, W / 2, py + 186, 2.1, wp, true);
    txt(info.name + (wp === myPid ? ' (BẠN)' : ''), W / 2, py + 220, 30, info.color);
  } else txt('HOÀ!', W / 2, py + 150, 40, '#ffffff');
  const sub = snap.mode === 'dm' ? 'NHIỀU K.O. NHẤT KHI HẾT GIỜ' : team ? `ĐỎ ${snap.teamWins[0]} - ${snap.teamWins[1]} XANH` : `ĐẠT ${snap.target} ★ TRƯỚC`;
  txt(sub + '  ·  ' + MAPS[snap.mapIdx].name.toUpperCase(), W / 2, py + 242, 12, '#8890a4');

  const hy = py + 270, cols = [['K.O.', 470], ['CHẾT', 540], ['SÁT THƯƠNG', 630], ['CHÍNH XÁC', 730], ['SÚNG HAY DÙNG', 830]];
  txt('NGƯỜI CHƠI', px + 80, hy, 10, '#6a7186', 'left');
  if (snap.mode !== 'dm') txt('★', px + 400, hy, 10, '#6a7186');
  for (const [l, x] of cols) txt(l, px + x, hy, 10, '#6a7186');
  // best value per column gets highlighted
  const best = f => Math.max(...rows.map(r => (r.st ? f(r.st) : 0)));
  const acc = st => (st.shots ? st.hits / st.shots : 0);
  const bk = best(st => st.kills), bd = best(st => st.dmg), ba = best(acc);
  rows.forEach((s, i) => {
    const info = infoFor(s.pid), y = hy + 8 + i * rowH, st = s.st || { shots: 0, hits: 0, dmg: 0, kills: 0, deaths: 0, fav: null }, isMe = s.pid === myPid;
    const champ = team ? s.team === wt : s.pid === wp;
    rr(px + 16, y, pw - 32, rowH - 4, 7); ctx.fillStyle = champ ? 'rgba(255,216,74,0.12)' : isMe ? 'rgba(255,255,255,0.09)' : 'rgba(255,255,255,0.035)'; ctx.fill();
    if (isMe) { ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 1; ctx.stroke(); }
    if (team && s.team) { ctx.fillStyle = TEAMS[s.team].color; ctx.fillRect(px + 16, y + 5, 4, rowH - 14); }
    txt(String(i + 1), px + 38, y + 23, 14, i === 0 ? '#ffd84a' : '#8890a4');
    drawSprite(info, px + 62, y + rowH - 6, 0.65, s.pid);
    txt(info.name + (isMe ? ' (BẠN)' : ''), px + 80, y + 23, 14, info.color, 'left');
    if (snap.mode !== 'dm') txt(String(s.wins || 0), px + 400, y + 23, 14, '#ffd84a');
    const hi = (v, b) => (v > 0 && v === b ? '#ffd84a' : '#ffffff');
    txt(String(st.kills), px + 470, y + 23, 14, hi(st.kills, bk));
    txt(String(st.deaths), px + 540, y + 23, 14, '#ff9a9a');
    txt(String(st.dmg), px + 630, y + 23, 14, hi(st.dmg, bd));
    txt(st.shots ? Math.round(acc(st) * 100) + '%' : '-', px + 730, y + 23, 14, hi(acc(st), ba));
    if (st.fav && GUNS[st.fav]) txt(GUNS[st.fav].name, px + 830, y + 23, 12, GUNS[st.fav].color); else txt('-', px + 830, y + 23, 12, '#6a7186');
  });
  const left = Math.max(0, snap.nextIn - (performance.now() - snap.at) / 1000);
  txt(`VỀ PHÒNG CHỜ SAU ${Math.ceil(left)}s`, W / 2, py + ph - 30, 13, '#ffffff');
  txt(isHost() ? (snap.canSkip ? 'ENTER: về phòng chờ ngay' : '') : `chủ phòng: ${infoFor(lobby.host).name}`, W / 2, py + ph - 14, 11, '#8890a4');
}

function drawReconnectBanner() {
  const dots = '.'.repeat(1 + Math.floor(time * 3) % 3);
  rr(W / 2 - 200, H / 2 - 40, 400, 76, 12); ctx.fillStyle = 'rgba(13,15,27,0.94)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,176,112,0.6)'; ctx.lineWidth = 1.5; ctx.stroke();
  txt('MẤT KẾT NỐI', W / 2, H / 2 - 8, 20, '#ffb070');
  txt('Đang kết nối lại' + dots + ' (nhân vật của bạn vẫn được giữ)', W / 2, H / 2 + 18, 11, '#cfd6e6');
}

function drawUtilIcon(type, x, y) {
  const u = UTILS[type];
  ctx.strokeStyle = u.color; ctx.fillStyle = u.color; ctx.lineWidth = 2;
  switch (type) {
    case 'shield':
      ctx.beginPath(); ctx.arc(x + 8, y + 8, 7, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(127,216,255,0.35)'; ctx.beginPath(); ctx.arc(x + 8, y + 8, 6, 0, Math.PI * 2); ctx.fill();
      break;
    case 'deflect':
      ctx.beginPath(); ctx.moveTo(x + 2, y + 14); ctx.lineTo(x + 8, y + 6); ctx.lineTo(x + 14, y + 14); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + 8, y + 6); ctx.lineTo(x + 8, y + 1); ctx.stroke();
      ctx.fillRect(x + 6, y, 5, 3);
      break;
    case 'strength':
      ctx.fillRect(x + 3, y + 6, 10, 4); ctx.fillRect(x + 1, y + 3, 3, 10); ctx.fillRect(x + 12, y + 3, 3, 10);
      break;
    case 'dash': // speed arrow with motion lines
      ctx.beginPath(); ctx.moveTo(x + 8, y + 2); ctx.lineTo(x + 15, y + 8); ctx.lineTo(x + 8, y + 14); ctx.closePath(); ctx.fill();
      ctx.fillRect(x + 1, y + 5, 7, 2); ctx.fillRect(x + 3, y + 9, 5, 2); ctx.fillRect(x, y + 12, 4, 1);
      break;
    case 'heal': // plus
      ctx.fillRect(x + 6, y + 1, 4, 14); ctx.fillRect(x + 1, y + 6, 14, 4);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x + 7, y + 2, 1, 4);
      break;
    case 'cloak': // half-hidden eye
      ctx.beginPath(); ctx.ellipse(x + 8, y + 8, 7, 4.5, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(x + 8, y + 8, 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x + 1, y + 15); ctx.lineTo(x + 15, y + 1); ctx.stroke();
      break;
    case 'jetpack': // pack + flame
      ctx.fillStyle = '#8a8f9c'; ctx.fillRect(x + 4, y + 1, 8, 9);
      ctx.fillStyle = '#5b5f6a'; ctx.fillRect(x + 4, y + 1, 2, 9);
      ctx.fillStyle = u.color; ctx.fillRect(x + 5, y + 10, 6, 3);
      ctx.fillStyle = '#ffe680'; ctx.fillRect(x + 7, y + 13, 2, 3);
      break;
  }
}

function drawAmmoIcon(type, x, y) {
  const F = (dx, dy, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x + dx, y + dy, w, h); };
  switch (type) {
    case 'shell':
      F(2, 1, 8, 10, '#c8302a'); F(2, 1, 2, 10, '#e85a50'); F(2, 11, 8, 5, '#d8a23a'); F(1, 14, 10, 2, '#a87a22'); break;
    case 'rocket':
      F(5, 0, 2, 2, '#ff7777'); F(4, 2, 4, 10, '#dd3333'); F(4, 2, 1, 10, '#ff6a6a'); F(2, 10, 8, 3, '#8a8f9c'); F(5, 13, 2, 3, '#ffb020'); break;
    case 'grenade':
      F(4, 1, 4, 3, '#333333'); F(1, 4, 10, 11, '#4f6b34'); F(1, 4, 10, 3, '#6f8f4a'); F(5, 8, 2, 2, '#ff3030'); break;
    case 'cell':
      F(4, 0, 4, 2, '#8a8f9c'); F(2, 2, 8, 14, '#2a3a4a'); F(4, 4, 4, 10, '#6cf6ff'); F(4, 4, 1, 10, '#d0ffff'); break;
    case 'boomerang':
      F(2, 1, 3, 12, '#ffb84d'); F(2, 10, 9, 3, '#ffb84d'); F(3, 2, 1, 10, '#a8641f'); break;
    case 'fuel':
      F(4, 0, 4, 3, '#333333'); F(2, 3, 8, 13, '#b03a2e'); F(2, 3, 2, 13, '#d85a48'); F(5, 7, 2, 5, '#ffb020'); F(6, 9, 1, 2, '#fff0a0'); break;
    default:
      F(4, 0, 4, 1, '#c0703a'); F(3, 1, 6, 5, '#c0703a'); F(3, 1, 2, 4, '#e0905a');
      F(3, 6, 6, 8, '#d8a23a'); F(3, 6, 2, 8, '#f3cf6a'); F(2, 14, 8, 2, '#a87a22');
  }
}

// =====================================================================
//  LOBBY (map pick + character customisation)
// =====================================================================
let uiButtons = [];
const mouse = { x: -1, y: -1 };
let toast = '', toastT = 0;
const inRect = (b, x, y) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
function addBtn(x, y, w, h, fn) { uiButtons.push({ x, y, w, h, fn }); }
function arrowBtn(cx, cy, dir, fn) {
  const b = { x: cx - 14, y: cy - 14, w: 28, h: 28 };
  ctx.fillStyle = inRect(b, mouse.x, mouse.y) ? 'rgba(255,255,255,0.3)' : 'rgba(255,255,255,0.1)';
  ctx.fillRect(b.x, b.y, b.w, b.h);
  ctx.fillStyle = '#ffffff'; ctx.beginPath();
  if (dir < 0) { ctx.moveTo(cx + 5, cy - 7); ctx.lineTo(cx - 6, cy); ctx.lineTo(cx + 5, cy + 7); }
  else { ctx.moveTo(cx - 5, cy - 7); ctx.lineTo(cx + 6, cy); ctx.lineTo(cx - 5, cy + 7); }
  ctx.closePath(); ctx.fill();
  addBtn(b.x, b.y, b.w, b.h, fn);
}
function leaveRoom(ask) {
  if (!joined) return;
  if (ask && !confirm('Rời phòng giữa trận?')) return;
  socket.emit('leaveRoom');
  backToJoinScreen('');
  codeInput.value = '';
  setTab('create');
}

function drawSprite(info, x, feetY, scale, idx, withGun) {
  const bob = Math.sin(time * 3 + idx * 2) > 0.3 ? 1 : 0;
  ctx.save();
  ctx.translate(Math.round(x), Math.round(feetY));
  ctx.scale(scale, scale);
  ctx.translate(-11, -40);
  drawBody(info, bob, false, false, false, 0, 0);
  if (withGun) {
    ctx.translate(11, 18 + bob * 2);
    drawGunShape('pistol', true);
    ctx.fillStyle = info.color; ctx.fillRect(5, 0, 4, 4);
  }
  ctx.restore();
}

// Speaker / note toggle drawn on the canvas (M / N on the keyboard do the same).
function audioButton(x, y, kind) {
  const on = kind === 'music' ? Audio8.state.music : Audio8.state.sfx;
  uiButton(x, y, 32, 32, '', { fill: 'rgba(255,255,255,0.08)', stroke: 'rgba(255,255,255,0.18)', hover: 'rgba(255,255,255,0.25)' }, () => toggleAudio(kind));
  ctx.fillStyle = ctx.strokeStyle = on ? '#e6e9f2' : '#6a7186'; ctx.lineWidth = 2;
  if (kind === 'music') {
    ctx.beginPath(); ctx.ellipse(x + 12, y + 22, 4, 3, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(x + 15, y + 8, 2, 14);
    ctx.beginPath(); ctx.moveTo(x + 17, y + 8); ctx.quadraticCurveTo(x + 24, y + 11, x + 22, y + 17); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.moveTo(x + 7, y + 13); ctx.lineTo(x + 11, y + 13); ctx.lineTo(x + 16, y + 8); ctx.lineTo(x + 16, y + 24); ctx.lineTo(x + 11, y + 19); ctx.lineTo(x + 7, y + 19); ctx.closePath(); ctx.fill();
    if (on) { ctx.beginPath(); ctx.arc(x + 17, y + 16, 5, -0.9, 0.9); ctx.stroke(); ctx.beginPath(); ctx.arc(x + 17, y + 16, 9, -0.9, 0.9); ctx.stroke(); }
  }
  if (!on) { ctx.strokeStyle = '#ff7070'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(x + 6, y + 26); ctx.lineTo(x + 26, y + 6); ctx.stroke(); }
}

// Before joining: the maps slowly cycle behind the join card.
function renderAttract() {
  uiButtons = [];
  const n = MAPS.length, k = Math.max(0, time) / 7, i = Math.floor(k) % n, f = k - Math.floor(k);
  const m = MAPS[i];
  ctx.drawImage(m.bg, 0, 0); drawSkyFx(m); ctx.drawImage(m.layer, 0, 0);
  if (f > 0.85) {
    const m2 = MAPS[(i + 1) % n];
    ctx.globalAlpha = (f - 0.85) / 0.15; ctx.drawImage(m2.bg, 0, 0); ctx.drawImage(m2.layer, 0, 0); ctx.globalAlpha = 1;
  }
  ctx.fillStyle = 'rgba(4,5,12,0.35)'; ctx.fillRect(0, 0, W, H);
  canvas.style.cursor = 'default';
}

function renderLobby() {
  uiButtons = [];
  const m = MAPS[lobby.mapIdx], host = isHost();
  ctx.drawImage(m.bg, 0, 0); drawSkyFx(m); ctx.drawImage(m.layer, 0, 0);
  ctx.fillStyle = 'rgba(4,5,12,0.6)'; ctx.fillRect(0, 0, W, H);

  // ---- top bar: logo · room code · ping · leave ----
  panel(24, 16, W - 48, 60);
  ctx.font = 'bold 30px "Courier New", monospace'; ctx.textAlign = 'left';
  ctx.fillStyle = '#ff4d5e'; ctx.fillText('PIXEL BRAWL', 42, 60);
  ctx.fillStyle = '#4d9bff'; ctx.fillText('PIXEL BRAWL', 46, 60);
  ctx.fillStyle = '#ffffff'; ctx.fillText('PIXEL BRAWL', 44, 57);
  txt('MÃ PHÒNG', W / 2 - 84, 52, 12, '#8890a4', 'right');
  txt(myRoomCode || '----', W / 2 - 72, 59, 30, '#ffd84a', 'left');
  uiButton(W / 2 + 40, 30, 140, 32, 'COPY LINK MỜI',
    { size: 12, fill: 'rgba(255,216,74,0.14)', stroke: 'rgba(255,216,74,0.5)', text: '#ffd84a', hover: '#ffd84a', hoverText: '#1a1400' }, copyInvite);
  txt(ping ? `ping ${ping}ms` : 'ping ...', W - 200, 52, 12, ping > 150 ? '#ff9a6a' : '#8890a4', 'right');
  audioButton(W - 372, 30, 'music'); audioButton(W - 334, 30, 'sfx');
  uiButton(W - 184, 30, 140, 32, 'RỜI PHÒNG',
    { size: 12, fill: 'rgba(255,90,90,0.12)', stroke: 'rgba(255,120,120,0.45)', text: '#ff9a9a', hover: '#ff5a5a', hoverText: '#ffffff' }, () => leaveRoom(false));

  const me = lobby.slots.find(s => s.pid === myPid);

  // ---- your character ----
  const cx = 24, cy = 92, cw = 400, ch = 500;
  panel(cx, cy, cw, ch, 'NHÂN VẬT CỦA BẠN', '#4d9bff');
  if (me) {
    const info = infoFor(me.pid);
    const fx = cx + 104, fy = cy + 262;
    const sg = ctx.createRadialGradient(fx, fy - 70, 10, fx, fy - 70, 130);
    sg.addColorStop(0, hexA(info.color, 0.32)); sg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sg; ctx.fillRect(fx - 130, fy - 200, 260, 230);
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.ellipse(fx, fy + 4, 66, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = hexA(info.color, 0.8); ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(fx, fy + 4, 66, 12, 0, 0, Math.PI * 2); ctx.stroke();
    drawSprite(info, fx, fy, 4, 0, true);
    txt(info.name, fx, fy + 44, 18, info.color);

    txt('MÀU', cx + 222, cy + 70, 12, '#8890a4', 'left');
    const taken = new Set(lobby.slots.filter(s => s.pid !== myPid).map(s => s.colorIdx));
    COLORS.forEach((c, i) => {
      const sx = cx + 222 + (i % 4) * 42, sy = cy + 80 + Math.floor(i / 4) * 42, sel = i === me.colorIdx, tk = taken.has(i);
      const hov = !sel && !tk && inRect({ x: sx, y: sy, w: 34, h: 34 }, mouse.x, mouse.y);
      rr(sx, sy, 34, 34, 7); ctx.globalAlpha = tk ? 0.22 : 1; ctx.fillStyle = c.color; ctx.fill(); ctx.globalAlpha = 1;
      if (sel || hov) { rr(sx - 3, sy - 3, 40, 40, 9); ctx.strokeStyle = sel ? '#ffffff' : 'rgba(255,255,255,0.55)'; ctx.lineWidth = sel ? 3 : 2; ctx.stroke(); }
      if (tk) {
        ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.lineWidth = 3; ctx.beginPath();
        ctx.moveTo(sx + 10, sy + 10); ctx.lineTo(sx + 24, sy + 24); ctx.moveTo(sx + 24, sy + 10); ctx.lineTo(sx + 10, sy + 24); ctx.stroke();
      }
      if (!sel && !tk) addBtn(sx, sy, 34, 34, () => socket.emit('pickColor', i));
    });
    txt(COLORS[me.colorIdx].name, cx + 222, cy + 222, 13, info.color, 'left');

    txt('PHỤ KIỆN', cx + 222, cy + 252, 12, '#8890a4', 'left');
    arrowBtn(cx + 236, cy + 278, -1, () => socket.emit('setAcc', -1));
    arrowBtn(cx + 368, cy + 278, 1, () => socket.emit('setAcc', 1));
    txt(ACC_NAMES[me.acc], cx + 302, cy + 283, 13, '#ffffff');

    txt('KỸ NĂNG', cx + 20, cy + 326, 12, '#8890a4', 'left');
    let hoverDesc = '';
    UTIL_KEYS.forEach((k, i) => {
      const u = UTILS[k], bw = 86, bh = 64, bx = cx + 18 + (i % 4) * (bw + 7), by = cy + 334 + Math.floor(i / 4) * (bh + 6), sel = me.util === k;
      const hov = !sel && inRect({ x: bx, y: by, w: bw, h: bh }, mouse.x, mouse.y);
      if (hov) hoverDesc = u.name + ': ' + u.desc;
      rr(bx, by, bw, bh, 8);
      ctx.fillStyle = sel ? hexA(u.color, 0.18) : hov ? 'rgba(255,255,255,0.09)' : 'rgba(255,255,255,0.04)'; ctx.fill();
      ctx.strokeStyle = sel ? u.color : 'rgba(255,255,255,0.1)'; ctx.lineWidth = sel ? 2 : 1; ctx.stroke();
      ctx.save(); ctx.translate(bx + bw / 2 - 12, by + 7); ctx.scale(1.5, 1.5); drawUtilIcon(k, 0, 0); ctx.restore();
      txt(u.name.toUpperCase(), bx + bw / 2, by + 44, 11, sel ? u.color : '#cfd6e6');
      txt(`${u.dur}s · hồi ${u.cd}s`, bx + bw / 2, by + 57, 9, '#8890a4');
      if (!sel) addBtn(bx, by, bw, bh, () => socket.emit('pickUtil', k));
    });
    txt(hoverDesc || UTILS[me.util].name + ': ' + UTILS[me.util].desc, cx + cw / 2, cy + 480, 10, hoverDesc ? '#ffffff' : '#9aa0ac');
    txt('Q/E màu  ·  Z/X phụ kiện  ·  F kỹ năng', cx + cw / 2, cy + 494, 10, '#5a6176');
  }

  // ---- map ----
  const mx = 440, my = 92, mw = 400, mh = 500;
  panel(mx, my, mw, mh, 'MAP', '#4dff88');
  const px = mx + 16, py = my + 52, pw = mw - 32, ph = Math.round(pw * H / W);
  ctx.save(); rr(px, py, pw, ph, 8); ctx.clip(); ctx.drawImage(m.bg, px, py, pw, ph); ctx.drawImage(m.layer, px, py, pw, ph); ctx.restore();
  rr(px, py, pw, ph, 8); ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  txt(m.name.toUpperCase(), px, py + ph + 30, 22, '#ffffff', 'left');
  txt(m.desc, px, py + ph + 50, 12, '#9aa0ac', 'left');
  { // map feature tags, right-aligned
    const tags = [];
    if (m.open) tags.push(['CÓ VỰC', 'rgba(255,90,90,0.25)', '#ff9a9a']);
    if (m.pads && m.pads.length) tags.push(['BỆ NHẢY', 'rgba(77,255,136,0.2)', '#8dffb0']);
    if (m.movers.length) tags.push(['SÀN DI ĐỘNG', 'rgba(255,216,74,0.2)', '#ffe680']);
    if (m.teleporters.length) tags.push(['CỔNG', 'rgba(77,255,216,0.2)', '#9dfff0']);
    ctx.font = 'bold 10px "Courier New", monospace';
    let tx2 = px + pw;
    for (const [label, bg, fg] of tags.reverse()) { tx2 -= ctx.measureText(label).width + 14; pillText(tx2, py + ph + 28, label, bg, fg, 10); tx2 -= 4; }
  }
  let hoverName = '';
  MAPS.forEach((mm, i) => {
    const tx = px + (i % 5) * 74, ty = py + ph + 66 + Math.floor(i / 5) * 50, tw = 68, th = 42, sel = i === lobby.mapIdx;
    const hov = host && !sel && inRect({ x: tx, y: ty, w: tw, h: th }, mouse.x, mouse.y);
    if (hov) hoverName = mm.name;
    ctx.save(); rr(tx, ty, tw, th, 5); ctx.clip(); ctx.drawImage(mm.thumb, tx, ty, tw, th);
    if (!sel) { ctx.fillStyle = hov ? 'rgba(0,0,0,0.1)' : 'rgba(0,0,0,0.45)'; ctx.fillRect(tx, ty, tw, th); }
    ctx.restore();
    rr(tx, ty, tw, th, 5); ctx.strokeStyle = sel ? '#ffffff' : hov ? 'rgba(255,255,255,0.6)' : 'rgba(255,255,255,0.15)'; ctx.lineWidth = sel ? 2.5 : 1; ctx.stroke();
    if (host && !sel) addBtn(tx, ty, tw, th, () => socket.emit('setMap', i));
  });
  txt(host ? (hoverName ? '▶ ' + hoverName : 'Bấm để chọn map  ·  A / D') : 'Chủ phòng đang chọn map',
    mx + mw / 2, my + mh - 16, 12, hoverName ? '#ffffff' : '#6a7186');

  // ---- players ----
  const qx = 856, qy = 92, qw = 400, qh = 500;
  panel(qx, qy, qw, qh, `NGƯỜI CHƠI  ${lobby.slots.length}/${MAX_ROOM_PLAYERS}`, '#ff6ac8');
  if (lobby.mode === 'team') {
    const n1 = lobby.slots.filter(s => s.team === 1).length, n2 = lobby.slots.length - n1;
    txt(`ĐỎ ${n1}`, qx + 210, qy + 30, 11, TEAMS[1].color, 'left'); txt(`${n2} XANH`, qx + 290, qy + 30, 11, TEAMS[2].color, 'right');
  }
  txt('★ thắng   KO', qx + qw - 20, qy + 30, 10, '#6a7186', 'right');
  for (let i = 0; i < MAX_ROOM_PLAYERS; i++) {
    const s = lobby.slots[i], x = qx + 16, y = qy + 52 + i * 54, w = qw - 32;
    if (!s) {
      ctx.setLineDash([4, 4]); rr(x, y, w, 48, 8); ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 1; ctx.stroke(); ctx.setLineDash([]);
      const first = i === lobby.slots.length;
      if (first && host) {
        uiButton(x + 10, y + 9, 130, 30, '+ THÊM BOT',
          { size: 12, fill: 'rgba(77,155,255,0.16)', stroke: 'rgba(77,155,255,0.5)', text: '#8fc0ff', hover: '#4d9bff', hoverText: '#06101f' }, () => socket.emit('addBot'));
        if (lobby.slots.length < 2) txt('hoặc gửi mã phòng cho bạn bè', x + 150, y + 29, 11, '#ffd84a', 'left');
      } else txt(first && lobby.slots.length < 2 ? 'Gửi mã phòng cho bạn bè để vào chơi!' : 'trống', x + w / 2, y + 29, 11, first && lobby.slots.length < 2 ? '#ffd84a' : '#3f4558');
      continue;
    }
    const info = infoFor(s.pid), isMe = s.pid === myPid;
    rr(x, y, w, 48, 8); ctx.fillStyle = isMe ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.04)'; ctx.fill();
    if (isMe) { ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1; ctx.stroke(); }
    ctx.globalAlpha = s.off ? 0.4 : 1;
    ctx.fillStyle = lobby.mode === 'team' && s.team ? TEAMS[s.team].color : info.color; ctx.fillRect(x, y + 8, lobby.mode === 'team' ? 5 : 3, 32);
    drawSprite(info, x + 26, y + 45, 1, i + 1);
    if (lobby.mode === 'team') {
      const T = TEAMS[s.team] || TEAMS[1], can = isMe || host;
      const sw2 = () => socket.emit('setTeam', { pid: s.pid, team: s.team === 1 ? 2 : 1 });
      uiButton(x + w - 160, y + 26, 58, 18, T.name + (can ? ' ⇄' : ''), { size: 10, fill: hexA(T.color, 0.22), stroke: hexA(T.color, 0.7), text: T.color, hover: T.color, hoverText: '#0a0b12' }, can ? sw2 : null);
    }
    txt(info.name, x + 50, y + 21, 15, info.color, 'left');
    ctx.font = 'bold 15px "Courier New", monospace';
    let tx = x + 50 + ctx.measureText(info.name).width + 8;
    if (s.pid === lobby.host) { drawCrown(tx, y + 9, 2); tx += 18; }
    if (isMe) tx += pillText(tx, y + 20, 'BẠN', '#ffffff', '#0a0b12', 10) + 4;
    if (s.off) pillText(tx, y + 20, 'mất kết nối', 'rgba(255,90,90,0.3)', '#ffb0b0', 10);
    if (s.bot) {
      const d = BOT_DIFF[s.diff] || BOT_DIFF.normal;
      if (host) uiButton(tx, y + 7, 46, 18, d.label, { size: 10, fill: hexA(d.color, 0.2), stroke: hexA(d.color, 0.6), text: d.color, hover: d.color, hoverText: '#0a0b12' }, () => socket.emit('botDiff', s.pid));
      else pillText(tx, y + 20, d.label, hexA(d.color, 0.2), d.color, 10);
      if (host) uiButton(x + w - 24, y + 4, 18, 18, '×', { size: 14, fill: 'rgba(255,90,90,0.12)', text: '#ff9a9a', hover: '#ff5a5a', hoverText: '#ffffff' }, () => socket.emit('removeBot', s.pid));
    }
    drawUtilIcon(s.util, x + 50, y + 26);
    txt(UTILS[s.util].name, x + 70, y + 39, 11, UTILS[s.util].color, 'left');
    txt('★ ' + (s.wins || 0), x + w - 58, y + 30, 13, '#ffd84a', 'right');
    txt(String(s.kills || 0), x + w - 14, y + 30, 13, '#ff9a9a', 'right');
    ctx.globalAlpha = 1;
  }

  // ---- bottom bar: controls + start ----
  panel(24, 606, W - 48, 82);
  txt('CHẾ ĐỘ', 44, 628, 10, '#6a7186', 'left');
  MODE_KEYS.forEach((k, i) => {
    const sel = lobby.mode === k, bx2 = 44 + i * 124;
    if (sel) { rr(bx2, 636, 118, 32, 8); ctx.fillStyle = '#ffd84a'; ctx.fill();
      ctx.font = 'bold 12px "Courier New", monospace'; ctx.textAlign = 'center'; ctx.fillStyle = '#1a1400'; ctx.fillText(MODES[k].name, bx2 + 59, 656); }
    else uiButton(bx2, 636, 118, 32, MODES[k].name, { size: 12, fill: 'rgba(255,255,255,0.08)', stroke: 'rgba(255,255,255,0.15)', text: '#cfd6e6' },
      host ? () => socket.emit('setMode', k) : null);
  });
  const dm = lobby.mode === 'dm', tgx = 430;
  txt(dm ? 'THỜI GIAN' : 'THẮNG TRƯỚC', tgx, 628, 10, '#6a7186', 'left');
  rr(tgx, 636, 150, 32, 8); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fill();
  txt(dm ? fmtTime(lobby.timeLimit || 180) : `${lobby.target || 5} VÒNG`, tgx + 75, 657, 14, '#ffffff');
  if (host) { arrowBtn(tgx + 16, 652, -1, () => socket.emit('setTarget', -1)); arrowBtn(tgx + 134, 652, 1, () => socket.emit('setTarget', 1)); }
  txt(dm ? 'hồi sinh sau 2s · nhiều K.O. nhất thắng' : lobby.mode === 'team' ? 'không bắn trúng đồng đội' : 'người cuối cùng sống sót thắng vòng', 44, 682, 10, '#5a6176', 'left');
  const pubx = 600;
  txt('PHÒNG', pubx, 628, 10, '#6a7186', 'left');
  uiButton(pubx, 636, 128, 32, lobby.public ? '● CÔNG KHAI' : '○ RIÊNG TƯ',
    lobby.public ? { size: 11, fill: 'rgba(77,255,136,0.18)', stroke: 'rgba(77,255,136,0.6)', text: '#8dffb0', hover: '#4dff88', hoverText: '#06210f' }
      : { size: 11, fill: 'rgba(255,255,255,0.08)', stroke: 'rgba(255,255,255,0.2)', text: '#cfd6e6' },
    host ? () => socket.emit('setPublic', !lobby.public) : null);
  uiButton(pubx + 140, 636, 132, 32, '⚙ CÀI ĐẶT', { size: 12, fill: 'rgba(255,255,255,0.1)', stroke: 'rgba(255,255,255,0.25)' }, openSettings);
  txt('1-4 chat nhanh trong trận', pubx + 206, 682, 10, '#5a6176', 'center');
  const ready = onlineCount() >= 2, bx = W - 44 - 300;
  if (host && ready) uiButton(bx, 620, 300, 54, 'BẮT ĐẦU  ▶',
    { size: 20, fill: '#4dff88', text: '#06210f', hover: '#9affbe', hoverText: '#06210f' }, () => socket.emit('startMatch'));
  else uiButton(bx, 620, 300, 54, !ready ? (host ? 'THÊM BOT HOẶC MỜI BẠN' : 'CẦN ÍT NHẤT 2 NGƯỜI') : `ĐỢI ${infoFor(lobby.host).name.toUpperCase()} BẮT ĐẦU...`, { size: 13 }, null);
  if (host && ready) txt('hoặc nhấn ENTER', bx + 150, 684, 10, '#6a7186');

  if (toastT > 0) {
    ctx.globalAlpha = Math.min(1, toastT * 2);
    ctx.font = 'bold 13px "Courier New", monospace';
    const tw = ctx.measureText(toast).width + 36;
    rr(W / 2 - tw / 2, 82, tw, 30, 15); ctx.fillStyle = 'rgba(255,216,74,0.96)'; ctx.fill();
    ctx.fillStyle = '#1a1400'; ctx.textAlign = 'center'; ctx.fillText(toast, W / 2, 102);
    ctx.globalAlpha = 1;
  }
  canvas.style.cursor = uiButtons.some(b => inRect(b, mouse.x, mouse.y)) ? 'pointer' : 'default';
}

function copyInvite() {
  if (!myRoomCode) return;
  const url = location.origin + '/?room=' + myRoomCode;
  const done = () => { toast = 'Đã copy: ' + url; toastT = 2.5; };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, () => { toast = 'Mã phòng: ' + myRoomCode; toastT = 2.5; });
  else { toast = 'Mã phòng: ' + myRoomCode; toastT = 2.5; }
}

function canvasPos(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
}
canvas.addEventListener('mousemove', e => { const p = canvasPos(e); mouse.x = p.x; mouse.y = p.y; });
canvas.addEventListener('mouseleave', () => { mouse.x = mouse.y = -1; });
canvas.addEventListener('mousedown', e => {
  if (!joined) return;
  const p = canvasPos(e);
  const b = uiButtons.find(btn => inRect(btn, p.x, p.y));
  if (b) { Audio8.unlock(); Audio8.play('click'); b.fn(); }
});

// =====================================================================
//  NETWORK STATE
// =====================================================================
const socket = io({ transports: ['websocket', 'polling'] });
const TPMS = 120 / 1000;      // server ticks per ms
// Others are drawn this far in the past; it grows/shrinks with the measured jitter of
// snapshot arrival so a late packet never leaves us without data (= no stutter).
let interpMs = 100, interpTarget = 100, jitPeak = 30, jitAvg = 10, lastSnapAt = 0;
const net = { underruns: 0, fps: 0, frames: 0, fpsT: 0, tickRate: 120, tickK: 0, tickT: 0, sendT: 0 };
let showDebug = false; // set from settings below
let joined = false, myPid = null, myRoomCode = null, ping = 0;
let curState = 'MENU';
let lobby = { code: '', state: 'MENU', mapIdx: 0, slots: [] };
const infoCache = new Map();
let snaps = [], newest = null, evQueue = [], clockOffset = null;

function infoFor(pid) {
  return infoCache.get(pid) || { name: '?', color: '#cccccc', dark: '#666666', acc: 'none', wins: 0 };
}
const isHost = () => myPid != null && lobby.host === myPid;
const BOT_DIFF = { easy: { label: 'DỄ', color: '#7dff9a' }, normal: { label: 'VỪA', color: '#ffd84a' }, hard: { label: 'KHÓ', color: '#ff7070' } };
const onlineCount = () => lobby.slots.filter(s => !s.off).length;

// prediction
let pred = null, pending = [], seq = 0, corrX = 0, corrY = 0, stepAcc = 0;
let prevPX = 0, prevPY = 0, renderAlpha = 1, outFirst = 0, outBits = [];

function resetWorld() {
  snaps = []; newest = null; evQueue = []; clockOffset = null;
  pred = null; pending = []; corrX = corrY = 0; particles = []; killFeed = []; outBits = [];
}
let reconnecting = false; // dropped mid-room: keep showing the match, rejoin in the background

function backToJoinScreen(msg) {
  joined = false; reconnecting = false; myPid = null; myRoomCode = null;
  lobby = { code: '', state: 'MENU', mapIdx: 0, host: null, slots: [] };
  infoCache.clear(); curState = 'MENU'; resetWorld(); pressed.clear();
  history.replaceState(null, '', location.pathname);
  joinErr.textContent = msg || '';
  joinOverlay.style.display = 'flex';
}

let prefs = {};
try { prefs = JSON.parse(localStorage.getItem('pb_prefs') || '{}') || {}; } catch (e) { prefs = {}; }
function savePrefs() { try { localStorage.setItem('pb_prefs', JSON.stringify(prefs)); } catch (e) { /* ignore */ } }

// ---- join overlay ----
const joinOverlay = document.getElementById('joinOverlay');
const nameInput = document.getElementById('nameInput');
const codeInput = document.getElementById('codeInput');
const joinErr = document.getElementById('joinErr');
const connStatus = document.getElementById('connStatus');
const tabCreate = document.getElementById('tabCreate'), tabJoin = document.getElementById('tabJoin');
const paneCreate = document.getElementById('paneCreate'), paneJoin = document.getElementById('paneJoin');
const tabList = document.getElementById('tabList'), paneList = document.getElementById('paneList');
let activeTab = 'create';
function setTab(t) {
  activeTab = t;
  tabCreate.classList.toggle('active', t === 'create'); tabJoin.classList.toggle('active', t === 'join');
  paneCreate.classList.toggle('active', t === 'create'); paneJoin.classList.toggle('active', t === 'join');
  tabList.classList.toggle('active', t === 'list'); paneList.classList.toggle('active', t === 'list');
  joinErr.textContent = '';
  if (t === 'join') codeInput.focus();
  if (t === 'list') refreshRooms();
}
tabCreate.onclick = () => setTab('create');
tabJoin.onclick = () => setTab('join');
tabList.onclick = () => setTab('list');
nameInput.value = prefs.name || '';
const urlRoom = new URLSearchParams(location.search).get('room');
if (urlRoom) { setTab('join'); codeInput.value = urlRoom.toUpperCase().slice(0, 4); }

let token = '';
try { token = sessionStorage.getItem('pb_token') || ''; } catch (e) { /* ignore */ }
const reloadedInRoom = !!(token && urlRoom); // this tab was already in that room: rejoin silently
if (!token) { token = Math.random().toString(36).slice(2) + Date.now().toString(36); try { sessionStorage.setItem('pb_token', token); } catch (e) { /* ignore */ } }
function joinPayload(extra) {
  prefs.name = nameInput.value.trim() || prefs.name || '';
  savePrefs();
  return Object.assign({ name: prefs.name, colorIdx: prefs.colorIdx, acc: prefs.acc, util: prefs.util, token }, extra);
}
function doCreate() { joinErr.textContent = ''; socket.emit('createRoom', joinPayload({ public: document.getElementById('publicCheck').checked })); }
function doJoin() {
  const code = codeInput.value.trim().toUpperCase();
  joinErr.textContent = '';
  if (code.length !== 4) { joinErr.textContent = 'Mã phòng gồm 4 ký tự.'; return; }
  socket.emit('joinRoom', joinPayload({ code }));
}
document.getElementById('createBtn').onclick = doCreate;
document.getElementById('joinBtn').onclick = doJoin;
nameInput.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); activeTab === 'create' ? doCreate() : activeTab === 'join' ? doJoin() : $('quickBtn').click(); } });
codeInput.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); doJoin(); } });
if (!urlRoom) nameInput.focus(); else if (nameInput.value) codeInput.focus(); else nameInput.focus();

function status(msg) { connStatus.textContent = msg; connStatus.style.display = msg ? 'block' : 'none'; }

socket.on('connect', () => {
  status('');
  measurePing();
  if (!myRoomCode && reloadedInRoom) myRoomCode = urlRoom.toUpperCase();
  if (myRoomCode) socket.emit('joinRoom', joinPayload({ code: myRoomCode })); // auto-rejoin after a drop / reload
});
socket.on('disconnect', reason => {
  net.disconnects = (net.disconnects || 0) + 1; net.lastReason = reason;
  // Don't throw the player back to the lobby screen for a blip: keep the last frame on screen,
  // drop only the prediction state, and rejoin the same slot as soon as the socket is back.
  if (joined && myRoomCode) reconnecting = true;
  else status('Mất kết nối - đang kết nối lại...');
  joined = false; pred = null; pending = []; outBits = [];
});
socket.on('kicked', msg => backToJoinScreen(msg));
socket.on('emote', d => {
  if (!joined) return;
  emotes.set(d.pid, { i: d.i, t: time });
  if (Audio8.ready) Audio8.play('emote', { vol: d.pid === myPid ? 1 : 0.7 });
});
socket.on('connect_error', () => status('Không kết nối được server - đang thử lại...'));
socket.on('notice', msg => { toast = msg; toastT = 2.5; });
socket.on('joinError', msg => backToJoinScreen(msg));
socket.on('joined', d => {
  myPid = d.pid; myRoomCode = d.code; joined = true; reconnecting = false; status('');
  joinOverlay.style.display = 'none';
  history.replaceState(null, '', '?room=' + d.code);
  nameInput.blur(); codeInput.blur();
});
socket.on('lobby', d => {
  if (!joined) return;
  lobby = d;
  infoCache.clear();
  for (const s of d.slots) {
    const c = COLORS[s.colorIdx] || COLORS[0];
    infoCache.set(s.pid, { name: s.name, color: c.color, dark: c.dark, acc: s.acc, wins: s.wins, off: s.off, kills: s.kills, team: s.team });
    if (s.pid === myPid) { prefs.colorIdx = s.colorIdx; prefs.acc = s.acc; prefs.util = s.util; savePrefs(); }
  }
  if (d.state === 'MENU' && curState !== 'MENU') resetWorld();
  curState = d.state;
});

socket.on('s', d => {
  if (!joined) return;
  const now = performance.now();
  if (d.s === 'MENU') { if (curState !== 'MENU') resetWorld(); curState = 'MENU'; return; }
  curState = d.s;
  const s = {
    k: d.k, state: d.s, mapIdx: d.m, roundNum: d.rn, winner: d.w, countdown: d.cd, bannerT: d.bn, shake: d.sh, nextIn: d.nx || 0, canSkip: !!d.sk,
    players: d.p.map(PBW.decPlayer), bullets: d.b.map(PBW.decBullet), crates: d.c.map(PBW.decCrate), shields: d.h.map(PBW.decShield), at: now,
    pickups: (d.pk || []).map(PBW.decPickup), mode: d.mo || 'ffa', target: d.tg || 5, timeLeft: d.tl || 0, teamWins: d.tw || [0, 0], winnerTeam: d.wt || 0,
  };
  if (lastSnapAt) {
    const dev = Math.abs(now - lastSnapAt - 1000 / 30);
    jitAvg += (dev - jitAvg) * 0.05;
    jitPeak = Math.max(jitPeak * 0.997, dev);
    interpTarget = clamp(45 + jitPeak * 1.2 + jitAvg, 70, 260);
  }
  lastSnapAt = now;
  if (now - net.tickT > 1000) { if (net.tickT) net.tickRate = (s.k - net.tickK) / ((now - net.tickT) / 1000); net.tickK = s.k; net.tickT = now; }
  // Estimate the server clock; lean on the fastest-arriving packets.
  const sample = s.k - now * TPMS;
  if (clockOffset === null || Math.abs(sample - clockOffset) > 60) clockOffset = sample;
  else clockOffset += (sample - clockOffset) * (sample > clockOffset ? 0.2 : 0.02);
  snaps.push(s);
  if (snaps.length > 60) snaps.shift();
  newest = s;
  const mine = s.players.find(p => p.id === myPid);
  if (s.state === 'ROUND_OVER' && lastSnapState !== 'ROUND_OVER' && mine) Audio8.play((s.mode === 'team' ? mine.team === s.winnerTeam : s.winner === myPid) ? 'win' : 'lose');
  if (s.state === 'MATCH_OVER' && lastSnapState !== 'MATCH_OVER') Audio8.play('champion');
  lastSnapState = s.state;

  const me = s.players.find(p => p.id === myPid);
  for (const ev of d.e) {
    if (me && ev.pr && ev.pid === myPid) continue; // dust / jumps / muzzle flash already shown by prediction
    evQueue.push(ev);
  }
  if (!me) { pred = null; pending = []; } // spectating
});
// Our own exact state follows every snapshot; prediction is reconciled against it.
socket.on('me', a => {
  if (!joined || !newest) return;
  const me = PBW.decPlayer(a);
  if (lastMeHp != null && me.alive && me.hp < lastMeHp - 0.5) Audio8.play('hurt', { throttle: 0.15, key: 'hurt' });
  lastMeHp = me.hp;
  const i = newest.players.findIndex(p => p.id === me.id);
  if (i < 0) return;
  newest.players[i] = me;
  reconcile(newest, me);
});

function measurePing() {
  if (!socket.connected) return;
  const t0 = performance.now();
  socket.emit('pg', () => { ping = Math.round(performance.now() - t0); });
}
setInterval(measurePing, 2000);

// ---- prediction / reconciliation for the local player ----
// The exact same playerStep the server runs (movement, aim, firing recoil, reload);
// only the bullets themselves come from the server.
function localEmit(type, data) { data.t = type; applyEvent(data); }
const envLive = { map: null, players: null, emit: localEmit, onFall: () => false, tick: 0,
  fire: (p, ang) => { localEmit(GUNS[p.gun].flame ? 'flame' : 'fire', PBW.fireFx(p, ang)); PBW.fireCore(p, ang); } };
const envReplay = { map: null, players: null, emit: null, onFall: () => false, fire: PBW.fireCore, tick: 0 };
const tapLive = p => PBW.tapUtility(p, localEmit), tapReplay = p => PBW.tapUtility(p, null);
// The server reports the tick of our last processed input; later inputs land one tick apart.
let predBaseTick = 0, predBaseSeq = 0, predTick = 0;
const tickForSeq = s => predBaseTick + (s - predBaseSeq);
function predictApply(p, b, snap, live, tick) {
  PBW.applyInputBits(p, b, snap.state, snap.countdown, live ? tapLive : tapReplay);
  if (snap.countdown > 0) return;
  const env = live ? envLive : envReplay;
  env.map = MAPS[snap.mapIdx]; env.players = snap.players; env.tick = tick;
  PBW.playerStep(p, STEP, env);
  if (live) predTick = tick;
}

function reconcile(s, me) {
  if (!me) { pred = null; pending = []; return; }
  while (pending.length && pending[0].s <= me.seq) pending.shift();
  const hadPred = !!pred, oldX = hadPred ? pred.x : 0, oldY = hadPred ? pred.y : 0;
  pred = Object.assign({}, me, { input: { left: false, right: false, down: false, jumpHeld: false } });
  predBaseTick = me.stepTick; predBaseSeq = me.seq; predTick = me.stepTick;
  for (const i of pending) { predictApply(pred, i.b, s, false, tickForSeq(i.s)); predTick = tickForSeq(i.s); }
  if (hadPred) {
    // keep what's on screen where it was and ease any difference out over a few frames
    const dx = pred.x - oldX, dy = pred.y - oldY;
    prevPX += dx; prevPY += dy; corrX -= dx; corrY -= dy;
    net.lastCorr = Math.hypot(dx, dy);
    if (corrX * corrX + corrY * corrY > 96 * 96) { corrX = corrY = 0; prevPX = pred.x; prevPY = pred.y; } // respawn: snap
  } else { prevPX = pred.x; prevPY = pred.y; corrX = corrY = 0; }
}

// ---- interpolation of the world ~100 ms in the past ----
const LERP_F = ['x', 'y', 'vx', 'vy', 'hp', 'hpLag', 'reload', 'spin', 'utilT', 'utilCd', 'utilHoldT', 'flash', 'invuln', 'squash', 'recoil', 'frozen', 'runPhase', 'armor', 'speedT', 'slowT'];
function lerpPlayer(pa, pb, t) {
  if (!pb || t <= 0) return pa;
  if (Math.abs(pb.x - pa.x) > 120 || Math.abs(pb.y - pa.y) > 120) return t < 0.5 ? pa : pb;
  const o = Object.assign({}, pa);
  for (const f of LERP_F) o[f] = pa[f] + (pb[f] - pa[f]) * t;
  o.aim = angLerp(pa.aim, pb.aim, t);
  return o;
}
function sampleWorld(rt, now) {
  if (!snaps.length) return null;
  let ai = -1;
  for (let i = snaps.length - 1; i >= 0; i--) if (snaps[i].k <= rt) { ai = i; break; }
  let a, b, t = 0, ext = 0;
  if (ai < 0) { a = b = snaps[0]; }
  else { a = snaps[ai]; b = snaps[ai + 1] || a; t = b.k > a.k ? clamp((rt - a.k) / (b.k - a.k), 0, 1) : 0; }
  if (a === b && ai >= 0 && rt > a.k) { ext = Math.min(rt - a.k, 8) / 120; net.underrun = true; }

  const pB = new Map(b.players.map(p => [p.id, p]));
  const players = [];
  for (const pa of a.players) {
    if (pa.id === myPid && pred) continue; // drawn from prediction (if we're reconnecting, show the server copy)
    const o = lerpPlayer(pa, pB.get(pa.id), t);
    players.push(ext && o.alive && o.frozen <= 0 ? Object.assign({}, o, { x: o.x + o.vx * ext, y: o.y + Math.min(o.vy, 400) * ext }) : o);
  }
  if (pred) {
    let ox = 0, oy = 0;
    const mv = pred.onMover >= 0 && MAPS[newest.mapIdx].movers[pred.onMover];
    if (mv) { const a1 = PBW.moverPos(mv, rt), b1 = PBW.moverPos(mv, predTick); ox = a1.x - b1.x; oy = a1.y - b1.y; }
    players.push(Object.assign({}, pred, {
      x: prevPX + (pred.x - prevPX) * renderAlpha + corrX + ox,
      y: prevPY + (pred.y - prevPY) * renderAlpha + corrY + oy,
    }));
  }
  players.sort((p, q) => p.id - q.id);

  const bB = new Map(b.bullets.map(x => [x.id, x]));
  const bullets = [];
  for (const ba of a.bullets) {
    if (ba.owner === myPid) continue;
    const bb = bB.get(ba.id);
    if (bb && Math.abs(bb.x - ba.x) < 300 && Math.abs(bb.y - ba.y) < 300)
      bullets.push(Object.assign({}, ba, { x: ba.x + (bb.x - ba.x) * t, y: ba.y + (bb.y - ba.y) * t, dist: ba.dist + (bb.dist - ba.dist) * t, seg: ba.seg + (bb.seg - ba.seg) * t, age: ba.age + (bb.age - ba.age) * t, vx: bb.vx, vy: bb.vy }));
    else bullets.push(ba);
  }
  // your own shots: newest state, extrapolated to "now" so they leave your gun without delay
  const ex = clamp((now - newest.at) / 1000, 0, 0.05);
  for (const bn of newest.bullets) if (bn.owner === myPid) bullets.push(Object.assign({}, bn, { x: bn.x + bn.vx * ex, y: bn.y + bn.vy * ex }));

  const hB = new Map(b.shields.map(x => [x.id, x]));
  const shields = a.shields.map(sa => {
    const sb = hB.get(sa.id);
    return sb ? Object.assign({}, sa, { r: sa.r + (sb.r - sa.r) * t, t: sa.t + (sb.t - sa.t) * t, flash: sa.flash + (sb.flash - sa.flash) * t }) : sa;
  });

  if (ai > 3) snaps.splice(0, ai - 3);
  return { players, bullets, shields, crates: a.crates, pickups: a.pickups, shake: a.shake + (b.shake - a.shake) * t };
}

function drawGameNotices(snap) {
  if (!snap.players.some(p => p.id === myPid)) {
    rr(W / 2 - 250, hudBottom + 30, 500, 34, 17); ctx.fillStyle = 'rgba(8,10,18,0.8)'; ctx.fill();
    txt('ĐANG XEM  ·  BẠN SẼ VÀO TỪ VÒNG SAU', W / 2, hudBottom + 53, 14, '#ffd84a');
  }
  if (toastT > 0) {
    ctx.font = 'bold 13px "Courier New", monospace';
    const tw = ctx.measureText(toast).width + 36;
    rr(W / 2 - tw / 2, hudBottom + 72, tw, 30, 15); ctx.fillStyle = 'rgba(255,216,74,0.96)'; ctx.fill();
    ctx.fillStyle = '#1a1400'; ctx.textAlign = 'center'; ctx.fillText(toast, W / 2, hudBottom + 92);
  }
}

function renderGame(now) {
  uiButtons = [];
  interpMs += (interpTarget - interpMs) * 0.02;
  const rt = now * TPMS + clockOffset - interpMs * TPMS;
  net.underrun = false;
  while (evQueue.length && evQueue[0].k <= rt) applyEvent(evQueue.shift());
  if (evQueue.length > 600) evQueue.splice(0, evQueue.length - 600);
  const w = sampleWorld(rt, now);
  if (!w) return;
  window.__w = w;
  const snap = newest, map = MAPS[snap.mapIdx];
  { const meP = w.players.find(p => p.id === myPid); hlMyTeam = meP ? meP.team : 0; }

  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  ctx.save();
  if (w.shake > 0 && settings.shake) ctx.translate(rand(-w.shake, w.shake) * 0.5, rand(-w.shake, w.shake) * 0.5);
  ctx.drawImage(map.bg, 0, 0);
  drawSkyFx(map);
  ctx.drawImage(map.layer, 0, 0);
  drawMechanics(map, rt);
  for (const c of w.crates) drawCrate(c);
  for (const k of w.pickups) drawPickup(k);
  drawShields(w.shields);
  w.players.forEach((p, i) => { if (p.id !== myPid) drawPlayer(p, i, infoFor(p.id), false); });
  w.players.forEach((p, i) => { if (p.id === myPid) drawPlayer(p, i, infoFor(p.id), true); });
  drawBullets(w.bullets);
  drawParticles();
  ctx.restore();
  drawHUD(w.players, snap);

  // `now` is the frame's start time and a snapshot can land after it, so the elapsed time can
  // come out slightly negative; that used to flash the GET READY panel for one frame mid-match.
  const el = Math.max(0, (now - snap.at) / 1000);
  const countdown = snap.countdown > 0 ? Math.max(0, snap.countdown - el) : 0;
  const bannerT = snap.countdown > 0 || snap.bannerT <= 0 ? 0 : Math.max(0, snap.bannerT - el);
  drawKillFeed();
  if (snap.state === 'PLAYING' && snap.mode === 'dm') drawRespawn(w.players);
  if (countdown > 0 && snap.state === 'PLAYING') {
    const n = Math.ceil(countdown);
    if (n !== lastBeep) { lastBeep = n; Audio8.play('beep'); }
  } else if (lastBeep > 0 && snap.state === 'PLAYING') { lastBeep = 0; Audio8.play('fight'); }
  if (countdown > 0 && snap.state === 'PLAYING') {
    const n = Math.ceil(countdown), f = countdown - Math.floor(countdown);
    rr(W / 2 - 170, H / 2 - 150, 340, 210, 16); ctx.fillStyle = 'rgba(8,10,18,0.55)'; ctx.fill();
    txt(snap.mode === 'dm' ? `DEATHMATCH · ${fmtTime(snap.timeLeft)}` : `ROUND ${snap.roundNum}  ·  ${MODES[snap.mode].name}`, W / 2, H / 2 - 116, 14, '#8890a4');
    txt(map.name.toUpperCase(), W / 2, H / 2 - 86, 26, '#ffffff');
    ctx.globalAlpha = 0.65 + 0.35 * f;
    txt(String(n), W / 2, H / 2 + 26, Math.round(80 + f * 24), ['#4dff88', '#ffd84a', '#ff5a5a'][n - 1] || '#ffffff');
    ctx.globalAlpha = 1;
    txt('GET READY', W / 2, H / 2 + 50, 14, '#cfd6e6');
  }
  if (bannerT > 0 && snap.state === 'PLAYING') {
    const t = bannerT / 0.9;
    ctx.globalAlpha = Math.min(1, t * 3);
    txt('FIGHT!', W / 2, H / 2, Math.round(64 + (1 - t) * 30), '#ffffff');
    ctx.globalAlpha = 1;
  }
  if (snap.state === 'ROUND_OVER') drawRoundOver(snap);
  if (snap.state === 'MATCH_OVER') drawMatchOver(snap);
  drawGameNotices(snap);
  if (net.underrun) net.underruns++;
  if (showDebug) drawDebug();
  canvas.style.cursor = uiButtons.some(b => inRect(b, mouse.x, mouse.y)) ? 'pointer' : 'default';
}

function drawDebug() {
  const lines = [
    `FPS ${net.fps}   ping ${ping}ms   ${socket.io.engine && socket.io.engine.transport ? socket.io.engine.transport.name : '?'}`,
    `server ${net.tickRate.toFixed(0)} tick/s   snapshot jitter avg ${jitAvg.toFixed(0)} / peak ${jitPeak.toFixed(0)}ms`,
    `buffer ${interpMs.toFixed(0)}ms   underruns ${net.underruns}   last correction ${(net.lastCorr || 0).toFixed(1)}px   pending ${pending.length}`,
    `reconnects ${net.disconnects || 0}${net.lastReason ? ' (' + net.lastReason + ')' : ''}`,
  ];
  ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(10, H - 114, 560, 84);
  lines.forEach((l, i) => txt(l, 18, H - 94 + i * 18, 12, net.tickRate < 110 ? '#ffb070' : '#9dffb0', 'left'));
}

// =====================================================================
//  INPUT - every original key set drives your one character
// =====================================================================
// The first key of each action can be rebound in Settings; the original P2/P3 keys stay as
// extras unless one of them was bound to another action.
const DEFAULT_KEYS = {
  left: ['KeyA', 'ArrowLeft', 'KeyJ'], right: ['KeyD', 'ArrowRight', 'KeyL'], jump: ['KeyW', 'ArrowUp', 'KeyI'],
  shoot: ['KeyS', 'ArrowDown', 'KeyK'], util: ['KeyF', 'Semicolon', 'ShiftLeft', 'ShiftRight'],
};
const ACTION_NAMES = { left: 'Sang trái', right: 'Sang phải', jump: 'Nhảy (×2)', shoot: 'Bắn (tự ngắm)', util: 'Kỹ năng / giữ nạp đạn' };
const RESERVED = new Set(['Escape', 'Enter', 'NumpadEnter', 'F3', 'KeyM', 'KeyN', 'Tab']);
const K_LEFT = new Set(), K_RIGHT = new Set(), K_JUMP = new Set(), K_SHOOT = new Set(), K_UTIL = new Set();
const KSETS = { left: K_LEFT, right: K_RIGHT, jump: K_JUMP, shoot: K_SHOOT, util: K_UTIL };
const KEYS_IN_USE = new Set();
const settings = { keys: {}, shake: true, net: false };
try { Object.assign(settings, JSON.parse(localStorage.getItem('pb_settings') || '{}')); } catch (e) { /* ignore */ }
function rebuildKeys() {
  const primary = {};
  for (const a in DEFAULT_KEYS) primary[a] = settings.keys[a] || DEFAULT_KEYS[a][0];
  const taken = new Set(Object.values(primary));
  KEYS_IN_USE.clear();
  for (const a in DEFAULT_KEYS) {
    KSETS[a].clear(); KSETS[a].add(primary[a]);
    for (const c of DEFAULT_KEYS[a].slice(1)) if (!taken.has(c)) KSETS[a].add(c);
    for (const c of KSETS[a]) KEYS_IN_USE.add(c);
  }
}
rebuildKeys();
function saveSettings() { try { localStorage.setItem('pb_settings', JSON.stringify(settings)); } catch (e) { /* ignore */ } }
const keyLabel = c => ({ ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/',
  ShiftLeft: 'Shift', ShiftRight: 'Shift phải', ControlLeft: 'Ctrl', ControlRight: 'Ctrl phải', AltLeft: 'Alt', Space: 'Space', BracketLeft: '[', BracketRight: ']' }[c]
  || c.replace(/^Key/, '').replace(/^Digit/, '').replace(/^Numpad/, 'Num '));
const PREVENT = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);
const isStart = c => c === 'Enter' || c === 'NumpadEnter' || c === 'Space';
const pressed = new Set();
const pend = { jump: false, ud: false, uu: false };
const held = set => { for (const c of set) if (pressed.has(c)) return true; return false; };

addEventListener('pointerdown', () => Audio8.unlock());
function toggleAudio(kind) {
  if (kind === 'music') Audio8.setMusic(!Audio8.state.music); else Audio8.setSfx(!Audio8.state.sfx);
  const on = kind === 'music' ? Audio8.state.music : Audio8.state.sfx;
  toast = (kind === 'music' ? 'Nhạc: ' : 'Âm thanh: ') + (on ? 'BẬT' : 'TẮT'); toastT = 1.6;
}
addEventListener('keydown', e => {
  Audio8.unlock();
  if (settingsOpen) { settingsKey(e); return; }
  if (e.target.tagName === 'INPUT') return;
  if (!e.repeat && e.code === 'KeyM') { toggleAudio('music'); return; }
  if (!e.repeat && e.code === 'KeyN') { toggleAudio('sfx'); return; }
  if (!joined) return;
  if (PREVENT.has(e.code)) e.preventDefault();
  pressed.add(e.code);
  if (e.repeat) return;
  if (curState === 'MENU') {
    if (K_UTIL.has(e.code)) socket.emit('setUtil', 1);
    else if (K_LEFT.has(e.code)) { if (isHost()) socket.emit('selectMap', -1); }
    else if (K_RIGHT.has(e.code)) { if (isHost()) socket.emit('selectMap', 1); }
    else if (e.code === 'KeyQ') socket.emit('setColor', -1);
    else if (e.code === 'KeyE') socket.emit('setColor', 1);
    else if (e.code === 'KeyZ') socket.emit('setAcc', -1);
    else if (e.code === 'KeyX') socket.emit('setAcc', 1);
    else if (isStart(e.code)) socket.emit('startMatch');
    return;
  }
  if (e.code === 'F3') { e.preventDefault(); showDebug = !showDebug; settings.net = showDebug; saveSettings(); return; }
  if (e.code === 'Escape') { socket.emit('toMenu'); return; }
  if ((curState === 'ROUND_OVER' || curState === 'MATCH_OVER') && (e.code === 'Enter' || e.code === 'NumpadEnter')) { socket.emit('nextRound'); return; }
  const dig = /^(?:Digit|Numpad)([1-8])$/.exec(e.code);
  if (dig && !KEYS_IN_USE.has(e.code)) { socket.emit('emote', +dig[1] - 1); return; }
  if (K_JUMP.has(e.code)) pend.jump = true;
  if (K_UTIL.has(e.code)) pend.ud = true;
});
addEventListener('keyup', e => {
  pressed.delete(e.code);
  if (!joined) return;
  if (K_UTIL.has(e.code) && curState === 'PLAYING') pend.uu = true;
});
function releaseAll() {
  const hadUtil = held(K_UTIL);
  pressed.clear();
  if (hadUtil && curState === 'PLAYING') pend.uu = true;
}
addEventListener('blur', releaseAll);
document.addEventListener('visibilitychange', () => { if (document.hidden) releaseAll(); });

function sampleBits() {
  let b = 0;
  if (held(K_LEFT)) b |= IN.LEFT;
  if (held(K_RIGHT)) b |= IN.RIGHT;
  if (held(K_SHOOT)) b |= IN.SHOOT;
  if (held(K_JUMP)) b |= IN.JUMP_HELD;
  if (pend.jump) b |= IN.JUMP_PRESS;
  if (pend.ud) b |= IN.UTIL_DOWN;
  if (pend.uu) b |= IN.UTIL_UP;
  pend.jump = pend.ud = pend.uu = false;
  return b;
}

// =====================================================================
//  SETTINGS MODAL - key rebinding, volumes, screen shake, net overlay
// =====================================================================
const settingsEl = document.getElementById('settings');
let settingsOpen = false, waitingKey = null;
const $ = id => document.getElementById(id);
function renderKeyRows() {
  const rows = $('keyRows');
  rows.innerHTML = '';
  for (const a in DEFAULT_KEYS) {
    const row = document.createElement('div'); row.className = 'srow';
    const name = document.createElement('span'); name.textContent = ACTION_NAMES[a];
    const b = document.createElement('button'); b.className = 'k' + (waitingKey === a ? ' wait' : ''); b.dataset.action = a;
    b.textContent = waitingKey === a ? 'nhấn phím...' : [...KSETS[a]].map(keyLabel).slice(0, 2).join('  /  ');
    b.onclick = () => { waitingKey = waitingKey === a ? null : a; renderKeyRows(); };
    row.append(name, b); rows.append(row);
  }
}
function syncSettingsUi() {
  const st = Audio8.state;
  for (const [id, k] of [['volMaster', 'master'], ['volMusic', 'musicVol'], ['volSfx', 'sfxVol']]) { $(id).value = Math.round(st[k] * 100); $(id + 'V').textContent = Math.round(st[k] * 100) + '%'; }
  $('musicOn').checked = st.music; $('sfxOn').checked = st.sfx;
  $('shakeOn').checked = settings.shake; $('netOn').checked = showDebug;
  renderKeyRows();
}
function openSettings() {
  releaseAll();
  settingsOpen = true; waitingKey = null;
  settingsEl.classList.add('open');
  syncSettingsUi();
}
function closeSettings() { settingsOpen = false; waitingKey = null; settingsEl.classList.remove('open'); pressed.clear(); }
function settingsKey(e) {
  if (!waitingKey) { if (e.code === 'Escape') { e.preventDefault(); closeSettings(); } return; }
  e.preventDefault();
  if (e.code === 'Escape') { waitingKey = null; renderKeyRows(); return; }
  if (RESERVED.has(e.code) || /^(?:Digit|Numpad)[1-8]$/.test(e.code)) { toast = 'Phím ' + keyLabel(e.code) + ' đã dành cho việc khác'; toastT = 2; return; }
  // taking a key another action uses swaps the two
  const cur = {};
  for (const a in DEFAULT_KEYS) cur[a] = settings.keys[a] || DEFAULT_KEYS[a][0];
  for (const a in cur) if (a !== waitingKey && cur[a] === e.code) settings.keys[a] = cur[waitingKey];
  settings.keys[waitingKey] = e.code;
  waitingKey = null;
  rebuildKeys(); saveSettings(); renderKeyRows();
}
for (const [id, k] of [['volMaster', 'master'], ['volMusic', 'musicVol'], ['volSfx', 'sfxVol']])
  $(id).addEventListener('input', () => { Audio8.unlock(); Audio8.setVolume(k, $(id).value / 100); $(id + 'V').textContent = $(id).value + '%'; });
$('musicOn').onchange = () => { Audio8.unlock(); Audio8.setMusic($('musicOn').checked); };
$('sfxOn').onchange = () => { Audio8.unlock(); Audio8.setSfx($('sfxOn').checked); };
$('shakeOn').onchange = () => { settings.shake = $('shakeOn').checked; saveSettings(); };
$('netOn').onchange = () => { showDebug = settings.net = $('netOn').checked; saveSettings(); };
$('setClose').onclick = closeSettings;
$('setReset').onclick = () => {
  settings.keys = {}; settings.shake = true; settings.net = false; showDebug = false;
  Audio8.setVolume('master', 0.8); Audio8.setVolume('musicVol', 0.6); Audio8.setVolume('sfxVol', 0.9); Audio8.setMusic(true); Audio8.setSfx(true);
  rebuildKeys(); saveSettings(); syncSettingsUi();
};
settingsEl.addEventListener('pointerdown', e => { if (e.target === settingsEl) closeSettings(); });
$('joinSettings').onclick = openSettings;
showDebug = !!settings.net;

// =====================================================================
//  PUBLIC ROOMS + QUICK PLAY (join screen)
// =====================================================================
const roomListEl = $('roomList');
let listTimer = 0;
function refreshRooms() {
  socket.emit('listRooms', list => {
    roomListEl.innerHTML = '';
    if (!list.length) { roomListEl.innerHTML = '<div class="empty">Chưa có phòng công khai nào.<br>Bấm CHƠI NHANH để tạo một phòng.</div>'; return; }
    for (const r of list) {
      const full = r.players >= r.max && r.state !== 'MENU';
      const el = document.createElement('div'); el.className = 'room' + (full ? ' full' : '');
      const code = document.createElement('b'); code.textContent = r.code;
      const meta = document.createElement('div'); meta.className = 'meta';
      const host = document.createElement('span'); host.textContent = r.host;
      meta.append('Chủ: ', host, document.createElement('br'), `${(MODES[r.mode] || MODES.ffa).name} · ${r.map} · ${r.state === 'MENU' ? 'đang chờ' : 'đang chơi'}`);
      const cnt = document.createElement('div'); cnt.className = 'cnt'; cnt.textContent = `${r.players}/${r.max}`;
      cnt.style.color = r.state === 'MENU' ? '#4dff88' : '#ffd84a';
      el.append(code, meta, cnt);
      if (!full) el.onclick = () => { codeInput.value = r.code; socket.emit('joinRoom', joinPayload({ code: r.code })); };
      roomListEl.append(el);
    }
  });
}
$('refreshBtn').onclick = refreshRooms;
$('quickBtn').onclick = () => { joinErr.textContent = ''; socket.emit('quickPlay', joinPayload()); };
setInterval(() => { if (!joined && activeTab === 'list' && socket.connected && ++listTimer % 5 === 0) refreshRooms(); }, 1000);

// =====================================================================
//  MAIN LOOP - fixed 120 Hz input/prediction steps, render every frame
// =====================================================================
let lastFrame = performance.now();
let lastRenderError = '';
let lastBeep = 0, lastReload = 0, lastMeHp = null, lastSnapState = '';
function frame(now) {
  requestAnimationFrame(frame); // schedule first: a drawing error must never freeze the game
  try { tick(now); } catch (err) {
    for (let i = 0; i < 8; i++) ctx.restore(); // unwind any save() left open by the failed draw
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    if (String(err) !== lastRenderError) { lastRenderError = String(err); console.error(err); }
  }
}
function tick(now) {
  const dt = clamp((now - lastFrame) / 1000, 0, 0.1); // rAF's first timestamp can predate script start
  lastFrame = now;
  time += dt;
  toastT = Math.max(0, toastT - dt);

  net.frames++;
  if (now - net.fpsT > 1000) { net.fps = Math.round(net.frames * 1000 / (now - net.fpsT)); net.frames = 0; net.fpsT = now; }

  stepAcc = Math.min(stepAcc + dt, 0.1);
  if (joined && pred && newest && curState !== 'MENU') {
    while (stepAcc >= STEP) {
      stepAcc -= STEP;
      const b = sampleBits();
      seq++;
      if (!outBits.length) outFirst = seq;
      outBits.push(b);
      pending.push({ s: seq, b });
      prevPX = pred.x; prevPY = pred.y;
      predictApply(pred, b, newest, true, tickForSeq(seq));
    }
    if (outBits.length >= 2 || (outBits.length && now - net.sendT > 20)) {
      socket.emit('in', [outFirst, ...outBits]);
      outBits = []; net.sendT = now;
    }
    if (pending.length > 240) pending.splice(0, pending.length - 240);
  } else {
    stepAcc %= STEP;
    outBits = [];
    pend.jump = pend.ud = pend.uu = false;
  }
  renderAlpha = stepAcc / STEP;
  if (pred) {
    if (pred.reload > 0 && lastReload <= 0) Audio8.play('reload');
    else if (pred.reload <= 0 && lastReload > 0 && pred.alive) Audio8.play('reloaded');
    lastReload = pred.reload;
  } else lastReload = 0;
  Audio8.setSong((!joined && !reconnecting) || curState === 'MENU' ? 'lobby' : THEMES[MAPS[(newest || lobby).mapIdx].theme] ? MAPS[(newest || lobby).mapIdx].theme : 'lobby');
  const k = Math.exp(-dt * 14);
  corrX *= k; corrY *= k;
  updateParticles(dt);

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  if (!joined && !reconnecting) renderAttract();
  else if (curState === 'MENU') renderLobby();
  else if (newest && clockOffset !== null) renderGame(now);
  else if (reconnecting) renderAttract();
  // otherwise a match is just starting and its first snapshot is a few ms away: keep the last frame
  if (reconnecting) drawReconnectBanner();
}
requestAnimationFrame(frame);
