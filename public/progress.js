'use strict';
// =====================================================================
//  PIXEL BRAWL - player progression (kept on this device, localStorage)
//  XP after every match, levels, cosmetic unlocks, 3 daily quests.
// =====================================================================
window.Progress = (() => {
  const MAX_LVL = 50;
  const need = l => 100 + (l - 1) * 60; // XP from level l to l+1
  // cosmetics that need a level (everything else is free)
  const ACC_LVL = { tophat: 2, horns: 5, bunny: 8, mohawk: 11, halo: 15, crown: 18 };
  const COLOR_LVL = { 8: 4, 9: 7, 10: 10, 11: 13 };
  const QUEST_POOL = [
    { id: 'kills', text: n => `Hạ gục ${n} đối thủ`, n: [8, 12, 15], xp: 120 },
    { id: 'gun', text: (n, g) => `Hạ ${n} người bằng ${g}`, n: [2, 3, 4], xp: 160, guns: ['shotgun', 'sniper', 'rocket', 'flamer', 'frost', 'boomerang', 'railgun', 'minigun', 'revolver', 'grenade'] },
    { id: 'rounds', text: n => `Thắng ${n} vòng / trận`, n: [2, 3, 4], xp: 140 },
    { id: 'pickups', text: n => `Nhặt ${n} vật phẩm (máu / giáp / tốc độ)`, n: [4, 6, 8], xp: 100 },
    { id: 'matches', text: n => `Chơi hết ${n} trận`, n: [2, 3], xp: 120 },
    { id: 'dmg', text: n => `Gây ${n} sát thương`, n: [400, 700, 1000], xp: 130 },
    { id: 'caps', text: n => `Cướp ${n} cờ (chế độ Cướp cờ)`, n: [1, 2], xp: 180 },
    { id: 'infects', text: n => `Cắn ${n} người khi là zombie`, n: [3, 5], xp: 160 },
    { id: 'hill', text: n => `Giữ đồi ${n} giây (Vua ngọn đồi)`, n: [30, 60], xp: 160 },
  ];

  const st = { xp: 0, kfx: 'none', quests: null, total: { kills: 0, matches: 0, wins: 0 } };
  try { Object.assign(st, JSON.parse(localStorage.getItem('pb_profile') || '{}')); } catch (e) { /* ignore */ }
  const save = () => { try { localStorage.setItem('pb_profile', JSON.stringify(st)); } catch (e) { /* ignore */ } };

  function levelInfo(xp = st.xp) {
    let l = 1, rest = xp;
    while (l < MAX_LVL && rest >= need(l)) { rest -= need(l); l++; }
    return { lvl: l, into: rest, need: l < MAX_LVL ? need(l) : 1, max: l >= MAX_LVL };
  }
  const level = () => levelInfo().lvl;

  // ---- daily quests: the same 3 for everyone on a given day ----
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
  function seeded(str) { let h = 2166136261; for (const ch of str) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909)) >>> 0) / 4294967296; }
  function ensureQuests() {
    const day = today();
    if (st.quests && st.quests.day === day) return;
    const R = seeded(day), pool = QUEST_POOL.slice(), list = [];
    while (list.length < 3) {
      const q = pool.splice(Math.floor(R() * pool.length), 1)[0];
      const n = q.n[Math.floor(R() * q.n.length)], gun = q.guns ? q.guns[Math.floor(R() * q.guns.length)] : null;
      list.push({ id: q.id, n, gun, prog: 0, done: false });
    }
    st.quests = { day, list };
    save();
  }
  ensureQuests();
  function questText(q, gunName) { const def = QUEST_POOL.find(d => d.id === q.id); return def.text(q.n, q.gun ? gunName(q.gun) : ''); }
  const questXp = q => QUEST_POOL.find(d => d.id === q.id).xp;

  // listeners: onLevel(newLvl, unlocks), onQuest(quest, xp)
  const hooks = { level: [], quest: [] };
  function addXp(n) {
    const before = level();
    st.xp += Math.max(0, Math.round(n));
    save();
    const after = level();
    if (after > before) hooks.level.forEach(f => f(after, unlocksAt(before + 1, after)));
    return after - before;
  }
  // progress a quest kind; extra = gun key for 'gun'
  function track(id, amount = 1, gun = null) {
    ensureQuests();
    for (const q of st.quests.list) {
      if (q.done) continue;
      if (q.id === 'kills' && id === 'kill') q.prog += amount;
      else if (q.id === 'gun' && id === 'kill' && gun === q.gun) q.prog += amount;
      else if (q.id === id) q.prog += amount;
      else continue;
      if (q.prog >= q.n) { q.prog = q.n; q.done = true; const xp = questXp(q); hooks.quest.forEach(f => f(q, xp)); addXp(xp); }
    }
    save();
  }
  function unlocksAt(from, to) {
    const out = [];
    for (const [k, l] of Object.entries(ACC_LVL)) if (l >= from && l <= to) out.push({ kind: 'acc', key: k });
    for (const [k, l] of Object.entries(COLOR_LVL)) if (l >= from && l <= to) out.push({ kind: 'color', key: +k });
    for (const [k, v] of Object.entries(PB.KILL_FX)) if (v.lvl >= from && v.lvl <= to && v.lvl > 1) out.push({ kind: 'kfx', key: k });
    return out;
  }
  const accLocked = a => (ACC_LVL[a] || 1) > level();
  const colorLocked = i => (COLOR_LVL[i] || 1) > level();
  const kfxLocked = k => (PB.KILL_FX[k] ? PB.KILL_FX[k].lvl : 99) > level();
  function setKfx(k) { if (!kfxLocked(k)) { st.kfx = k; save(); } }

  return {
    state: st, level, levelInfo, addXp, track, ensureQuests, questText, questXp, setKfx, unlocksAt,
    accLocked, colorLocked, kfxLocked, ACC_LVL, COLOR_LVL,
    onLevel: f => hooks.level.push(f), onQuest: f => hooks.quest.push(f),
    get quests() { ensureQuests(); return st.quests.list; },
  };
})();
