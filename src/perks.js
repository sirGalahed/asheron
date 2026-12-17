// Перки: когда расширение навыка прокачано до 3/3, открывается выбор из двух перков.
// Перк меняет именно это свойство, и меняет кардинально. Второй вариант после выбора закрыт.
const POWER = ['mult', 'buff', 'heal', 'vuln', 'weak', 'absorb', 'leech', 'thorns', 'slow'];
const AREA = ['range', 'radius', 'explode', 'w', 'splash'];
const COUNT = ['count', 'hits', 'jumps', 'extra', 'pierce', 'bounce', 'max', 'cluster', 'ret'];
const DOT = ['bleed', 'burn', 'poison', 'zone'];
const CC = ['stun', 'freeze', 'slow', 'pull'];
const mul = (st, keys, k) => keys.forEach((f) => { if (typeof st[f] === 'number' && f !== 'speed') st[f] *= k; });
const has = (st, keys) => keys.find((f) => typeof st[f] === 'number' && st[f] > 0 && st[f] < 99);

export const PERKS = {
  targets: [
    { n: 'Жатва', d: 'Бьёт всех врагов в досягаемости, дальность +30%, но урон −25%.', fx: (st) => { if (has(st, ['extra', 'pierce'])) { st.extra = 99; st.pierce = st.pierce ? 99 : st.pierce; } mul(st, ['range'], 1.3); mul(st, ['mult'], 0.75); } },
    { n: 'Казнь', d: 'Только одна цель, зато урон ×2,4.', fx: (st) => { if ('extra' in st) st.extra = 0; if ('pierce' in st) st.pierce = 0; mul(st, ['mult'], 2.4); } },
  ],
  dot: [
    { n: 'Тление', d: 'Урон со временем ×2,5, но прямой удар вдвое слабее.', fx: (st) => { mul(st, DOT, 2.5); mul(st, ['mult'], 0.5); } },
    { n: 'Вспышка', d: 'Никакого горения и яда: весь урон со временем срабатывает сразу, в полтора раза сильнее.', fx: (st) => { const d = DOT.reduce((a, f) => a + (st[f] || 0), 0); DOT.forEach((f) => { if (f in st) st[f] = 0; }); st.mult = (st.mult || 0) + d * 4.5; } },
  ],
  cd: [
    { n: 'Неистовство', d: 'Перезарядка почти исчезает (×0,2), но мана ×2,5.', fx: (st) => { st.cd *= 0.2; st.mana = Math.ceil((st.mana || 2) * 2.5); } },
    { n: 'Эхо', d: 'Через 0,8 с навык срабатывает повторно с силой 60%.', fx: (st) => { st.echo = { t: 0.8, k: 0.6 }; } },
  ],
  area: [
    { n: 'Фокус', d: 'Область вдвое меньше, урон вдвое больше.', fx: (st) => { mul(st, AREA, 0.5); mul(st, ['mult'], 2); } },
    { n: 'Пульсация', d: 'Область +15% и второй импульс через 0,6 с с силой 60%.', fx: (st) => { mul(st, AREA, 1.15); st.echo = { t: 0.6, k: 0.6 }; } },
  ],
  count: [
    { n: 'Град', d: 'Вдвое больше снарядов, ударов или целей, каждый слабее (×0,6).', fx: (st) => { COUNT.forEach((f) => { if (typeof st[f] === 'number' && st[f] < 99) st[f] = Math.max(1, Math.round(st[f] * 2)); }); mul(st, ['mult'], 0.6); } },
    { n: 'Слияние', d: 'Всё сливается в один удар огромной силы и размера.', fx: (st) => { let n = 1; COUNT.forEach((f) => { if (typeof st[f] === 'number' && st[f] > 1 && st[f] < 99) { n = Math.max(n, st[f]); st[f] = f === 'max' ? st[f] : 1; } }); mul(st, ['mult'], n * 1.3); mul(st, AREA.filter((f) => f !== 'range'), 1.4); st.big = 1.6; } },
  ],
  cc: [
    { n: 'Оковы', d: 'Контроль длится вдвое дольше, урон +25%.', fx: (st) => { mul(st, ['stun', 'freeze', 'pull'], 2); st.slow = Math.min(0.85, (st.slow || 0) * 1.6); mul(st, ['mult'], 1.25); } },
    { n: 'Ударная волна', d: 'Вместо оглушения и замедления — мощный отброс и урон ×1,6.', fx: (st) => { CC.forEach((f) => { if (f in st) st[f] = 0; }); st.knock = (st.knock || 0) + 170; mul(st, ['mult'], 1.6); } },
  ],
  dmg: [
    { n: 'Кровавая цена', d: 'Сила ×1,8, но каждое применение стоит 4% здоровья.', fx: (st) => { mul(st, POWER, 1.8); st.hpCost = 0.04; } },
    { n: 'Третий удар', d: 'Каждое третье применение — сокрушительный крит ×2,5.', fx: (st) => { st.crit3 = 2.5; } },
  ],
  heal: [
    { n: 'Жертва', d: 'Лечение отключено, вместо него урон и сила навыка ×1,5.', fx: (st) => { ['heal', 'leech'].forEach((f) => { if (f in st) st[f] = 0; }); mul(st, ['mult', 'buff', 'absorb', 'vuln', 'weak'], 1.5); } },
    { n: 'Перелив', d: 'Лечение ×2, а лишнее здоровье становится щитом.', fx: (st) => { mul(st, ['heal', 'leech'], 2); st.overShield = 1; } },
  ],
  shield: [
    { n: 'Зеркало', d: 'Возврат урона ×3, поглощение слабее (×0,6).', fx: (st) => { st.thorns = Math.max(0.3, (st.thorns || 0) * 3); mul(st, ['absorb'], 0.6); } },
    { n: 'Неуязвимость', d: 'Первые 1,5 с героя невозможно ранить, щит вдвое слабее.', fx: (st) => { st.invuln = 1.5; mul(st, ['absorb'], 0.5); } },
  ],
  dur: [
    { n: 'Миг', d: 'Длится втрое меньше, но сила ×2,5.', fx: (st) => { mul(st, ['dur'], 0.35); mul(st, POWER, 2.5); } },
    { n: 'Вечность', d: 'Длится в 2,5 раза дольше, сила ×0,7.', fx: (st) => { mul(st, ['dur'], 2.5); mul(st, POWER, 0.7); } },
  ],
  mana: [
    { n: 'Даром', d: 'Ничего не стоит, но перезарядка ×1,6.', fx: (st) => { st.mana = 0; st.cd *= 1.6; } },
    { n: 'Перегрев', d: 'Мана ×2, урон ×1,8.', fx: (st) => { st.mana = Math.ceil((st.mana || 3) * 2); mul(st, ['mult'], 1.8); } },
  ],
  dash: [
    { n: 'Сокрушение', d: 'Удар рывка ×2 и оглушение +1 с.', fx: (st) => { mul(st, ['mult'], 2); st.stun = (st.stun || 0) + 1; } },
    { n: 'Двойной рывок', d: 'Через 0,5 с рывок повторяется с силой 80%.', fx: (st) => { st.echo = { t: 0.5, k: 0.8 }; } },
  ],
  special: [
    { n: 'Мощь', d: 'Сила навыка ×1,7, перезарядка ×1,3.', fx: (st) => { mul(st, POWER, 1.7); st.cd *= 1.3; } },
    { n: 'Эхо', d: 'Через 0,8 с навык срабатывает повторно с силой 60%.', fx: (st) => { st.echo = { t: 0.8, k: 0.6 }; } },
  ],
};

// Тип свойства — по тексту расширения
export function extKind(text) {
  const t = text;
  if (/на пути/.test(t)) return 'dash';
  if (/Мана/.test(t)) return 'mana';
  if (/Поглощение|Возврат/.test(t)) return 'shield';
  if (/Леч|Жажда/.test(t)) return 'heal';
  if (/Перезарядка/.test(t)) return 'cd';
  if (/Кровотеч|Горени|Горящая|Яд |Яд:|Земля горит|Напалм|Пепелище|Гниль|Жар:/.test(t)) return 'dot';
  if (/Оглушение|Замедл|Заморозк|Затягива|Отталкивает|Отбрасывает/.test(t)) return 'cc';
  if (/цел|пробива/.test(t)) return 'targets';
  if (/\+1 (удар|прыжок|снаряд|стрел|топор|молот|метеор|скелет|оборот|труп|малый)|Отскок/.test(t)) return 'count';
  if (/Радиус|Ширина|Длина|Дальность|радиусом/.test(t)) return 'area';
  if (/\+[\d.,]+ с за ранг/.test(t)) return 'dur';
  if (/Урон|×1\.5|Уязвимость|слабее|крита|Здоровье скелетов/.test(t)) return 'dmg';
  return 'special';
}
export const perksFor = (ext) => PERKS[extKind(ext[1])];
export function applyPerks(def, k, st) {
  (k.p || []).forEach((choice, i) => { if (choice === 0 || choice === 1) perksFor(def.exts[i])[choice].fx(st); });
  return st;
}
