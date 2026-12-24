// Бот арены — настоящий герой: вещи своего уровня с их бонусами и честно вложенные очки навыков.
import { CLASSES, MAX_RANK, MAX_EXT } from './classes.js';
import { makeItem, classSlots } from './items.js';
import { stats, skillStats } from './state.js';

const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export function makeBot(cls, level) {
  const C = { id: cls, ...CLASSES[cls] }, ids = Object.keys(C.skills);
  // вещи: 30% эпохальных, остальное уникальное (нет уникальной для ячейки — тоже эпохальная)
  const equip = {};
  for (const sl of classSlots(C)) {
    let it = makeItem(level, Math.random() < 0.3 ? 5 : 4, sl, C);
    if (it.rarity < 4) it = makeItem(level, 5, sl, C);
    equip[sl] = it;
  }
  const s = { cls, level, equip, skills: {}, points: level - 1, bar: [] };
  ids.forEach((id) => (s.skills[id] = { r: 0, e: [0, 0, 0], p: [null, null, null] }));
  // первый и последний навык — всегда, ещё три случайных
  s.bar = [ids[0], ids[ids.length - 1], ...shuffle(ids.slice(1, -1)).slice(0, 3)];
  s.bar.forEach((id) => (s.skills[id].r = 1));
  // сначала сила навыков до предела, затем усиления, и за каждое полное усиление — перк
  for (const id of s.bar) { const k = s.skills[id]; while (s.points > 0 && k.r < MAX_RANK) { k.r++; s.points--; } }
  for (const id of s.bar) {
    const k = s.skills[id];
    for (const i of shuffle([0, 1, 2])) {
      while (s.points > 0 && k.e[i] < MAX_EXT) { k.e[i]++; s.points--; }
      if (s.points > 0 && k.e[i] >= MAX_EXT) { k.p[i] = Math.random() < 0.5 ? 0 : 1; s.points--; }
    }
  }
  return s;
}

// средний удар и живучесть героя с учётом всех бонусов вещей
export const offence = (st) => ((st.min + st.max) / 2) * st.dmgMul * (1 + 0.7 * st.crit);
export const defence = (st) => (st.maxHp * (100 + st.armor * 4)) / 100 / (1 - st.res);
// во сколько раз навык с рангами, усилениями и перками сильнее необученного
export function skillPower(id, s) {
  const now = skillStats(id, s), base = CLASSES[s.cls].skills[id].stats(1, [0, 0, 0]);
  const v = (x) => (x.mult || x.heal || x.v || 1) * Math.max(1, x.count || 1) ** 0.5;
  return Math.max(1, v(now) / (v(base) || 1)) || 1;
}
