// Предметы: грейды, базы, свойства эпических вещей, уникальные (жёлтые) вещи.

export const RARITY = [
  { id: 0, name: 'Обычный', color: '#e8e2d4', mult: 1.0, dur: 30, glow: 0xffffff },
  { id: 1, name: 'Добротный', color: '#5fd35f', mult: 1.3, dur: 40, glow: 0x5fd35f },
  { id: 2, name: 'Редкий', color: '#5aa0ff', mult: 1.6, dur: 50, glow: 0x5aa0ff },
  { id: 3, name: 'Эпический', color: '#c070ff', mult: 1.9, dur: 60, glow: 0xb060ff },
  { id: 4, name: 'Уникальный', color: '#ffc02a', mult: 2.1, dur: 80, glow: 0xffb020 },
  { id: 5, name: 'Эпохальный', color: '#ff6a2a', mult: 2.45, dur: 100, glow: 0xff5a10 },
];
// Арт для эпохальных вещей берётся от уникальных (золото), сверху — огненное свечение
export const artR = (r) => Math.min(4, r);

// Виды доспехов и шлемов: внешний вид + встроенное свойство. Класс чаще находит «свои» виды.
export const STYLES = {
  armor:   { slot: 'chest', names: ['Кожаная куртка', 'Кольчуга', 'Стальной панцирь', 'Обсидиановая броня', 'Золотая броня', 'Броня Эпохи'], k: 1 },
  robe:    { slot: 'chest', names: ['Холщовая мантия', 'Мантия послушника', 'Шёлковая мантия', 'Мантия чародея', 'Мантия архимага', 'Мантия Эпохи'], k: 0.55, imp: (l) => ({ mana: 10 + l * 3 }), t: 'мантия' },
  harness: { slot: 'chest', names: ['Ремённая обвязка', 'Обвязка охотника', 'Боевая сбруя', 'Сбруя берсерка', 'Сбруя вождя', 'Сбруя Эпохи'], k: 0.7, imp: (l) => ({ speed: 5, dmg: 4 + Math.round(l * 0.5) }), t: 'обвязка' },
  tabard:  { slot: 'chest', names: ['Холщовый табард', 'Табард стражника', 'Табард рыцаря', 'Табард храмовника', 'Табард Белой Стены', 'Табард Эпохи'], k: 1.1, imp: (l) => ({ hp: 10 + l * 4 }), t: 'табард' },
  helm:    { slot: 'helm', names: ['Кожаный шлем', 'Железный шлем', 'Стальной шлем', 'Обсидиановый шлем', 'Золотой шлем', 'Шлем Эпохи'], k: 1 },
  hood:    { slot: 'helm', names: ['Холщовый капюшон', 'Капюшон странника', 'Капюшон тени', 'Капюшон некроманта', 'Капюшон Пепла', 'Капюшон Эпохи'], k: 0.6, imp: (l) => ({ mreg: 1 + Math.round(l * 0.2) }), t: 'капюшон' },
  circlet: { slot: 'helm', names: ['Медный обруч', 'Серебряный обруч', 'Диадема', 'Звёздная диадема', 'Венец королевы', 'Венец Эпохи'], k: 0.4, imp: () => ({ crit: 3 }), t: 'обруч' },
  horns:   { slot: 'helm', names: ['Рогатый шлем', 'Шлем с рогами тура', 'Рога вожака', 'Рога Хребта', 'Рога Бури', 'Рога Эпохи'], k: 1, imp: (l) => ({ hp: 8 + l * 3 }), t: 'рогатый шлем' },
};
export const CLASS_STYLES = {
  barbarian: { chest: ['harness'], helm: ['horns'] },
  amazon: { chest: ['harness'], helm: ['circlet'] },
  sorceress: { chest: ['robe'], helm: ['circlet', 'hood'] },
  paladin: { chest: ['tabard'], helm: ['helm'] },
  necromancer: { chest: ['robe'], helm: ['hood'] },
  oracle: { chest: ['robe'], helm: ['hood', 'circlet'] },
  dervish: { chest: ['robe'], helm: ['hood'] },
  tidecaller: { chest: ['robe'], helm: ['circlet'] },
};
export const STYLE_NAMES = { armor: 'доспех', robe: 'мантия', harness: 'обвязка', tabard: 'табард', helm: 'шлем', hood: 'капюшон', circlet: 'обруч', horns: 'рогатый шлем' };

export const SLOTS = ['weapon', 'shield', 'helm', 'chest', 'gloves', 'boots'];
export const SLOT_NAMES = { weapon: 'Оружие', shield: 'Щит', helm: 'Шлем', chest: 'Доспех', gloves: 'Перчатки', boots: 'Сапоги' };
// слоты снаряжения класса: щит — если есть, сапоги — если не русалка
export const classSlots = (cls) => SLOTS.filter((sl) => (sl !== 'shield' || cls.shield) && (sl !== 'boots' || !cls.noBoots));
// подпись слота для класса: у русалки вместо щита — раковина
export const slotName = (sl, cls) => (sl === 'shield' && cls?.offhand === 'conch' ? 'Раковина' : SLOT_NAMES[sl]);

// Материал по грейду — названия
const MAT = ['', 'Железн', 'Стальн', 'Обсидианов', ''];
export const WEAPONS = {
  sword: { names: ['Короткий меч', 'Железный меч', 'Стальной клинок', 'Обсидиановый клинок'], dmg: [5, 9] },
  axe:   { names: ['Топор лесоруба', 'Боевой топор', 'Стальная секира', 'Обсидиановая секира'], dmg: [4, 11] },
  mace:  { names: ['Дубина', 'Железная булава', 'Стальной моргенштерн', 'Обсидиановый молот'], dmg: [6, 8] },
  bow:   { names: ['Охотничий лук', 'Длинный лук', 'Составной лук', 'Обсидиановый лук'], dmg: [4, 9] },
  spear: { names: ['Рогатина', 'Железное копьё', 'Стальная пика', 'Обсидиановое копьё'], dmg: [5, 10] },
  staff: { names: ['Посох ученика', 'Окованный посох', 'Посох мага', 'Обсидиановый посох'], dmg: [4, 8] },
  wand:  { names: ['Ветка ивы', 'Костяной жезл', 'Жезл мага', 'Обсидиановый жезл'], dmg: [3, 7] },
  dagger:{ names: ['Нож', 'Железный кинжал', 'Стальной стилет', 'Обсидиановый кинжал'], dmg: [4, 8] },
  scythe:{ names: ['Серп жнеца', 'Боевая коса', 'Стальная коса', 'Обсидиановая коса'], dmg: [5, 11] },
  conch: { names: ['Ракушка', 'Витая раковина', 'Раковина прибоя', 'Обсидиановая раковина'], dmg: [3, 8] },
};
export const ARMOR = {
  shield: { names: ['Деревянный щит', 'Окованный щит', 'Стальной щит', 'Обсидиановый щит'], armor: 6 },
  helm:   { names: ['Кожаный шлем', 'Железный шлем', 'Стальной шлем', 'Обсидиановый шлем'], armor: 4 },
  chest:  { names: ['Кожаная куртка', 'Кольчуга', 'Стальной панцирь', 'Обсидиановая броня'], armor: 9 },
  gloves: { names: ['Кожаные перчатки', 'Железные рукавицы', 'Стальные латные перчатки', 'Обсидиановые перчатки'], armor: 2 },
  boots:  { names: ['Кожаные сапоги', 'Железные сапоги', 'Стальные сабатоны', 'Обсидиановые сапоги'], armor: 3 },
};
// Добротный (зелёный) использует имена второго уровня; редкий — третьего; эпический — четвёртого
const nameIdx = (rarity) => Math.min(3, rarity);
void MAT;

// Свойства эпических и уникальных вещей
export const AFFIX = {
  dmg:   { t: (v) => `+${v}% к урону`, roll: (l) => 8 + Math.round(l * 1.2) },
  hp:    { t: (v) => `+${v} к здоровью`, roll: (l) => 12 + l * 6 },
  mana:  { t: (v) => `+${v} к мане`, roll: (l) => 8 + l * 3 },
  crit:  { t: (v) => `+${v}% к шансу крита`, roll: () => 4 + Math.round(Math.random() * 4) },
  cdr:   { t: (v) => `Перезарядка навыков −${v}%`, roll: () => 5 + Math.round(Math.random() * 5) },
  mreg:  { t: (v) => `+${v} к восстановлению маны`, roll: (l) => 1 + Math.round(l * 0.25) },
  armor: { t: (v) => `+${v}% к броне`, roll: () => 10 + Math.round(Math.random() * 15) },
  speed: { t: (v) => `+${v}% к скорости бега`, roll: () => 6 + Math.round(Math.random() * 6) },
  leech: { t: (v) => `${v}% урона лечит героя`, roll: () => 2 + Math.round(Math.random() * 2) },
  res:   { t: (v) => `+${v}% к сопротивлению урону`, roll: () => 4 + Math.round(Math.random() * 4) },
};
export const AFFIX_IDS = Object.keys(AFFIX);

// Уникальные вещи. cls — для какого класса (null — для всех). mod(skillId, s) меняет параметры навыка.
export const UNIQUES = [
  // Варвар
  { id: 'u_storm', cls: 'barbarian', slot: 'weapon', kind: 'axe', name: 'Буреносец', aff: { dmg: 25, speed: 10 },
    eff: 'Вихрь: +2 оборота, радиус +25%.', mod: (id, s) => { if (id === 'whirl') { s.hits += 2; s.range *= 1.25; } } },
  { id: 'u_roar', cls: 'barbarian', slot: 'helm', name: 'Рёв Хребта', aff: { hp: 40 },
    eff: 'Боевой клич оглушает всех врагов вокруг на 1.5 с.', mod: (id, s) => { if (id === 'cry') s.stunAll = 1.5; } },
  { id: 'u_moon', cls: 'barbarian', slot: 'chest', name: 'Кровавая луна', aff: { hp: 60, armor: 15 },
    eff: 'Рассечение и Неистовство лечат на 6% урона.', mod: (id, s) => { if (id === 'cleave' || id === 'frenzy') s.leech = (s.leech || 0) + 0.06; } },
  { id: 'u_quake', cls: 'barbarian', slot: 'boots', name: 'Сапоги Каменного прыжка', aff: { speed: 15 },
    eff: 'Прыжок оставляет горящую трещину.', mod: (id, s) => { if (id === 'leap') s.landZone = 0.4; } },
  // Амазонка
  { id: 'u_yew', cls: 'amazon', slot: 'weapon', kind: 'bow', name: 'Шепчущий тис', aff: { dmg: 20, crit: 6 },
    eff: 'Мультивыстрел: +3 стрелы.', mod: (id, s) => { if (id === 'multi') s.count += 3; } },
  { id: 'u_eye', cls: 'amazon', slot: 'helm', name: 'Глаз бури', aff: { mana: 30 },
    eff: 'Меткий выстрел выпускает молнию в 2 соседних врагов.', mod: (id, s) => { if (id === 'shot') s.chainJumps = 2; } },
  { id: 'u_heart', cls: 'amazon', slot: 'chest', name: 'Ледяное сердце', aff: { hp: 40, armor: 10 },
    eff: 'Ледяная стрела всегда замораживает на 0.8 с.', mod: (id, s) => { if (id === 'frost') { s.freeze = 1; s.freezeDur = 0.8; } } },
  // Волшебница
  { id: 'u_lastfire', cls: 'sorceress', slot: 'weapon', kind: 'staff', name: 'Посох Последнего Огня', aff: { dmg: 25, mreg: 3 },
    eff: 'Огненный шар раскалывается на 3 малых шара.', mod: (id, s) => { if (id === 'fireball') s.split = 3; } },
  { id: 'u_frostcrown', cls: 'sorceress', slot: 'helm', name: 'Корона инея', aff: { mana: 40 },
    eff: 'Ледяная нова срабатывает дважды.', mod: (id, s) => { if (id === 'nova') s.twice = 1; } },
  { id: 'u_stormhands', cls: 'sorceress', slot: 'gloves', name: 'Перчатки грозы', aff: { cdr: 10 },
    eff: 'Цепная молния: +3 прыжка.', mod: (id, s) => { if (id === 'chain' || id === 'javelin') s.jumps += 3; } },
  // Паладин
  { id: 'u_light', cls: 'paladin', slot: 'weapon', kind: 'mace', name: 'Свет Ашерона', aff: { dmg: 22, leech: 3 },
    eff: 'Рвение: +2 удара, двойной урон по нежити.', mod: (id, s) => { if (id === 'zeal') { s.hits += 2; s.undead = 1; } } },
  { id: 'u_wall', cls: 'paladin', slot: 'shield', name: 'Щит Белой Стены', aff: { armor: 30, hp: 30 },
    eff: 'Удар щитом освящает землю в месте удара.', mod: (id, s) => { if (id === 'bash') s.landZone = 0.5; } },
  { id: 'u_heaven', cls: 'paladin', slot: 'gloves', name: 'Наручи Небес', aff: { crit: 6 },
    eff: 'Небесный кулак бьёт ещё 2 молниями рядом.', mod: (id, s) => { if (id === 'fist') s.extraBolts = 2; } },
  // Некромант
  { id: 'u_bones', cls: 'necromancer', slot: 'weapon', kind: 'wand', name: 'Жезл Тысячи Костей', aff: { dmg: 20, mana: 20 },
    eff: 'Костяное копьё летит веером из 3 копий.', mod: (id, s) => { if (id === 'spear') { s.count = 3; s.fan = true; } } },
  { id: 'u_grave', cls: 'necromancer', slot: 'helm', name: 'Венец Могильщика', aff: { hp: 30 },
    eff: 'Поднять скелета: +2 скелета.', mod: (id, s) => { if (id === 'skel') s.max += 2; } },
  { id: 'u_corpsewalk', cls: 'necromancer', slot: 'boots', name: 'Сапоги Трупохода', aff: { speed: 12 },
    eff: 'Взрыв трупа без маны, радиус +30%.', mod: (id, s) => { if (id === 'corpse') { s.mana = 0; s.radius *= 1.3; } } },
  // Для всех
  { id: 'u_hide', cls: null, slot: 'chest', name: 'Шкура Кривозуба', aff: { hp: 80, armor: 20 },
    eff: 'Враги, бьющие героя, получают 15% урона в ответ.', mod: () => {}, thorns: 0.15 },
  { id: 'u_walkers', cls: null, slot: 'boots', name: 'Скороходы Паромщика', aff: { speed: 22, mreg: 2 },
    eff: 'Зелья восстанавливают на 50% больше.', mod: () => {}, potion: 0.5 },
  { id: 'u_ash', cls: null, slot: 'gloves', name: 'Пепельные персты', aff: { dmg: 15 },
    eff: 'Каждый 5-й удар навыка поджигает цель.', mod: (id, s) => { s.burn = (s.burn || 0) + 0.1; } },
  // Вещи краёв: падают только в своём крае (чаще всего — с его хозяина)
  // Кампания 1
  { id: 'b_forest1', biome: 'forest', slot: 'helm', name: 'Корона Курганного Короля', aff: { hp: 50, res: 6 }, eff: 'Найдена в курганах Ржавого леса. Мёртвые короли не любят делиться.', mod: () => {} },
  { id: 'b_forest2', biome: 'forest', slot: 'boots', name: 'Сапоги из рыжей листвы', aff: { speed: 18, crit: 4 }, eff: 'Шаги не слышны даже по сухой листве.', mod: () => {} },
  { id: 'b_forest3', biome: 'forest', slot: 'weapon', name: 'Сук Старого Дуба', aff: { dmg: 18, hp: 30 }, eff: 'Корни помнят каждого, кто поднимал на лес топор.', mod: () => {} },
  { id: 'b_swamp1', biome: 'swamp', slot: 'chest', name: 'Чешуя Королевы Топей', aff: { hp: 60, res: 8 }, eff: 'Враги, бьющие героя, получают 10% урона в ответ.', mod: () => {}, thorns: 0.1 },
  { id: 'b_swamp2', biome: 'swamp', slot: 'gloves', name: 'Перчатки утопленника', aff: { leech: 4, mana: 25 }, eff: 'Холодные и всегда мокрые.', mod: () => {} },
  { id: 'b_swamp3', biome: 'swamp', slot: 'helm', name: 'Колокол из тумана', aff: { mreg: 4, cdr: 8 }, eff: 'Иногда в нём слышен звон колоколов Ашерона.', mod: () => {} },
  { id: 'b_mountains1', biome: 'mountains', slot: 'shield', name: 'Плита перевала', aff: { armor: 35, hp: 40 }, eff: 'Вырублена из скалы, которой великан платил дань.', mod: () => {} },
  { id: 'b_mountains2', biome: 'mountains', slot: 'gloves', name: 'Кулаки Камнереза', aff: { dmg: 16, armor: 12 }, eff: 'Гранит тоже трескается, если бить долго.', mod: () => {} },
  { id: 'b_mountains3', biome: 'mountains', slot: 'chest', name: 'Шуба снежного тура', aff: { hp: 90, res: 5 }, eff: 'Ветер Хребта не проходит сквозь мех.', mod: () => {} },
  { id: 'b_ash1', biome: 'ash', slot: 'weapon', name: 'Тлеющий клинок кузни', aff: { dmg: 26 }, eff: 'Каждый удар навыка может поджечь цель.', mod: (id, s) => { s.burn = (s.burn || 0) + 0.12; } },
  { id: 'b_ash2', biome: 'ash', slot: 'boots', name: 'Поступь по углям', aff: { speed: 15, res: 8 }, eff: 'Подошвы давно расплавились и застыли заново.', mod: () => {} },
  { id: 'b_ash3', biome: 'ash', slot: 'helm', name: 'Маска пепельного жреца', aff: { crit: 8, mana: 30 }, eff: 'Под маской нет лица — только жар.', mod: () => {} },
  { id: 'b_edge1', biome: 'edge', slot: 'chest', name: 'Плащ Края Мира', aff: { hp: 70, cdr: 10 }, eff: 'Сшит из темноты, что лежит за последней дорогой.', mod: () => {} },
  { id: 'b_edge2', biome: 'edge', slot: 'weapon', name: 'Осколок Пустоты', aff: { dmg: 30, crit: 5 }, eff: 'Режет не плоть, а то, что её держит.', mod: () => {} },
  { id: 'b_edge3', biome: 'edge', slot: 'gloves', name: 'Руки Стража Врат', aff: { leech: 5, dmg: 12 }, eff: 'Зелья восстанавливают на 30% больше.', mod: () => {}, potion: 0.3 },
  // Кампания 2
  { id: 'b_oasis1', biome: 'oasis', slot: 'helm', name: 'Тюрбан Караван-шейха', aff: { mana: 30, mreg: 3 }, eff: 'Пахнет финиками и чужими деньгами.', mod: () => {} },
  { id: 'b_oasis2', biome: 'oasis', slot: 'boots', name: 'Сандалии водоноса', aff: { speed: 20 }, eff: 'Зелья восстанавливают на 40% больше.', mod: () => {}, potion: 0.4 },
  { id: 'b_oasis3', biome: 'oasis', slot: 'weapon', name: 'Ятаган Пальмовых садов', aff: { dmg: 20, speed: 6 }, eff: 'Им срезали финики, пока в сады не пришли скорпионы.', mod: () => {} },
  { id: 'b_canyon1', biome: 'canyon', slot: 'chest', name: 'Панцирь Урга', aff: { hp: 70, armor: 15 }, eff: 'Враги, бьющие героя, получают 12% урона в ответ.', mod: () => {}, thorns: 0.12 },
  { id: 'b_canyon2', biome: 'canyon', slot: 'gloves', name: 'Пращевые перчатки', aff: { crit: 8, dmg: 10 }, eff: 'Ладонь помнит вес каждого камня.', mod: () => {} },
  { id: 'b_canyon3', biome: 'canyon', slot: 'shield', name: 'Щит из красного камня', aff: { armor: 30, res: 6 }, eff: 'Выточен из стены каньона.', mod: () => {} },
  { id: 'b_buried1', biome: 'buried', slot: 'helm', name: 'Маска Нефрет', aff: { hp: 40, cdr: 10 }, eff: 'Золото не тускнеет. Взгляд тоже.', mod: () => {} },
  { id: 'b_buried2', biome: 'buried', slot: 'chest', name: 'Пелены бальзамировщика', aff: { hp: 50, leech: 4 }, eff: 'Пропитаны смолой, что не даёт телу умереть до конца.', mod: () => {} },
  { id: 'b_buried3', biome: 'buried', slot: 'weapon', name: 'Скарабей-хопеш', aff: { dmg: 24, crit: 4 }, eff: 'Изогнут, как жук, и так же живуч.', mod: () => {} },
  { id: 'b_glass1', biome: 'glass', slot: 'weapon', name: 'Стеклянный клинок Иблара', aff: { dmg: 28, crit: 6 }, eff: 'Звенит, когда рядом враг.', mod: () => {} },
  { id: 'b_glass2', biome: 'glass', slot: 'boots', name: 'Поступь Ветров', aff: { speed: 25, res: 4 }, eff: 'Песок под ногами застывает зеркалом.', mod: () => {} },
  { id: 'b_glass3', biome: 'glass', slot: 'gloves', name: 'Перчатки стеклодува', aff: { dmg: 14, mana: 30 }, eff: 'Каждый удар навыка может поджечь цель.', mod: (id, s) => { s.burn = (s.burn || 0) + 0.1; } },
  { id: 'b_sunnecro1', biome: 'sunnecro', slot: 'chest', name: 'Облачение Сет-Ахмара', aff: { hp: 80, cdr: 8 }, eff: 'Солнце, нашитое на ткань, всё ещё греет.', mod: () => {} },
  { id: 'b_sunnecro2', biome: 'sunnecro', slot: 'helm', name: 'Венец Полуденного Бога', aff: { crit: 7, hp: 40 }, eff: 'Тень того, кто его носит, исчезает в полдень.', mod: () => {} },
  { id: 'b_sunnecro3', biome: 'sunnecro', slot: 'shield', name: 'Солнечный диск', aff: { armor: 34, res: 8 }, eff: 'Враги, бьющие героя, получают 10% урона в ответ.', mod: () => {}, thorns: 0.1 },
];
// Эпохальные вещи (падают с боссов): сами вызывают дополнительные атаки и эффекты.
// trig: every — раз в N секунд; hurt — когда героя ранят; cast — при применении навыка; kill — при убийстве; low — при низком здоровье
export const EPOCHS = [
  { id: 'e_thunder', slot: 'weapon', name: 'Гнев Грома', trig: 'every', cd: 4, eff: 'Каждые 4 с молния бьёт ближайшего врага и перескакивает ещё на двоих.' },
  { id: 'e_reaper', slot: 'weapon', name: 'Клинок Жатвы', trig: 'kill', cd: 0.4, eff: 'Убитые враги взрываются костяными осколками, раня соседей.' },
  { id: 'e_maw', slot: 'chest', name: 'Пасть Пламени', trig: 'hurt', cd: 3, eff: 'Когда героя ранят, вокруг вспыхивает огненное кольцо (не чаще раза в 3 с).' },
  { id: 'e_heart', slot: 'chest', name: 'Сердце Вечного Города', trig: 'low', cd: 30, eff: 'При здоровье ниже 30% — вспышка света: лечит 40% и отбрасывает врагов (раз в 30 с).' },
  { id: 'e_frost', slot: 'helm', name: 'Ледяной Рок', trig: 'every', cd: 6, eff: 'Каждые 6 с ледяная волна замедляет и ранит всех вокруг.' },
  { id: 'e_stars', slot: 'helm', name: 'Венец Звездопада', trig: 'every', cd: 9, eff: 'Каждые 9 с метеор падает в гущу врагов.' },
  { id: 'e_blades', slot: 'gloves', name: 'Призрачные Клинки', trig: 'cast', cd: 0.8, eff: 'Каждый навык выпускает два призрачных клинка во врагов.' },
  { id: 'e_eagle', slot: 'gloves', name: 'Перчатки Орлиного Глаза', trig: 'cast', cd: 2.5, eff: 'Навыки выпускают залп из трёх самонаводящихся стрел.' },
  { id: 'e_abyss', slot: 'boots', name: 'Поступь Бездны', trig: 'move', cd: 1.1, eff: 'На бегу за героем остаётся след тёмного пламени.' },
  { id: 'e_aegis', slot: 'shield', name: 'Эгида Первого Стража', trig: 'every', cd: 12, eff: 'Каждые 12 с золотой щит поглощает урон, равный 25% здоровья.' },
];
export const EPOCH_BY_ID = Object.fromEntries(EPOCHS.map((e) => [e.id, e]));
// край, где сейчас падает добыча (id биома): вещи краёв падают только там
let lootBiome = null;
export const setLootBiome = (id) => (lootBiome = id);
export const UNIQUE_BY_ID = Object.fromEntries(UNIQUES.map((u) => [u.id, u]));

let uid = 1;
export const setUid = (v) => (uid = Math.max(uid, v));
export const getUid = () => uid;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];

export function rollRarity(bonus = 0) {
  const r = Math.random();
  if (r < 0.005 + bonus * 0.3) return 4;
  if (r < 0.025 + bonus * 0.7) return 3;
  if (r < 0.09 + bonus) return 2;
  if (r < 0.32 + bonus) return 1;
  return 0;
}

// cls — класс героя (чтобы падало подходящее оружие)
// Сила вещей растёт со сложностью медленнее врагов (у тех ×64 за ступень), и отставание копится.
let lootDiff = 0;
export const setLootDiff = (d) => (lootDiff = d || 0);
// отставание: каждая ступень ещё в 2^(1/3) ≈ 1,26 раза; к «Аду II» (df = 3) вещи вдвое слабее, чем по старой формуле
export const DIFF_LAG = (df) => Math.pow(2, -df / 3);
export const DIFF_POWER = (df) => (df > 0 ? Math.pow(64, df) * 0.5 * DIFF_LAG(df) : 1);
// вещи старых сохранений — к новой силе
export function rescaleOld(it) {
  if (!it?.df) return;
  const k = DIFF_LAG(it.df);
  if (it.slot === 'weapon') { it.min = Math.max(1, Math.round(it.min * k)); it.max = Math.max(it.min + 1, Math.round(it.max * k)); }
  else it.armor = Math.max(1, Math.round(it.armor * k));
}
export function makeItem(ilvl, rarity, slot, cls) {
  const it = makeItem0(ilvl, rarity, slot, cls);
  if (lootDiff > 0) {
    const P = DIFF_POWER(lootDiff);
    if (it.slot === 'weapon') { it.min = Math.round(it.min * P); it.max = Math.max(it.min + 1, Math.round(it.max * P)); }
    else it.armor = Math.round(it.armor * P);
    it.df = lootDiff;
  }
  return it;
}
// раковина ранней версии русалки лежала в слоте оружия — переводим в слот раковины
export function fixConch(it) {
  if (!it || it.kind !== 'conch' || it.slot === 'shield') return it;
  const lv = 1 + (it.ilvl - 1) * 0.24;
  it.slot = 'shield'; it.aff ||= {};
  it.armor = Math.max(1, Math.round(2 * lv * RARITY[it.rarity].mult * (it.df ? DIFF_POWER(it.df) : 1)));
  it.aff.dmg = Math.max(it.aff.dmg || 0, Math.round((6 + it.ilvl * 0.8) * (0.6 + it.rarity * 0.25)));
  delete it.min; delete it.max;
  return it;
}
function makeItem0(ilvl, rarity, slot, cls) {
  if (rarity === undefined || rarity === null) rarity = rollRarity();
  if (rarity === 4) {
    const ok = (u) => (!u.cls || u.cls === cls.id) && (!slot || u.slot === slot) && (u.slot !== 'shield' || (cls.shield && !cls.offhand)) && (u.slot !== 'boots' || !cls.noBoots);
    const land = UNIQUES.filter((u) => u.biome && u.biome === lootBiome && ok(u));
    const pool = UNIQUES.filter((u) => !u.biome && ok(u));
    // в каждом крае половина уникальных — вещи этого края
    const from = land.length && (Math.random() < 0.5 || !pool.length) ? land : pool;
    if (from.length) return makeUnique(pick(from), ilvl, cls);
    rarity = 3;
  }
  const slots = classSlots(cls);
  slot ||= pick(slots);
  const R = RARITY[rarity];
  const lv = 1 + (ilvl - 1) * 0.24;
  const it = { id: uid++, slot, rarity, ilvl, maxDur: R.dur, dur: R.dur, aff: {} };
  if (slot === 'weapon') {
    it.kind = Math.random() < 0.85 ? pick(cls.weapons) : pick(Object.keys(WEAPONS).filter((k) => k !== 'conch'));
    const b = WEAPONS[it.kind];
    it.name = b.names[nameIdx(rarity)];
    it.min = Math.max(1, Math.round(b.dmg[0] * lv * R.mult * rnd(0.9, 1.1)));
    it.max = Math.max(it.min + 1, Math.round(b.dmg[1] * lv * R.mult * rnd(0.9, 1.1)));
  } else if (slot === 'shield' && cls.offhand === 'conch') {
    // раковина зовущей прилив: немного брони и сила призыва
    it.kind = 'conch';
    it.name = WEAPONS.conch.names[nameIdx(rarity)];
    it.armor = Math.max(1, Math.round(2 * lv * R.mult * rnd(0.9, 1.1)));
    it.aff.dmg = Math.round((6 + ilvl * 0.8) * (0.6 + rarity * 0.25));
  } else {
    it.kind = slot;
    const b = ARMOR[slot];
    it.name = b.names[nameIdx(rarity)];
    let k = 1;
    if (slot === 'chest' || slot === 'helm') {
      const own = CLASS_STYLES[cls.id]?.[slot] || [];
      const all = Object.keys(STYLES).filter((st) => STYLES[st].slot === slot);
      it.style = Math.random() < 0.65 && own.length ? pick(own) : pick(all);
      const S = STYLES[it.style];
      it.name = S.names[Math.min(5, rarity)];
      k = S.k;
      if (S.imp) it.imp = S.imp(ilvl);
    }
    it.armor = Math.max(1, Math.round(b.armor * k * lv * R.mult * rnd(0.85, 1.15)));
  }
  if (rarity === 5) {
    const E = pick(EPOCHS.filter((e) => !e.slot || e.slot === slot));
    it.epoch = E.id; it.name = E.name;
    const ids = [...AFFIX_IDS].sort(() => Math.random() - 0.5).slice(0, 3);
    ids.forEach((a) => (it.aff[a] = Math.round(AFFIX[a].roll(ilvl) * 1.2)));
    it.value = Math.round((8 + ilvl * 6) * 12);
    return it;
  }
  if (rarity === 3) {
    const ids = [...AFFIX_IDS].sort(() => Math.random() - 0.5).slice(0, 2);
    ids.forEach((a) => (it.aff[a] = AFFIX[a].roll(ilvl)));
    it.name = epicName(it);
  }
  it.value = Math.round((8 + ilvl * 6) * (1 + rarity * 1.4));
  return it;
}

function makeUnique(u, ilvl, cls) {
  const lv = 1 + (ilvl - 1) * 0.24;
  const R = RARITY[4];
  const it = { id: uid++, slot: u.slot, rarity: 4, ilvl, maxDur: R.dur, dur: R.dur, uid: u.id, name: u.name, aff: { ...u.aff } };
  if (u.slot === 'weapon') {
    it.kind = u.kind || pick(cls.weapons);
    const b = WEAPONS[it.kind];
    it.min = Math.round(b.dmg[0] * lv * R.mult); it.max = Math.round(b.dmg[1] * lv * R.mult);
  } else { it.kind = u.slot; it.armor = Math.round(ARMOR[u.slot].armor * lv * R.mult); }
  it.value = Math.round((8 + ilvl * 6) * 8);
  return it;
}

const EPIC_PREFIX = ['Пепельн', 'Сумрачн', 'Звёздн', 'Кровав', 'Грозов', 'Безмолвн'];
const NOUN = { sword: ['клинок', 'm'], axe: ['секира', 'f'], mace: ['молот', 'm'], bow: ['лук', 'm'], spear: ['копьё', 'n'], staff: ['посох', 'm'], wand: ['жезл', 'm'], dagger: ['кинжал', 'm'], scythe: ['коса', 'f'], conch: ['раковина', 'f'],
  shield: ['щит', 'm'], helm: ['шлем', 'm'], chest: ['панцирь', 'm'], gloves: ['перчатки', 'p'], boots: ['сапоги', 'p'] };
const END = { m: 'ый', f: 'ая', n: 'ое', p: 'ые' };
function epicName(it) {
  const [n, g] = NOUN[it.kind] || NOUN[it.slot] || ['оружие', 'n']; // новый вид вещи без имени не должен ронять игру
  return `${pick(EPIC_PREFIX)}${END[g]} ${n}`;
}

export function itemPower(it) { return it.slot === 'weapon' ? (it.min + it.max) / 2 : it.armor; }
