// Генератор имён героев: слоги в духе края Ашерона.
const A = {
  male: { pre: ['Бр', 'Гор', 'Вал', 'Тор', 'Рад', 'Ярг', 'Хал', 'Дор', 'Св', 'Ол', 'Мир', 'Ст'], mid: ['а', 'о', 'и', 'е', 'у'], end: ['мир', 'гаст', 'вид', 'слав', 'рад', 'бор', 'гнев', 'дан', 'рин', 'тар', 'мунд'] },
  female: { pre: ['Ал', 'Вел', 'Мир', 'Рад', 'Св', 'Ил', 'Ар', 'Зл', 'Ян', 'Ор', 'Лад', 'Нэ'], mid: ['а', 'е', 'и', 'о'], end: ['ина', 'ея', 'ава', 'ета', 'ислава', 'ада', 'рия', 'ла', 'ёна', 'ра'] },
};
const EPITHET = {
  barbarian: ['Камнелом', 'Кривой Топор', 'с Хребта', 'Бурый', 'Громогласный'],
  amazon: ['Быстрая Стрела', 'из Ветлина', 'Соколица', 'Тихий Шаг', 'Лунная'],
  sorceress: ['Пепельная', 'Звездочтица', 'из Белой Башни', 'Огневласая', 'Северная'],
  paladin: ['Белая Стена', 'Светлый', 'из Ашерона', 'Щитоносец', 'Праведный'],
  necromancer: ['Костяной', 'Могильщик', 'из Склепа', 'Бледный', 'Безмолвный'],
};
const FEMALE = { amazon: true, sorceress: true };
const pick = (a) => a[Math.floor(Math.random() * a.length)];
export function randomName(cls = 'barbarian') {
  const S = FEMALE[cls] ? A.female : A.male;
  let n = pick(S.pre) + (Math.random() < 0.5 ? pick(S.mid) : '') + pick(S.end);
  n = n.replace(/(.)\1\1/, '$1$1');
  return Math.random() < 0.55 ? `${n} ${pick(EPITHET[cls] || EPITHET.barbarian)}` : n;
}
export const cleanName = (v) => String(v || '').replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 24);
