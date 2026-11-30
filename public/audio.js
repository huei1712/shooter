'use strict';
// =====================================================================
//  PIXEL BRAWL - procedural audio (Web Audio, no sound files)
//  Sound effects are synthesised from filtered noise + oscillators;
//  music is a small chiptune sequencer with a progression per map theme.
// =====================================================================
window.Audio8 = (() => {
  let ac = null, sfxBus = null, musicBus = null, noiseBuf = null, master = null;
  const sfxGain = () => (st.sfx ? st.sfxVol : 0), musicGain = () => (st.music ? st.musicVol / 3 : 0);
  let voices = 0;
  const MAX_VOICES = 32;
  const st = { sfx: true, music: true, master: 0.8, musicVol: 0.6, sfxVol: 0.9 };
  try { Object.assign(st, JSON.parse(localStorage.getItem('pb_audio') || '{}')); } catch (e) { /* ignore */ }
  const save = () => { try { localStorage.setItem('pb_audio', JSON.stringify(st)); } catch (e) { /* ignore */ } };
  const clampPan = v => Math.max(-1, Math.min(1, v || 0));

  // Browsers only allow audio after a user gesture: call this from key/mouse handlers.
  function unlock() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ac = new AC();
      master = ac.createGain(); master.gain.value = st.master; master.connect(ac.destination);
      const comp = ac.createDynamicsCompressor();
      comp.threshold.value = -16; comp.ratio.value = 5; comp.attack.value = 0.003; comp.release.value = 0.15;
      comp.connect(master);
      sfxBus = ac.createGain(); sfxBus.gain.value = sfxGain(); sfxBus.connect(comp);
      musicBus = ac.createGain(); musicBus.gain.value = musicGain(); musicBus.connect(comp);
      noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      setInterval(scheduleMusic, 25);
    }
    if (ac.state === 'suspended') ac.resume();
  }

  function dest(bus, pan) {
    if (pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = clampPan(pan); p.connect(bus); return p; }
    return bus;
  }
  function envGain(t, vol, attack, dur) {
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    return g;
  }
  // oscillator blip: { type, f0, f1, dur, vol, pan, delay, attack }
  function tone(o, bus = sfxBus) {
    const t = ac.currentTime + (o.delay || 0);
    const osc = ac.createOscillator(), g = envGain(t, o.vol, o.attack || 0.004, o.dur);
    osc.type = o.type || 'square';
    osc.frequency.setValueAtTime(o.f0, t);
    if (o.f1) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f1), t + o.dur);
    osc.connect(g); g.connect(dest(bus, o.pan));
    voices++; osc.onended = () => voices--;
    osc.start(t); osc.stop(t + o.dur + 0.03);
  }
  // filtered noise burst: { filter, f0, f1, q, dur, vol, pan, delay, attack }
  function hiss(o, bus = sfxBus) {
    const t = ac.currentTime + (o.delay || 0);
    const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = envGain(t, o.vol, o.attack || 0.002, o.dur);
    src.buffer = noiseBuf; src.loop = true;
    f.type = o.filter || 'lowpass'; f.Q.value = o.q || 0.8;
    f.frequency.setValueAtTime(o.f0, t);
    if (o.f1) f.frequency.exponentialRampToValueAtTime(Math.max(20, o.f1), t + o.dur);
    src.connect(f); f.connect(g); g.connect(dest(bus, o.pan));
    voices++; src.onended = () => voices--;
    src.start(t, Math.random() * 0.8); src.stop(t + o.dur + 0.03);
  }

  // ---- sound recipes: each returns a list of layers ----
  const GUN = {
    pistol:   [['h', { filter: 'bandpass', f0: 2400, f1: 700, q: 1.1, dur: 0.09, vol: 0.32 }], ['t', { f0: 260, f1: 90, dur: 0.06, vol: 0.1 }]],
    revolver: [['h', { f0: 3200, f1: 300, dur: 0.22, vol: 0.45 }], ['t', { type: 'triangle', f0: 180, f1: 50, dur: 0.12, vol: 0.25 }]],
    smg:      [['h', { filter: 'bandpass', f0: 2800, f1: 1200, q: 1.4, dur: 0.05, vol: 0.2 }]],
    rifle:    [['h', { filter: 'bandpass', f0: 2200, f1: 600, q: 0.9, dur: 0.08, vol: 0.27 }], ['t', { f0: 200, f1: 80, dur: 0.05, vol: 0.08 }]],
    burst:    [['h', { filter: 'bandpass', f0: 2600, f1: 900, q: 1, dur: 0.07, vol: 0.25 }], ['t', { type: 'triangle', f0: 340, f1: 120, dur: 0.05, vol: 0.1 }]],
    shotgun:  [['h', { f0: 1800, f1: 150, dur: 0.3, vol: 0.55 }], ['t', { type: 'triangle', f0: 110, f1: 40, dur: 0.18, vol: 0.35 }]],
    minigun:  [['h', { filter: 'bandpass', f0: 3200, f1: 1600, q: 1.6, dur: 0.04, vol: 0.14 }]],
    sniper:   [['h', { filter: 'highpass', f0: 3500, dur: 0.06, vol: 0.5 }], ['h', { f0: 900, f1: 120, dur: 0.55, vol: 0.32, delay: 0.02 }], ['t', { type: 'sawtooth', f0: 1400, f1: 200, dur: 0.1, vol: 0.1 }]],
    railgun:  [['t', { type: 'sawtooth', f0: 180, f1: 2400, dur: 0.22, vol: 0.18 }], ['h', { filter: 'highpass', f0: 2500, f1: 6000, dur: 0.25, vol: 0.18 }], ['t', { type: 'sine', f0: 90, f1: 40, dur: 0.3, vol: 0.3 }]],
    grenade:  [['t', { type: 'sine', f0: 160, f1: 70, dur: 0.14, vol: 0.4 }], ['h', { f0: 700, f1: 200, dur: 0.12, vol: 0.2 }]],
    frost:    [['t', { type: 'sine', f0: 2200, f1: 3400, dur: 0.06, vol: 0.07 }], ['h', { filter: 'highpass', f0: 5000, dur: 0.05, vol: 0.08 }]],
    boomerang:[['h', { filter: 'bandpass', f0: 700, f1: 1500, q: 2, dur: 0.22, vol: 0.2 }], ['t', { type: 'triangle', f0: 300, f1: 500, dur: 0.12, vol: 0.08 }]],
    thunder:  [['t', { type: 'sawtooth', f0: 90, f1: 1800, dur: 0.12, vol: 0.2 }], ['h', { f0: 4000, f1: 300, dur: 0.45, vol: 0.4 }], ['t', { type: 'sine', f0: 70, f1: 30, dur: 0.4, vol: 0.4 }]],
    rocket:   [['h', { filter: 'bandpass', f0: 400, f1: 1800, q: 0.7, dur: 0.4, vol: 0.32 }], ['t', { type: 'sawtooth', f0: 110, f1: 55, dur: 0.25, vol: 0.12 }]],
  };
  const SFX = {
    flame:     [['h', { filter: 'bandpass', f0: 900, f1: 500, q: 0.6, dur: 0.12, vol: 0.12 }]],
    explode:   [['h', { f0: 1200, f1: 60, dur: 0.9, vol: 0.75, attack: 0.003 }], ['t', { type: 'sine', f0: 90, f1: 28, dur: 0.7, vol: 0.6 }]],
    jump:      [['t', { f0: 280, f1: 620, dur: 0.09, vol: 0.07 }]],
    jump2:     [['t', { f0: 460, f1: 980, dur: 0.1, vol: 0.07 }], ['h', { filter: 'highpass', f0: 2000, dur: 0.08, vol: 0.05 }]],
    land:      [['h', { f0: 400, f1: 120, dur: 0.07, vol: 0.12 }]],
    hit:       [['h', { filter: 'bandpass', f0: 1300, f1: 500, q: 1.5, dur: 0.06, vol: 0.2 }], ['t', { f0: 220, f1: 110, dur: 0.06, vol: 0.08 }]],
    hurt:      [['t', { f0: 190, f1: 80, dur: 0.16, vol: 0.2 }], ['h', { f0: 900, f1: 200, dur: 0.1, vol: 0.15 }]],
    ricochet:  [['t', { type: 'sine', f0: 2600, f1: 1700, dur: 0.06, vol: 0.05 }]],
    shieldHit: [['t', { type: 'sine', f0: 1500, f1: 900, dur: 0.12, vol: 0.12 }]],
    ko:        [['t', { f0: 700, f1: 90, dur: 0.55, vol: 0.2 }], ['h', { f0: 2000, f1: 200, dur: 0.4, vol: 0.25 }], ['t', { type: 'triangle', f0: 120, f1: 40, dur: 0.5, vol: 0.3 }]],
    myDeath:   [['t', { type: 'sawtooth', f0: 400, f1: 50, dur: 0.9, vol: 0.2 }], ['h', { f0: 1500, f1: 100, dur: 0.6, vol: 0.3 }]],
    pickup:    [['t', { f0: 660, dur: 0.07, vol: 0.12 }], ['t', { f0: 880, dur: 0.07, vol: 0.12, delay: 0.06 }], ['t', { f0: 1320, dur: 0.12, vol: 0.12, delay: 0.12 }]],
    crate:     [['t', { type: 'sine', f0: 880, f1: 1320, dur: 0.18, vol: 0.08 }]],
    reload:    [['h', { filter: 'highpass', f0: 3000, dur: 0.025, vol: 0.18 }], ['h', { filter: 'bandpass', f0: 1800, dur: 0.03, vol: 0.14, delay: 0.09 }]],
    reloaded:  [['h', { filter: 'highpass', f0: 2500, dur: 0.03, vol: 0.2 }], ['t', { f0: 900, dur: 0.04, vol: 0.06, delay: 0.03 }]],
    beep:      [['t', { f0: 440, dur: 0.14, vol: 0.14 }]],
    fight:     [['t', { f0: 880, dur: 0.32, vol: 0.16 }], ['t', { f0: 1320, dur: 0.32, vol: 0.08 }]],
    win:       [[523, 0], [659, 0.1], [784, 0.2], [1047, 0.32]].map(([f, d]) => ['t', { f0: f, dur: 0.22, vol: 0.13, delay: d }]),
    lose:      [[392, 0], [330, 0.14], [262, 0.3]].map(([f, d]) => ['t', { type: 'triangle', f0: f, dur: 0.28, vol: 0.18, delay: d }]),
    click:     [['t', { f0: 1100, dur: 0.03, vol: 0.06 }]],
    // utilities
    shield:    [['t', { type: 'sine', f0: 280, f1: 620, dur: 0.35, vol: 0.18 }], ['t', { type: 'triangle', f0: 1200, f1: 1600, dur: 0.3, vol: 0.05 }]],
    deflect:   [['t', { type: 'triangle', f0: 900, f1: 1400, dur: 0.25, vol: 0.12 }], ['h', { filter: 'highpass', f0: 4000, dur: 0.2, vol: 0.06 }]],
    strength:  [['t', { type: 'sawtooth', f0: 90, f1: 180, dur: 0.35, vol: 0.16 }], ['t', { f0: 180, f1: 360, dur: 0.3, vol: 0.06 }]],
    dash:      [['h', { filter: 'bandpass', f0: 500, f1: 3000, q: 1, dur: 0.2, vol: 0.3 }]],
    heal:      [[523, 0], [659, 0.08], [784, 0.16]].map(([f, d]) => ['t', { type: 'sine', f0: f, dur: 0.25, vol: 0.13, delay: d }]),
    cloak:     [['t', { type: 'sine', f0: 1400, f1: 300, dur: 0.45, vol: 0.12 }], ['h', { filter: 'highpass', f0: 5000, f1: 2000, dur: 0.4, vol: 0.05 }]],
    jetpack:   [['h', { f0: 300, f1: 1200, dur: 0.3, vol: 0.22 }]],
    jet:       [['h', { f0: 600, dur: 0.09, vol: 0.07 }]],
    pk:        [['t', { type: 'sine', f0: 520, f1: 1040, dur: 0.12, vol: 0.14 }], ['t', { type: 'triangle', f0: 1040, f1: 1560, dur: 0.16, vol: 0.08, delay: 0.08 }]],
    pad:       [['t', { type: 'square', f0: 180, f1: 900, dur: 0.18, vol: 0.1 }], ['h', { filter: 'bandpass', f0: 600, f1: 2000, dur: 0.12, vol: 0.08 }]],
    tp:        [['t', { type: 'sine', f0: 1800, f1: 220, dur: 0.3, vol: 0.13 }], ['t', { type: 'triangle', f0: 400, f1: 1600, dur: 0.25, vol: 0.06, delay: 0.05 }]],
    frost:     [['t', { type: 'sine', f0: 3000, f1: 1800, dur: 0.08, vol: 0.05 }]],
    catch:     [['h', { filter: 'highpass', f0: 2600, dur: 0.03, vol: 0.18 }], ['t', { f0: 700, dur: 0.05, vol: 0.06, delay: 0.02 }]],
    emote:     [['t', { type: 'sine', f0: 990, dur: 0.06, vol: 0.08 }], ['t', { type: 'sine', f0: 1320, dur: 0.08, vol: 0.08, delay: 0.06 }]],
    champion:  [[523, 0], [659, 0.12], [784, 0.24], [1047, 0.36], [784, 0.52], [1047, 0.64]].map(([f, d]) => ['t', { f0: f, dur: 0.3, vol: 0.14, delay: d }]),
    event:     [[392, 0], [523, 0.12], [392, 0.24], [523, 0.36]].map(([f, d]) => ['t', { type: 'square', f0: f, dur: 0.1, vol: 0.12, delay: d }]),
    hill:      [['t', { type: 'triangle', f0: 660, f1: 990, dur: 0.25, vol: 0.12 }], ['t', { type: 'triangle', f0: 990, dur: 0.2, vol: 0.08, delay: 0.2 }]],
    capture:   [[523, 0], [659, 0.08], [784, 0.16], [1047, 0.24], [1319, 0.36]].map(([f, d]) => ['t', { f0: f, dur: 0.2, vol: 0.13, delay: d }]),
    flagTake:  [['t', { type: 'square', f0: 880, f1: 440, dur: 0.12, vol: 0.12 }], ['t', { type: 'square', f0: 880, f1: 440, dur: 0.12, vol: 0.12, delay: 0.14 }]],
    flagReturn:[['t', { type: 'triangle', f0: 440, f1: 880, dur: 0.2, vol: 0.12 }]],
    infect:    [['t', { type: 'sawtooth', f0: 160, f1: 60, dur: 0.4, vol: 0.18 }], ['h', { filter: 'bandpass', f0: 500, f1: 200, q: 2, dur: 0.35, vol: 0.2 }]],
    noUtil:    [['t', { f0: 160, dur: 0.08, vol: 0.08 }]],
  };

  const last = {};
  // play(name | {gun}, { pan, vol, throttle, key })
  function play(name, o = {}) {
    if (!ac || !st.sfx || ac.state !== 'running' || voices > MAX_VOICES) return;
    if (o.throttle) {
      const k = o.key || name, now = ac.currentTime;
      if (last[k] && now - last[k] < o.throttle) return;
      last[k] = now;
    }
    const layers = o.gun ? GUN[o.gun] : SFX[name];
    if (!layers) return;
    const vol = o.vol == null ? 1 : o.vol;
    for (const [kind, p] of layers) {
      const q = Object.assign({}, p, { vol: p.vol * vol, pan: o.pan || 0 });
      if (kind === 't') tone(q); else hiss(q);
    }
  }

  // ---- music: 16th-note chiptune sequencer, one progression per theme ----
  const m = n => 440 * Math.pow(2, (n - 69) / 12);
  const SONGS = {
    lobby: { bpm: 96, lead: 'triangle', drums: false, prog: [[48, 52, 55, 59], [45, 48, 52, 55], [41, 45, 48, 52], [43, 47, 50, 53]] },
    grass: { bpm: 132, lead: 'square', drums: true, prog: [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]] },
    brick: { bpm: 124, lead: 'square', drums: true, prog: [[50, 53, 57], [46, 50, 53], [48, 52, 55], [45, 48, 52]] },
    sky:   { bpm: 136, lead: 'square', drums: true, prog: [[48, 52, 55], [43, 47, 50], [45, 48, 52], [41, 45, 48]] },
    metal: { bpm: 140, lead: 'square', drums: true, prog: [[52, 55, 59], [48, 52, 55], [50, 54, 57], [47, 51, 54]] },
    snow:  { bpm: 116, lead: 'triangle', drums: true, prog: [[54, 57, 61], [50, 54, 57], [45, 49, 52], [52, 56, 59]] },
    lava:  { bpm: 146, lead: 'square', drums: true, prog: [[48, 51, 55], [44, 48, 51], [46, 50, 53], [43, 47, 50]] },
    sand:  { bpm: 128, lead: 'square', drums: true, prog: [[50, 53, 57], [51, 55, 58], [50, 53, 57], [48, 52, 55]] },
    lab:   { bpm: 120, lead: 'triangle', drums: true, prog: [[52, 55, 59, 62], [48, 52, 55, 59], [50, 53, 57, 60], [47, 50, 54, 57]] },
    neon:  { bpm: 112, lead: 'sawtooth', drums: true, prog: [[45, 48, 52], [41, 45, 48], [48, 52, 55], [43, 47, 50]] },
  };
  const ARP = [0, 1, 2, 1, 0, 2, 1, 2, 0, 1, 2, 3, 2, 1, 0, 1];
  let song = null, songKey = '', step = 0, nextT = 0;
  function setSong(key) {
    if (key === songKey) return;
    songKey = key; song = SONGS[key] || null; step = 0;
    if (ac) nextT = ac.currentTime + 0.05;
  }
  function scheduleMusic() {
    if (!ac || !song || ac.state !== 'running') return;
    const sixteenth = 60 / song.bpm / 4;
    if (nextT < ac.currentTime - 0.2) nextT = ac.currentTime + 0.05; // tab was asleep
    while (nextT < ac.currentTime + 0.15) {
      const bar = Math.floor(step / 16) % song.prog.length, s = step % 16, chord = song.prog[bar];
      const at = nextT - ac.currentTime;
      if (s % 4 === 0 || s === 6 || s === 14)
        tone({ type: 'triangle', f0: m(chord[0] - 12 + (s === 6 || s === 14 ? 7 : 0)), dur: sixteenth * 1.8, vol: 0.32, delay: at }, musicBus);
      if (song.drums || s % 2 === 0) {
        const n = chord[ARP[s] % chord.length] + 12;
        tone({ type: song.lead, f0: m(n), dur: sixteenth * 0.9, vol: song.lead === 'sawtooth' ? 0.06 : 0.08, delay: at }, musicBus);
      }
      if (song.drums) {
        if (s === 0 || s === 8 || s === 10) tone({ type: 'sine', f0: 140, f1: 40, dur: 0.12, vol: 0.5, delay: at }, musicBus);
        if (s === 4 || s === 12) hiss({ filter: 'bandpass', f0: 1800, q: 0.7, dur: 0.12, vol: 0.22, delay: at }, musicBus);
        if (s % 2 === 1) hiss({ filter: 'highpass', f0: 7000, dur: 0.03, vol: 0.08, delay: at }, musicBus);
      }
      nextT += sixteenth; step++;
    }
  }

  function apply() {
    if (!ac) return;
    master.gain.setTargetAtTime(st.master, ac.currentTime, 0.02);
    sfxBus.gain.setTargetAtTime(sfxGain(), ac.currentTime, 0.02);
    musicBus.gain.setTargetAtTime(musicGain(), ac.currentTime, 0.05);
  }
  function setSfx(on) { st.sfx = on; save(); apply(); }
  function setMusic(on) { st.music = on; save(); apply(); }
  // volume levels 0..1: 'master' | 'musicVol' | 'sfxVol'
  function setVolume(kind, v) { st[kind] = Math.max(0, Math.min(1, +v || 0)); save(); apply(); }

  return { unlock, play, setSong, setSfx, setMusic, setVolume, state: st, get ready() { return !!ac && ac.state === 'running'; } };
})();
