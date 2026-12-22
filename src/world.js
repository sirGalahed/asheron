import { BIOMES2, AREA_NAMES2, MONSTERS2, NPC_NAMES2, ELDER2, RUMORS2, SECRETS2, ENDING2, STORY2, VICTORY2 } from './camp2.js';
import { BIOMES3, AREA_NAMES3, MONSTERS3, NPC_NAMES3, ELDER3, RUMORS3, SECRETS3, ENDING3, STORY3, VICTORY3 } from './camp3.js';
// Мир: пять деревень, пять краёв, враги, слухи, тайны.

export const VIEW_H = 720;
export const GROUND_TOP = 470;     // где начинается земля (треть экрана)
export const LANE_TOP = 528;       // ближний к домам край дороги (ноги)
export const LANE_BOT = 690;       // ближний к зрителю край дороги
export const SEG = 15000;           // длина отрезка «деревня + край»
export let VILLAGE_W = 3000; // в третьей кампании корабли крупнее домов — деревни шире

// подъём по Столпу Света: дорога вертикальная, высота по экрану другая, перспективы нет
export const CLIMB = { on: false, top: -4000, bot: 5000 }; // на подъёме враги уезжают вверх и вниз вместе с путём
export const depthScale = (y) => (CLIMB.on ? 1 : 0.9 + 0.16 * (y - LANE_TOP) / (LANE_BOT - LANE_TOP));

export const BIOMES = [
  {
    id: 'forest', name: 'Ржавый лес', village: 'Ветлин Брод',
    sky: ['#2a1d3c', '#7a3f52', '#e07848', '#f6b768'], far: '#6b4d78', mid: '#43304a', near: ['#8a3a1a', '#b5541e', '#d27a2a', '#7a2e16'], trunk: '#2a1a14', ground: ['#5a4030', '#8a6a4a'], haze: 0xf0a070,
    monsters: ['goblin', 'skeleton', 'orc', 'cultist'], boss: 'grosh',
  },
  {
    id: 'swamp', name: 'Гнилые топи', village: 'Солёная Пристань',
    sky: ['#14202a', '#2e4a4a', '#6a8a6a', '#b0c090'], far: '#3a5050', mid: '#2a3a36', near: ['#2e4a2a', '#3e5a2e', '#566e3a', '#22381e'], trunk: '#1a2216', ground: ['#3a3a28', '#5a5a3a'], haze: 0x90c0a0,
    monsters: ['drowned', 'witch', 'frogman', 'kikimora'], boss: 'hydra',
  },
  {
    id: 'mountains', name: 'Сколотые горы', village: 'Камнерез',
    sky: ['#1a2440', '#3a5a8a', '#9ab8d8', '#e8eef4'], far: '#7088a8', mid: '#4a5a72', near: ['#5a6a7a', '#7a8a9a', '#e8eef4', '#4a5866'], trunk: '#2a2e36', ground: ['#5a5a60', '#8a8a8e'], haze: 0xdfe8ff,
    monsters: ['harpy', 'troll', 'bomber', 'golem'], boss: 'giant',
  },
  {
    id: 'ash', name: 'Пепельные пустоши', village: 'Тихая Заводь',
    sky: ['#1a0a0a', '#4a1a14', '#a03a1a', '#f07a2a'], far: '#4a2420', mid: '#2e1614', near: ['#3a2a24', '#4a3028', '#ff6a20', '#2a1a16'], trunk: '#140c0a', ground: ['#3a2a24', '#5a3e30'], haze: 0xff7a40,
    monsters: ['ghoul', 'imp', 'salamander', 'elemental'], boss: 'emberlord',
  },
  {
    id: 'edge', name: 'Чёрный Предел', village: 'Последний Огонь',
    sky: ['#05040c', '#1a1430', '#3a2a5a', '#7a5a9a'], far: '#2a2040', mid: '#1a1428', near: ['#2a2238', '#3a2e4a', '#8a6aff', '#1a1426'], trunk: '#0e0a14', ground: ['#2a2430', '#46404e'], haze: 0xa080ff,
    monsters: ['wraith', 'deathknight', 'vampire', 'lich'], boss: 'guardian',
  },
];

export const WORLD_LEN = SEG * BIOMES.length + 1600;
export const villageX = (i) => i * SEG;

// ---- Сеть дорог края: основная дорога + верхняя тропа, нижний ярус, параллельный тракт, пещера ----
// Дороги связаны переходами (граф). Выход в следующий край (и его босс) может быть на любой из них;
// тогда основная дорога упирается в завал.
export const SUB_BASE = WORLD_LEN + 6000;
const AREA_STEP = 11000;
const AREA_NAMES = {
  up:   ['Гребень холма', 'Гать над топью', 'Горный карниз', 'Пепельный гребень', 'Мост над бездной'],
  down: ['Лесной овраг', 'Топкая низина', 'Ущелье', 'Выжженная балка', 'Нижний предел'],
  side: ['Старый тракт', 'Камышовая дорога', 'Перевальный путь', 'Шлаковая дорога', 'Дорога павших'],
  cave: ['Курганная пещера', 'Затопленный болотный храм', 'Ледяная гробница великанов', 'Кузня Углей', 'Осквернённый собор Предела'],
};
const LEVEL = { m: 0, side: 0, up: 1, down: -1, cave: -1 };
function seeded(a) { return () => { a = (a * 1103515245 + 12345) & 0x7fffffff; return a / 0x7fffffff; }; }
export const AREAS = [];
export const LINKS = [];       // { a: {road, x}, b: {road, x} } — переход в обе стороны
export const EXIT = [];        // на какой дороге выход из края: 'm' или id дороги
export const BOSS_AT = [];     // { road, x } — где стоит босс края
export const wallX = (bi) => (bi + 1) * SEG - 800 - 250;  // завал на основной дороге
const MIN_GAP = 1600;
const biomeOf0 = (x) => Math.floor(x / SEG);
function genAreas() {
AREAS.length = 0; LINKS.length = 0; EXIT.length = 0; BOSS_AT.length = 0;
BIOMES.forEach((B, bi) => {
  const r = seeded(97 + bi * 131);
  // в каждом крае есть подземелье-тупик (пещера, храм, гробница, кузня, собор) и две дороги
  const kinds = bi === 0 ? ['up', 'cave', 'side'] : [...['up', 'down', 'side'].sort(() => r() - 0.5).slice(0, 2), 'cave'].sort(() => r() - 0.5);
  if (!kinds.some((k) => k !== 'cave')) kinds.push('side');
  const roads = kinds.map((kind, k) => {
    const idx = AREAS.length;
    const A = { id: `a${bi}_${k}`, idx, bi, kind, level: LEVEL[kind], x0: SUB_BASE + idx * AREA_STEP, len: kind === 'cave' ? 5200 : 7600, name: AREA_NAMES[kind][bi], end: 'link' };
    AREAS.push(A); return A;
  });
  const through = roads.filter((A) => A.kind !== 'cave');
  const exit = bi === 0 ? null : r() < 0.7 ? through[Math.floor(r() * through.length)] : null;
  EXIT[bi] = exit ? exit.id : 'm';
  const mainA = bi * SEG + VILLAGE_W + 1300, mainB = (exit ? wallX(bi) : (bi + 1) * SEG - 800) - 1400;
  roads.forEach((A, k) => {
    const entry = Math.round(mainA + (mainB - mainA) * (k + 0.25 + r() * 0.4) / roads.length);
    A.entry = entry;
    LINKS.push({ a: { road: 'm', x: entry }, b: { road: A.id, x: A.x0 + 260 } });
    if (A === exit) {
      A.end = 'exit';
      BOSS_AT[bi] = { road: A.id, x: A.x0 + A.len - 700 };
    } else if (A.kind === 'cave') {
      A.end = 'dead';
    } else {
      const back = Math.min(entry + 2600, mainB + 900);
      LINKS.push({ a: { road: A.id, x: A.x0 + A.len - 260 }, b: { road: 'm', x: back } });
    }
  });
  // поперечные переходы между параллельными дорогами
  for (let i = 0; i + 1 < through.length; i++) LINKS.push({ a: { road: through[i].id, x: through[i].x0 + Math.round(through[i].len * (0.45 + r() * 0.15)) }, b: { road: through[i + 1].id, x: through[i + 1].x0 + Math.round(through[i + 1].len * (0.35 + r() * 0.15)) } });
  if (!exit) BOSS_AT[bi] = { road: 'm', x: (bi + 1) * SEG - 800 };
  // не чаще одного перехода на экран: раздвигаем переходы на каждой дороге
  const ends = LINKS.filter((L) => [L.a, L.b].some((e) => e.road === 'm' ? biomeOf0(e.x) === bi : roads.some((A) => A.id === e.road)));
  const byRoad = {};
  ends.forEach((L) => [L.a, L.b].forEach((e) => { if (e.road === 'm' ? biomeOf0(e.x) === bi : roads.some((A) => A.id === e.road)) (byRoad[e.road] ||= []).push(e); }));
  for (const [road, list] of Object.entries(byRoad)) {
    list.sort((a, b) => a.x - b.x);
    const A = AREAS.find((a) => a.id === road);
    const hi = road === 'm' ? mainB + 900 : A.x0 + A.len - 260;
    for (let i = 1; i < list.length; i++) if (list[i].x - list[i - 1].x < MIN_GAP) list[i].x = list[i - 1].x + MIN_GAP;
    for (let i = list.length - 1; i > 0; i--) if (list[i].x > hi) { list[i].x = hi; if (list[i].x - list[i - 1].x < MIN_GAP) list[i - 1].x = list[i].x - MIN_GAP; }
  }
});
}
genAreas();
export const roadLevel = (road) => (road === 'm' ? 0 : AREAS.find((a) => a.id === road)?.level ?? 0);
export const areaAt = (x) => (x >= SUB_BASE ? AREAS[Math.min(AREAS.length - 1, Math.floor((x - SUB_BASE) / AREA_STEP))] : null);
export const biomeOf = (x) => { const A = areaAt(x); if (A) return A.bi; return Math.max(0, Math.min(BIOMES.length - 1, Math.floor(x / SEG))); };
export const inVillage = (x) => (x % SEG) < VILLAGE_W && x < SEG * BIOMES.length;
export const bossX = (i) => (i + 1) * SEG - 800;

// Повадки: coward — мелочь отбегает после удара и когда ранена; pounce — напрыгивает издалека;
// knock — тяжёлый удар может сбить героя с ног.
export const DIFFS = ['Обычная', 'Кошмар', 'Ад', 'Ад II', 'Ад III', 'Ад IV', 'Ад V'];
export const MAX_DIFF = DIFFS.length - 1;
export const diffName = (d) => DIFFS[Math.min(d, DIFFS.length - 1)] + (d >= DIFFS.length ? ` +${d - DIFFS.length + 1}` : '');
// Монстры. look — запасной облик-кукла до прихода арта; art — ключ спрайта из Qwen.
export const MONSTERS = {
  // Ржавый лес
  goblin:   { name: 'Гоблин-курганник', hp: 17, dmg: 4, speed: 125, range: 90, atkCd: 1.1, xp: 9, scale: 0.74, look: 'goblin', coward: true },
  skeleton: { name: 'Курганный мертвец', hp: 26, dmg: 6, speed: 80, range: 105, atkCd: 1.4, xp: 13, scale: 1.0, look: 'skeleton', undead: true },
  orc:      { name: 'Орк-налётчик', hp: 55, dmg: 11, speed: 74, range: 120, atkCd: 1.8, xp: 26, scale: 1.25, look: 'orc', knock: 0.15 },
  cultist:  { name: 'Пепельный культист', hp: 22, dmg: 8, speed: 72, range: 430, atkCd: 2.6, xp: 16, scale: 0.98, look: 'cultist', ranged: 0xb080ff },
  grosh:    { name: 'Грош Кривозуб', hp: 520, dmg: 15, speed: 66, range: 160, atkCd: 2.0, xp: 400, scale: 1.65, look: 'boss', boss: true, knock: true },
  // Гнилые топи
  drowned:  { name: 'Утопленник', hp: 48, dmg: 9, speed: 60, range: 110, atkCd: 1.7, xp: 20, scale: 1.1, look: 'orc', tint: 0x9ab8a8, undead: true },
  witch:    { name: 'Болотная ведьма', hp: 30, dmg: 10, speed: 70, range: 440, atkCd: 2.4, xp: 22, scale: 0.95, look: 'cultist', tint: 0x9adf7a, ranged: 0x8fe05a, poison: true },
  frogman:  { name: 'Жаболюд', hp: 34, dmg: 8, speed: 150, range: 120, atkCd: 1.0, xp: 18, scale: 0.9, look: 'goblin', tint: 0x6ab89a, coward: true },
  kikimora: { name: 'Кикимора', hp: 28, dmg: 9, speed: 135, range: 95, atkCd: 0.9, xp: 18, scale: 0.85, look: 'goblin', tint: 0x7a6a9a, coward: true },
  hydra:    { name: 'Королева Топей', hp: 620, dmg: 18, speed: 50, range: 190, atkCd: 2.2, xp: 700, scale: 1.75, look: 'boss', tint: 0x6aa080, boss: true },
  // Сколотые горы
  harpy:    { name: 'Гарпия', hp: 36, dmg: 11, speed: 160, range: 100, atkCd: 1.2, xp: 26, scale: 0.9, look: 'cultist', tint: 0xd8b890, fly: true, pounce: true },
  troll:    { name: 'Горный тролль', hp: 110, dmg: 18, speed: 64, range: 140, atkCd: 2.0, xp: 48, scale: 1.4, look: 'orc', tint: 0x8aa0b8, knock: true },
  bomber:   { name: 'Гном-бомбометатель', hp: 38, dmg: 15, speed: 70, range: 420, atkCd: 2.8, xp: 30, scale: 0.72, look: 'goblin', tint: 0xd0a070, ranged: 0xff9a3a, bomb: true, coward: true },
  golem:    { name: 'Каменный голем', hp: 150, dmg: 20, speed: 46, range: 140, atkCd: 2.4, xp: 55, scale: 1.45, look: 'skeleton', tint: 0x8a8a8a, knock: true },
  giant:    { name: 'Великан Хребта', hp: 900, dmg: 26, speed: 48, range: 210, atkCd: 2.6, xp: 1100, scale: 1.95, look: 'boss', tint: 0xb0c8e8, boss: true, knock: true },
  // Пепельные пустоши
  ghoul:    { name: 'Пепельный гуль', hp: 70, dmg: 16, speed: 110, range: 110, atkCd: 1.1, xp: 40, scale: 1.0, look: 'skeleton', tint: 0x8a6a5a, undead: true },
  imp:      { name: 'Бес', hp: 44, dmg: 15, speed: 150, range: 420, atkCd: 2.0, xp: 42, scale: 0.7, look: 'goblin', tint: 0xff6a4a, ranged: 0xff6a20, coward: true },
  salamander: { name: 'Саламандра', hp: 90, dmg: 20, speed: 95, range: 130, atkCd: 1.5, xp: 52, scale: 1.15, look: 'orc', tint: 0xff8a5a, pounce: true },
  elemental: { name: 'Огненный элементаль', hp: 120, dmg: 22, speed: 70, range: 380, atkCd: 2.2, xp: 66, scale: 1.25, look: 'cultist', tint: 0xffa040, ranged: 0xff8a2a },
  emberlord: { name: 'Владыка Углей', hp: 1300, dmg: 34, speed: 58, range: 210, atkCd: 2.3, xp: 1800, scale: 1.9, look: 'boss', tint: 0xff7a5a, boss: true },
  // Чёрный Предел
  wraith:   { name: 'Тень', hp: 90, dmg: 22, speed: 170, range: 100, atkCd: 1.0, xp: 70, scale: 0.95, look: 'cultist', tint: 0x6a5aa0, undead: true, pounce: true },
  deathknight: { name: 'Рыцарь смерти', hp: 220, dmg: 32, speed: 66, range: 140, atkCd: 1.9, xp: 110, scale: 1.3, look: 'skeleton', tint: 0x7a7a9a, undead: true },
  vampire:  { name: 'Вампир', hp: 150, dmg: 26, speed: 120, range: 110, atkCd: 1.3, xp: 95, scale: 1.05, look: 'cultist', tint: 0xc04050, drain: true, undead: true },
  lich:     { name: 'Лич', hp: 130, dmg: 30, speed: 62, range: 460, atkCd: 2.4, xp: 105, scale: 1.05, look: 'skeleton', tint: 0x9ad0ff, ranged: 0x9ad0ff, undead: true },
  guardian: { name: 'Падший Страж Ашерона', hp: 2200, dmg: 44, speed: 70, range: 220, atkCd: 2.0, xp: 4000, scale: 1.9, look: 'skeleton', tint: 0xe8e2d4, boss: true, knock: true },
};

// Жители деревни (смещение от начала деревни)
export const VILLAGE_NPCS = [
  { kind: 'elder', dx: 640, name: ['Старая Мирна', 'Смотритель Ола', 'Старейшина Грим', 'Сестра Аглая', 'Отшельник Вар'] },
  { kind: 'merchant', dx: 1060, name: ['Торговец Бран', 'Купчиха Рута', 'Меняла Дорн', 'Караванщик Сайф', 'Скупщик Мор'] },
  { kind: 'smith', dx: 1480, name: ['Кузнец Тордвин', 'Кузнец Яков', 'Кузнец Брок', 'Кузнец Огнеслав', 'Кузнец Безымянный'] },
  { kind: 'inn', dx: 1880, name: ['Трактир «Сухая ветла»', 'Корчма «Солёный угорь»', 'Таверна «Каменный котёл»', 'Постоялый двор «Тихая вода»', 'Харчевня «Последний огонь»'] },
  { kind: 'waypoint', dx: 2120, name: ['Путевой камень', 'Путевой камень', 'Путевой камень', 'Путевой камень', 'Путевой камень'] },
];

// Своя планировка каждой деревни: порядок домов, отступы, глубина и зеркальность
export function villageLayout(vi) {
  let a = 7919 + vi * 104729;
  const r = () => { a = (a * 1103515245 + 12345) & 0x7fffffff; return a / 0x7fffffff; };
  const kinds = ['elder', 'merchant', 'smith', 'inn'];
  for (let i = kinds.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
  const L = {}; let x = 560 + r() * 120;
  kinds.forEach((k) => { L[k] = { dx: Math.round(x), dy: Math.round(-36 + r() * 46), flip: r() < 0.5, sc: 0.92 + r() * 0.16 }; x += (VILLAGE_W - 300) / 5 + r() * 120; });
  // путевой камень — с отступом от последнего дома, чтобы не слипались
  L.waypoint = { dx: Math.round(Math.min(VILLAGE_W - 80, x + 80)), dy: 6, flip: false, sc: 1 };
  return L;
}

// ---------- Тексты ----------
export const ELDER = [
  [
    'Очнулся, значит. Каждые лет двадцать врата кого-нибудь присылают. Добро пожаловать в Ветлин Брод.',
    'За деревней — Ржавый лес. Листья там рыжие круглый год, а в курганах лежат первые короли. Лежали. Теперь их кости ходят по дороге.',
    'Орки Гроша Кривозуба перекрыли мост к Солёной Пристани. Пока он жив, дальше не пройти.',
  ],
  [
    'Ты из белого города? Тогда тебе не к нам, а к краю дороги. Но топи сначала придётся пройти.',
    'Королева Топей спит в иле под старой мельницей. Когда она просыпается, вода поднимается, а рыбаки не возвращаются.',
    'Говорят, в тумане слышны колокола Ашерона. Я слышал. Один раз. В ночь, когда умерла моя жена.',
  ],
  [
    'Камнерез держится на упрямстве и гранитных стенах. Ни то ни другое не вечно.',
    'Великан Хребта сторожит перевал. Мы платим ему камнем. Тебе платить нечем — придётся драться.',
    'Гномы-изгои взрывают ущелья в поисках жилы белого камня, из которого сложен Ашерон. Говорят, он поёт под киркой.',
  ],
  [
    'Здесь когда-то шумел лес. Пепельный Перелом выжег его за одну ночь. Дымок до сих пор идёт из-под земли.',
    'Владыка Углей был человеком. Стражем. Он первым вышел из ворот после Перелома — и первым сгорел.',
    'Если увидишь белые доспехи в пепле — не трогай. Они зовут обратно.',
  ],
  [
    'Последний Огонь горит тысячу лет. Если погаснет — тьма Предела пойдёт по дороге назад, до самых врат.',
    'На краю дороги стоит тот, кто закрыл ворота. Он ждёт сменщика.',
    'Ты похож на него. На стража. Те же глаза. Не обижайся.',
  ],
];

// Слухи в тавернах: часть — просто болтовня, часть ведёт к тайникам.
export const RUMORS = [
  [
    'Трактирщица: «Мельник клянётся, что видел на дороге безголового всадника. Мельник пьёт с утра, но всё же».',
    'Охотник у очага: «Гоблины тащат из курганов всё блестящее. Кроме белых камней — те они боятся трогать».',
    'Паромщик: «Раньше у брода стояла застава Ашерона. Её бойцы ушли за ворота и не вернулись».',
    'Девушка с кувшином: «Кузнец Тордвин чинит даже то, что сломано окончательно. Просто берёт дороже».',
    'Старик в углу: «Курганы светятся в полнолуние. Не все. Только те, где короли лежат лицом на восток».',
  ],
  [
    'Рыбак: «Вчера в сети попался шлем с гербом белой башни. Внутри — песок и записка, размокшая в кашу».',
    'Трактирщик: «Ведьмы топей не злые. Просто голодные. А голод — это почти злость».',
    'Мальчишка: «Жаболюды воруют сапоги. Зачем им сапоги — никто не знает».',
    'Лодочник: «Туман сегодня пахнет ладаном. Это к колоколам».',
  ],
  [
    'Шахтёр: «Белый камень поёт, если ударить по нему киркой. Поёт одну и ту же мелодию. Колыбельную».',
    'Трактирщица: «Тролли не любят огня и стихов. С огнём проще».',
    'Гном-проводник: «В горах стоит пустой форт стражей. На воротах — тот же знак, что у тебя на мече».',
    'Пастух: «Гарпии собирают блестящее в гнёзда. Если найдёшь гнездо — найдёшь и золото».',
  ],
  [
    'Беглый культист: «Пепельные молятся Перелому. Они думают, что это был не конец, а начало».',
    'Трактирщик: «Вода здесь горькая, зато не горит. Пей».',
    'Погорелец: «Саламандры откладывают яйца в горячий пепел. Не наступай на тёплые кочки».',
    'Странница: «Видела человека в белом плаще. Он шёл по пеплу и не оставлял следов».',
  ],
  [
    'Хранитель огня: «Каждую ночь мы подбрасываем в костёр по полену. Каждую ночь тьма отступает на шаг. Утром — возвращается на два».',
    'Трактирщица: «Вампиры Предела вежливы. Перед тем как выпить тебя, они представляются».',
    'Слепой бард: «Я пел о страже, что запер ворота изнутри. Меня выгнали из трёх деревень. Здесь — слушают».',
    'Солдат без имени: «Нас было двенадцать. Ворота закрылись за одиннадцатью».',
  ],
];

// Тайны: слух в таверне → тайник в крае → страница записок стража.
export const SECRETS = [
  { id: 's0', biome: 0, dx: 4600, rumor: 'Пьяный могильщик шепчет: «За третьим курганом растёт рыжий дуб. Под ним — не корни, а сундук. Я его закопал. Или выкопал. Не помню».',
    page: 'Записки стража, страница 1.\n\n«Нас двенадцать. Двенадцать стражей белой стены. Сегодня небо треснуло, и пепел пошёл вверх, а не вниз. Капитан велел закрыть ворота. Я стоял у засова».' },
  { id: 's1', biome: 1, dx: 5200, rumor: 'Лодочник понижает голос: «У затонувшей мельницы есть сухой подвал. Ведьмы туда не ходят. Говорят, там прячут что-то белое».',
    page: 'Записки стража, страница 2.\n\n«Одиннадцать ушли за ворота — драться с тем, что лезло из трещины. Я должен был задвинуть засов за ними. Капитан сказал: если мы не вернёмся — не открывай. Никогда».' },
  { id: 's2', biome: 2, dx: 3900, rumor: 'Гном-проводник чертит на столе: «Пустой форт. Северная башня. Третий камень снизу шатается. Я не трогал. Честно».',
    page: 'Записки стража, страница 3.\n\n«Я задвинул засов. Я слышал, как они стучали. Долго. Потом стук стал другим — не руками. Я не открыл. Город был спасён, а я — проклят».' },
  { id: 's3', biome: 3, dx: 5600, rumor: 'Странница кутается в плащ: «Человек в белом шёл к сухому колодцу у обгорелой рощи. Он что-то бросил туда — и заплакал».',
    page: 'Записки стража, страница 4.\n\n«Город отверг меня. Мне стёрли имя и память и выставили за ворота: тот, кто закрыл их, должен пройти дорогу, по которой ушли его братья. Если дойду до края — узнаю, что стало с ними».' },
  { id: 's4', biome: 4, dx: 4300, rumor: 'Слепой бард перебирает струны: «Двенадцатый страж оставил свой меч у чёрного обелиска. Кто возьмёт его — вспомнит всё».',
    page: 'Записки стража, страница 5.\n\n«Падший Страж — мой капитан. Он не ждёт мести. Он ждёт, что я наконец открою ворота. Если я верну ему покой — свет Ашерона зажжётся снова».' },
];

export const ENDING = [
  'Падший Страж опускается на колени. Сквозь трещины в доспехе проступает белый свет.',
  'Ты всё-таки пришёл, двенадцатый. Засов больше не нужен. Иди домой.',
  'Далеко на западе, над Ветлиным Бродом, впервые за тысячу лет загорается свет над вратами Ашерона.',
];

// ---------- Кампании ----------
export const CAMPAIGNS = [
  { id: 1, name: 'Дорога Ашерона', sub: 'Пять краёв от врат вечного города до Последнего Огня', img: 'img/loading.jpg',
    story: ['Вечный город Ашерон тысячу лет назад закрыл свои врата. Каждые двадцать лет они выпускают одного человека — без имени и памяти.', 'Твоя дорога ведёт на восток: через Ржавый лес, топи и горы, сквозь пепел — к Последнему Огню на краю мира.'] },
  { id: 2, name: 'Пустынный рок', sub: 'Пять краёв империи Сет-Ахмар, где солнце в цепях', img: 'img/camp2.jpg', story: STORY2 },
  { id: 3, name: 'Лунный прилив', sub: 'От морского дна до Столпа Света, где заперта Луна', img: 'img/camp3.jpg', story: STORY3 },
];
export let CAMP = 1;
export let VICTORY_TEXT = '';
Object.assign(MONSTERS, MONSTERS2, MONSTERS3);
const C1 = { biomes: BIOMES.map((b) => ({ ...b })), areaNames: JSON.parse(JSON.stringify(AREA_NAMES)), npc: VILLAGE_NPCS.map((n) => [...n.name]), elder: ELDER.map((x) => [...x]), rumors: RUMORS.map((x) => [...x]), secrets: [...SECRETS], ending: [...ENDING] };
const fill = (arr, src) => { arr.length = 0; arr.push(...src); };
// Выбор кампании — до запуска игровой сцены (смена кампании перезагружает страницу)
export function setCampaign(n) {
  CAMP = n === 2 || n === 3 ? n : 1;
  VILLAGE_W = CAMP === 3 ? 3800 : 3000;
  const D = CAMP === 2 ? { b: BIOMES2, a: AREA_NAMES2, n: NPC_NAMES2, e: ELDER2, r: RUMORS2, s: SECRETS2, end: ENDING2, v: VICTORY2 }
    : CAMP === 3 ? { b: BIOMES3, a: AREA_NAMES3, n: NPC_NAMES3, e: ELDER3, r: RUMORS3, s: SECRETS3, end: ENDING3, v: VICTORY3 } : null;
  fill(BIOMES, (D ? D.b : C1.biomes).map((b) => ({ ...b })));
  const an = D ? D.a : C1.areaNames; for (const k of Object.keys(AREA_NAMES)) AREA_NAMES[k] = [...an[k]];
  VILLAGE_NPCS.forEach((n, i) => { n.name = D ? [...D.n[n.kind]] : [...C1.npc[i]]; });
  fill(ELDER, D ? D.e : C1.elder); fill(RUMORS, D ? D.r : C1.rumors); fill(SECRETS, D ? D.s : C1.secrets); fill(ENDING, D ? D.end : C1.ending);
  VICTORY_TEXT = D ? D.v : '';
  genAreas();
}
