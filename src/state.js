// Состояние героя, сохранение, характеристики.
import { CLASSES, MAX_RANK, MAX_EXT } from './classes.js';
import { SLOTS, makeItem, UNIQUE_BY_ID, setUid, getUid, itemPower } from './items.js';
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
  const st = { level: 1 };
  return {
    v: 2, treeV: 2, cls: clsId, level: 1, xp: 0, gold: 30,
    hp: C.hp, mana: C.mana, points: 0,
    skills, bar: [C.start, null, null, null, null],
    equip, bag: [], potions: { hp: 3, mana: 3 },
    x: 900, y: 600,
    bosses: [], visited: [0], secrets: {}, pages: [], rumorSeen: {}, ended: false,
    shop: [], shopAt: -1,
    ...st,
  };
}

export function xpNeed(l) { return Math.round(60 * Math.pow(l, 1.55)); }

// Свойства надетых вещей (кроме сломанных)
export function equipped(s = H.s) { return SLOTS.map((sl) => s.equip[sl]).filter((it) => it && it.dur > 0); }

export function stats(s = H.s) {
  const C = CLASSES[s.cls];
  let armor = 0, min = 2, max = 4;
  const a = { dmg: 0, hp: 0, mana: 0, crit: 0, cdr: 0, mreg: 0, armor: 0, speed: 0, leech: 0 };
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
  };
}

export const skillIds = (s = H.s) => Object.keys(CLASSES[s.cls].skills);
export function learnedSkills(s = H.s) { return skillIds(s).filter((id) => s.skills[id].r > 0); }
export function skillDefOf(id, s = H.s) { return CLASSES[s.cls].skills[id]; }

export function skillStats(id, s = H.s) {
  const k = s.skills[id];
  const st = skillDefOf(id, s).stats(Math.max(1, k.r), k.e);
  for (const it of equipped(s)) { const u = it.uid && UNIQUE_BY_ID[it.uid]; if (u) u.mod(id, st); }
  const cdr = stats(s).cdr;
  st.cd *= 1 - cdr;
  return st;
}

export function spentPoints(s = H.s) {
  let n = 0;
  for (const id of skillIds(s)) {
    const k = s.skills[id];
    if (k.r > 0) n += (k.r - 1) + k.e.filter(Boolean).length + (k.bought ? 1 : 0);
  }
  return n;
}
// Полный сброс: все навыки забываются и снимаются с панели, все вложенные ранги
// (включая первый ранг каждого навыка) возвращаются очками — набирайте заново.
export function respecRefund(s = H.s) {
  let n = 0;
  for (const id of skillIds(s)) { const k = s.skills[id]; n += k.r + k.e.filter(Boolean).length; }
  return n;
}
export function respec(s = H.s) {
  s.points += respecRefund(s);
  for (const id of skillIds(s)) { const k = s.skills[id]; k.r = 0; k.e = [0, 0, 0]; k.bought = false; }
  s.bar = [null, null, null, null, null];
  s.freeLearn = true;
}
export const canRank = (id, s = H.s) => s.points > 0 && s.skills[id].r > 0 && s.skills[id].r < MAX_RANK;
// Дерево как в Diablo 4: у навыка одно «Усиление» (с 2-го ранга), затем выбор одной из двух ветвей;
// взятая ветвь закрывает другую. Перк стоит 1 очко и действует как двойное расширение.
export const PERK = 2;
export const TIER_LVL = [1, 4, 9, 14];
export const skillTier = (id, s = H.s) => Math.floor(skillIds(s).indexOf(id) / 2);
export const tierOpen = (t, s = H.s) => s.level >= TIER_LVL[t];
export function extState(id, i, s = H.s) {
  const k = s.skills[id];
  if (k.e[i]) return 'taken';
  if (i > 0 && k.e[3 - i]) return 'barred';
  if (k.r <= 0 || (i === 0 && k.r < 2) || (i > 0 && !k.e[0])) return 'locked';
  return 'open';
}
export const canExt = (id, i, s = H.s) => s.points > 0 && extState(id, i, s) === 'open';
export function migrateTree(s) {
  if (s.treeV === 2) return;
  for (const id of Object.keys(s.skills)) { const k = s.skills[id]; s.points += k.e[0] + k.e[1] + k.e[2]; k.e = [0, 0, 0]; }
  s.treeV = 2;
}

export function addToBag(it, s = H.s) { if (s.bag.length >= BAG_SIZE) return false; s.bag.push(it); return true; }

export function canEquip(it, s = H.s) { return it.slot !== 'shield' || CLASSES[s.cls].shield; }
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
  s.shop = [];
  for (let i = 0; i < 8; i++) {
    const r = Math.random() < 0.08 ? 3 : Math.random() < 0.3 ? 2 : Math.random() < 0.6 ? 1 : 0;
    const it = makeItem(ilvl, r, null, C);
    it.price = Math.round(it.value * 1.6);
    s.shop.push(it);
  }
  s.shopAt = vi;
}

export function better(it, s = H.s) {
  const cur = s.equip[it.slot];
  return !cur || itemPower(it) > itemPower(cur);
}

export function save() {
  if (!H.s) return;
  const d = { s: H.s, uid: getUid() };
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(d)); } catch (e) { /* хранилище недоступно */ }
  try { window.claude?.hot?.snapshot?.(() => d); } catch (e) { /* нет */ }
}
export function loadSaved() {
  let d = null;
  try { d = window.claude?.hot?.data; } catch (e) { d = null; }
  if (!d?.s || d.s.v !== 2) { try { d = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch (e) { d = null; } }
  if (!d?.s || d.s.v !== 2) return null;
  setUid((d.uid || 1000) + 1);
  migrateTree(d.s);
  return d.s;
}
export function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* нет */ } }

export { villageX, MAX_RANK, MAX_EXT };
