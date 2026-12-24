import { CLASS_BUFF, RES_CAP } from './buffs.js';
import { applyPerks } from './perks.js';
// Состояние героя, сохранение, характеристики.
import { CLASSES, MAX_RANK, MAX_EXT } from './classes.js';
import { SLOTS, makeItem, fixConch, rescaleOld, UNIQUE_BY_ID, setUid, getUid, setLootDiff } from './items.js';
import { villageX } from './world.js';

const SAVE_KEY = 'asheron-save-v2';

export const bus = {
  h: {},
  on(n, f) { (this.h[n] ||= []).push(f); },
  emit(n, ...a) { (this.h[n] || []).forEach((f) => f(...a)); },
};

export const rnd = (a, b) => a + Math.random() * (b - a);
export const rint = (a, b) => Math.floor(rnd(a, b + 1));
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

export const H = { s: null };
export const BAG_SIZE = 30;
export const cls = (s = H.s) => ({ id: s.cls, ...CLASSES[s.cls] });

export function newHero(clsId) {
  const C = { id: clsId, ...CLASSES[clsId] };
  const skills = {};
  Object.keys(C.skills).forEach((id) => (skills[id] = { r: 0, e: [0, 0, 0] }));
  skills[C.start].r = 1;
  const w = makeItem(1, 0, 'weapon', C);
  w.kind = C.weapons[0];
  const chest = makeItem(1, 0, 'chest', C); chest.armor = 6;
  const equip = { weapon: w, shield: null, helm: null, chest, gloves: null, boots: null };
  if (C.shield) equip.shield = makeItem(1, 0, 'shield', C);
  if (C.noBoots) delete equip.boots;
  const st = { level: 1 };
  return {
    v: 2, treeV: 3, cls: clsId, level: 1, xp: 0, gold: 30,
    hp: C.hp, mana: C.mana, points: 0,
    skills, bar: [C.start, null, null, null, null],
    equip, bag: [], potions: { hp: 3, mana: 3 },
    x: 900, y: 600,
    bosses: [], visited: [0], secrets: {}, pages: [], rumorSeen: {}, ended: false,
    shop: [], shopAt: -1, gearV: 2,
    ...st,
  };
}

// Прогресс по миру — у каждой кампании свой; уровень, вещи и навыки — общие
const WORLD_KEYS = ['x', 'y', 'bosses', 'visited', 'secrets', 'pages', 'rumorSeen', 'ended', 'shop', 'shopAt', 'areas', 'dprog', 'seg', 'wv', 'tpBack'];
export function useCampaign(s, n, seg) {
  const cur = s.camp || 1;
  if (cur === n) { s.camp = n; return false; }
  s.camps ||= {};
  s.camps[cur] = Object.fromEntries(WORLD_KEYS.map((k) => [k, s[k]]));
  const saved = s.camps[n];
  // сложность общая для героя: при входе в кампанию — та, что выбрана сейчас
  s.maxDiff = Math.max(s.maxDiff || 0, s.diff || 0, ...Object.values(s.camps).map((c) => c.diff || 0));
  if (saved) delete saved.diff;
  Object.assign(s, saved || { x: 900, y: 600, bosses: [], visited: [0], secrets: {}, pages: [], rumorSeen: {}, ended: false, shop: [], shopAt: -1, areas: {}, dprog: {}, seg, wv: 3, tpBack: null });
  s.camp = n;
  return !saved; // true — кампания начинается впервые
}

export function xpNeed(l) { return Math.round(80 * Math.pow(l, 1.75)); } // медленнее, особенно на высоких уровнях

// Свойства надетых вещей (кроме сломанных)
export function equipped(s = H.s) { return SLOTS.map((sl) => s.equip[sl]).filter((it) => it && it.dur > 0); }

// короткая запись больших чисел: 12 400 → 12 400, 1 250 000 → 1,25 млн
export function num(v) {
  v = Math.round(v); const a = Math.abs(v);
  if (a < 100000) return String(v);
  const U = [[1e15, 'квдр'], [1e12, 'трлн'], [1e9, 'млрд'], [1e6, 'млн'], [1e3, 'тыс']];
  for (const [d, n] of U) if (a >= d) { const x = v / d; return `${x >= 100 ? Math.round(x) : x.toFixed(x >= 10 ? 1 : 2).replace('.', ',')} ${n}`; }
  return String(v);
}
export function stats(s = H.s) {
  const C = CLASSES[s.cls];
  let armor = 0, min = 2, max = 4;
  const a = { dmg: 0, hp: 0, mana: 0, crit: 0, cdr: 0, mreg: 0, armor: 0, speed: 0, leech: 0, res: 0 };
  let thorns = 0, potion = 0;
  for (const it of equipped(s)) {
    if (it.slot === 'weapon') { min = it.min; max = it.max; } else armor += it.armor;
    for (const k in it.aff) a[k] = (a[k] || 0) + it.aff[k];
    for (const k in it.imp || {}) a[k] = (a[k] || 0) + it.imp[k];
    const u = it.uid && UNIQUE_BY_ID[it.uid];
    if (u?.thorns) thorns += u.thorns;
    if (u?.potion) potion += u.potion;
  }
  return {
    maxHp: Math.round(C.hp + (s.level - 1) * (C.hp * 0.12) + a.hp),
    maxMana: Math.round(C.mana + (s.level - 1) * (C.mana * 0.1) + a.mana),
    armor: Math.round(armor * (1 + a.armor / 100)), min, max,
    dmgMul: 1 + a.dmg / 100, crit: 0.06 + a.crit / 100, cdr: Math.min(0.4, a.cdr / 100),
    hpRegen: 0.6 + s.level * 0.06, manaRegen: 2.2 + s.level * 0.18 + a.mreg,
    speed: 1 + a.speed / 100, leech: a.leech / 100, thorns, potion,
    res: Math.min(RES_CAP, ((CLASS_BUFF[s.cls]?.res || 0) + a.res) / 100),
  };
}

export const skillIds = (s = H.s) => Object.keys(CLASSES[s.cls].skills);
export function learnedSkills(s = H.s) { return skillIds(s).filter((id) => s.skills[id].r > 0); }
export function skillDefOf(id, s = H.s) { return CLASSES[s.cls].skills[id]; }

export function skillStats(id, s = H.s) {
  const k = s.skills[id];
  const st = applyPerks(skillDefOf(id, s), k, skillDefOf(id, s).stats(Math.max(1, k.r), k.e));
  for (const it of equipped(s)) { const u = it.uid && UNIQUE_BY_ID[it.uid]; if (u) u.mod(id, st); }
  const cdr = stats(s).cdr;
  st.cd *= 1 - cdr;
  return st;
}

export function spentPoints(s = H.s) {
  let n = 0;
  for (const id of skillIds(s)) {
    const k = s.skills[id];
    if (k.r > 0) n += (k.r - 1) + k.e[0] + k.e[1] + k.e[2] + (k.p || []).filter((x) => x === 0 || x === 1).length + (k.bought ? 1 : 0);
  }
  return n;
}
// Полный сброс: все навыки забываются и снимаются с панели, все вложенные ранги
// (включая первый ранг каждого навыка) возвращаются очками — набирайте заново.
// при сбросе возвращается ровно то, что было потрачено: бесплатный первый ранг (выбор на новом уровне) не возвращается
export function respecRefund(s = H.s) { return spentPoints(s); }
export function respec(s = H.s) {
  s.points += respecRefund(s);
  for (const id of skillIds(s)) { const k = s.skills[id]; k.r = 0; k.e = [0, 0, 0]; k.p = [null, null, null]; k.bought = false; }
  s.bar = [null, null, null, null, null];
  s.freeLearn = true;
}
export const canRank = (id, s = H.s) => s.points > 0 && s.skills[id].r > 0 && s.skills[id].r < MAX_RANK;
// Свойства навыка качаются рангами (до 3), а на 3/3 открывается выбор одного из двух перков.
export const canExt = (id, i, s = H.s) => s.points > 0 && s.skills[id].r > 0 && s.skills[id].e[i] < MAX_EXT;
export const canPerk = (id, i, s = H.s) => s.points > 0 && s.skills[id].e[i] >= MAX_EXT && ![0, 1].includes((s.skills[id].p || [])[i]);
// навыки класса могли смениться (черепаха → морской конёк): убранные возвращаются очками, новые добавляются
export function syncSkills(s) {
  const C = CLASSES[s.cls]; if (!C) return;
  for (const id of Object.keys(s.skills)) {
    if (C.skills[id]) continue;
    const k = s.skills[id];
    if (k.r > 0) s.points += k.r + k.e.reduce((a, b) => a + b, 0) + (k.p || []).filter((x) => x === 0 || x === 1).length;
    delete s.skills[id];
  }
  for (const id of Object.keys(C.skills)) if (!s.skills[id]) s.skills[id] = { r: 0, e: [0, 0, 0], p: [null, null, null] };
  s.bar = (s.bar || []).map((id) => (id && C.skills[id] && s.skills[id].r > 0 ? id : null));
}
export function migrateTree(s) {
  if (s.treeV === 3) return;
  // v2 (дерево перков) и раньше: вложенное в свойства возвращается очками
  for (const id of Object.keys(s.skills)) { const k = s.skills[id]; s.points += s.treeV === 2 ? k.e.filter(Boolean).length : 0; if (s.treeV === 2) k.e = [0, 0, 0]; k.p = [null, null, null]; }
  s.treeV = 3;
}

// фильтр подбора по редкости (из сохранения героя, запасная копия — localStorage)
export function pickAllowed(r, s = H.s) {
  if (!s.pick) { try { s.pick = JSON.parse(localStorage.getItem('asheron-pick') || 'null') || undefined; } catch (e) { /* нет */ } }
  return s.pick?.[r] !== false;
}
export function addToBag(it, s = H.s) { if (s.bag.length >= BAG_SIZE) return false; s.bag.push(it); return true; }

// вещи старых сохранений: раковины — в свой слот; надетое не по классу снимается в сумку
export function syncGear(s) {
  if ((s.gearV || 1) < 2) { [...s.bag, ...(s.shop || []), ...Object.values(s.equip)].forEach(rescaleOld); s.gearV = 2; }
  s.bag.forEach(fixConch); (s.shop || []).forEach(fixConch);
  for (const sl of Object.keys(s.equip)) {
    const it = s.equip[sl]; if (!it) continue;
    fixConch(it);
    if (it.slot === sl && canEquip(it, s)) continue;
    s.equip[sl] = null;
    if (it.slot !== sl && !s.equip[it.slot] && canEquip(it, s)) s.equip[it.slot] = it;
    else s.bag.push(it); // не теряем вещь, даже если сумка полна
  }
  if (!s.equip.weapon && !s.bag.some((it) => it.slot === 'weapon')) { const w = makeItem(s.level, 0, 'weapon', cls(s)); w.kind = CLASSES[s.cls].weapons[0]; s.equip.weapon = w; }
}
export function cantWhy(it, s = H.s) {
  const C = CLASSES[s.cls];
  if (it.slot === 'boots') return `${C.name} не носит сапоги`;
  if (it.kind === 'conch') return 'Раковину носит только Зовущая прилив';
  if (C.offhand === 'conch') return `${C.name} вместо щита носит раковину`;
  return `${C.name} не носит щит`;
}
export function canEquip(it, s = H.s) {
  const C = CLASSES[s.cls];
  if (it.slot === 'boots') return !C.noBoots;
  if (it.slot === 'shield') return !!C.shield && (C.offhand === 'conch' ? it.kind === 'conch' : it.kind !== 'conch');
  if (it.slot === 'weapon' && C.offhand === 'conch') return it.kind !== 'conch';
  return true;
}
export function equip(it, s = H.s) {
  if (!canEquip(it, s)) return;
  const i = s.bag.indexOf(it);
  if (i < 0) return;
  s.bag.splice(i, 1);
  const old = s.equip[it.slot];
  s.equip[it.slot] = it;
  if (old) s.bag.splice(i, 0, old);
  bus.emit('gear');
}
export function unequip(slot, s = H.s) {
  const it = s.equip[slot];
  if (!it || s.bag.length >= BAG_SIZE) return;
  s.equip[slot] = null; s.bag.push(it); bus.emit('gear');
}
export const sellPrice = (it) => Math.max(1, Math.round(it.value / 3));
export function repairCost(it) { return Math.ceil((it.maxDur - it.dur) * (0.4 + it.ilvl * 0.15) * (1 + it.rarity * 0.5)); }

export function refreshShop(vi, s = H.s) {
  const C = cls(s);
  const ilvl = Math.max(1, s.level);
  setLootDiff(s.diff || 0);
  s.shop = [];
  for (let i = 0; i < 8; i++) {
    const r = Math.random() < 0.08 ? 3 : Math.random() < 0.3 ? 2 : Math.random() < 0.6 ? 1 : 0;
    const it = makeItem(ilvl, r, null, C);
    it.price = Math.round(it.value * 1.6);
    s.shop.push(it);
  }
  s.shopAt = vi;
}

// средний удар и живучесть героя с учётом всех бонусов вещей
export const offence = (st) => ((st.min + st.max) / 2) * st.dmgMul * (1 + 0.7 * st.crit);
export const defence = (st) => (st.maxHp * (100 + st.armor * 4)) / 100 / (1 - st.res);

// ---------- несколько героев: у каждого своё сохранение ----------
const ROSTER_KEY = 'asheron-chars';
const charKey = (id) => `asheron-char-${id}`;
const ls = {
  get(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
  del(k) { try { localStorage.removeItem(k); } catch (e) { /* нет */ } },
};
export function listChars() {
  let r = ls.get(ROSTER_KEY);
  if (!Array.isArray(r)) {
    r = [];
    const old = ls.get(SAVE_KEY);           // сохранение из прежних версий — первый герой списка
    if (old?.s?.v === 2) { const id = 'c' + Date.now().toString(36); ls.set(charKey(id), old); r.push(rosterEntry(id, old.s)); }
    ls.set(ROSTER_KEY, r);
  }
  return r.sort((a, b) => (b.at || 0) - (a.at || 0));
}
function rosterEntry(id, s) { return { id, name: s.name || 'Безымянный', cls: s.cls, level: s.level, diff: s.diff || 0, at: Date.now() }; }
export function newCharId() { return 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }
export function save() {
  if (!H.s || !H.cid) return;
  const d = { s: H.s, uid: getUid() };
  ls.set(charKey(H.cid), d);
  const r = listChars().filter((c) => c.id !== H.cid);
  r.push(rosterEntry(H.cid, H.s));
  ls.set(ROSTER_KEY, r);
  try { window.claude?.hot?.snapshot?.(() => ({ ...d, cid: H.cid })); } catch (e) { /* нет */ }
}
export function loadChar(id) {
  const d = ls.get(charKey(id));
  if (!d?.s || d.s.v !== 2) return null;
  setUid((d.uid || 1000) + 1);
  migrateTree(d.s);
  syncSkills(d.s);
  syncGear(d.s);
  return d.s;
}
export function deleteChar(id) {
  ls.del(charKey(id));
  ls.set(ROSTER_KEY, listChars().filter((c) => c.id !== id));
}
// совместимость: последний герой
export function loadSaved() { const c = listChars()[0]; if (!c) return null; H.cid = c.id; return loadChar(c.id); }
export function clearSave() { /* у каждого героя своё сохранение */ }

export { villageX, MAX_RANK, MAX_EXT };
