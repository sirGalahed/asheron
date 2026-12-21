// Главное меню: выбор существующих героев и создание нового с большим портретом класса.
import { CLASSES } from './classes.js';
import { listChars, deleteChar } from './state.js';
import { randomName, cleanName } from './names.js';
import { diffName } from './world.js';
import { skillIcon } from './tex.js';
import { CLASS_BUFF } from './buffs.js';
import { ART } from './tex.js';

const ORDER = ['barbarian', 'amazon', 'sorceress', 'paladin', 'necromancer'];
const LORE = {
  barbarian: 'Последний из клана Камнеломов. Хребет пал за одну ночь, когда с перевала спустились те, кому нет имени. Он шёл по их следу до самых ворот Ашерона — и ворота закрылись перед ним. Он не умеет просить. Он умеет ломать.',
  amazon: 'Дочь лесного народа с Ветлина Брода. Её учили читать ветер, следы и сердца зверей. Когда в лесу заржавели деревья, а звери стали ходить на двух ногах, она взяла копьё матери и пошла туда, откуда пришла гниль.',
  sorceress: 'Ученица Белой Башни, единственная, кто вышел из неё живой. Огонь слушается её охотнее, чем люди. Она ищет в Ашероне ответ, который сожгли вместе с её учителями, — и не боится сжечь ещё больше.',
  paladin: 'Рыцарь Белой Стены, давший обет хранить дорогу к вечному городу. Орден пал, вера осталась. Он несёт щит с крестом, который не раз раскалывался, и каждый раз чинил его сам.',
  necromancer: 'Изгнанник из склепов Предела. Он знает, что смерть — не конец, а дверь, и кто-то держит её открытой. Мёртвые служат ему без страха; живые — со страхом. Ему важно только одно: закрыть эту дверь.',
};
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const img = (c) => `img/cls_${c}.jpg`;

import { audioInit, setMusic } from './audio.js';
export function showMenu(root, { onPlay, onCreate }) {
  root.__redraw = () => draw();
  // музыка главного меню — с первого касания (браузер не даёт звук раньше)
  const startMusic = () => { audioInit(); setMusic({ menu: true }); };
  root.addEventListener('pointerdown', startMusic, { once: true });
  root.addEventListener('keydown', startMusic, { once: true });
  let mode = listChars().length ? 'list' : 'create';
  let cur = 'barbarian', name = '', auto = true, delArm = null;
  const draw = () => {
    ['ui_close', 'ui_dice'].forEach((k) => { if (ART()[k]) document.documentElement.style.setProperty(`--${k.replace('_', '-')}`, `url(${ART()[k]})`); });
    const chars = listChars();
    if (mode === 'list') {
      root.innerHTML = `
        <div class="menu"><div class="mlogo"><h1>Ашерон</h1><p>Вечный город закрыл свои врата</p></div>
          <div class="mlist">
            <h3>Ваши герои</h3>
            <div class="mchars">${chars.map((c) => `
              <div class="mchar" data-id="${esc(c.id)}">
                <img src="${img(c.cls)}" alt="">
                <div><b>${esc(c.name)}</b><span>${esc(CLASSES[c.cls]?.name || c.cls)} · ур. ${c.level | 0}${c.diff ? ` · ${esc(diffName(c.diff))}` : ''}</span></div>
                <button class="mplay" data-play="${esc(c.id)}">Играть</button>
                <button class="mdel ${delArm === c.id ? 'arm' : ''}" data-del="${esc(c.id)}" title="${delArm === c.id ? 'Нажмите ещё раз, чтобы удалить героя' : 'Удалить героя'}" aria-label="Удалить героя">✕</button>
              </div>`).join('')}</div>
            <button class="mnew" id="m-new">Создать героя</button>
          </div>
          <small class="mhelp">Стрелки или WASD — идти, ↑ у дома — войти, E — говорить, пробел — прыжок, I — сумка, K — навыки, T — портал, Enter — чат.</small>
        </div>`;
      root.querySelectorAll('[data-play]').forEach((b) => (b.onclick = () => onPlay(b.dataset.play)));
      root.querySelectorAll('.mchar').forEach((d) => (d.ondblclick = () => onPlay(d.dataset.id)));
      root.querySelectorAll('[data-del]').forEach((b) => (b.onclick = (e) => {
        e.stopPropagation();
        const id = b.dataset.del;
        if (delArm !== id) { delArm = id; draw(); setTimeout(() => { if (delArm === id) { delArm = null; draw(); } }, 3500); return; }
        deleteChar(id); delArm = null; if (!listChars().length) mode = 'create'; draw();
      }));
      root.querySelector('#m-new').onclick = () => { mode = 'create'; draw(); };
      return;
    }
    if (auto) name = randomName(cur);
    const C = CLASSES[cur];
    const skills = Object.entries(C.skills).slice(0, 4);
    root.innerHTML = `
      <div class="menu create">
        <div class="cbig"><img src="${img(cur)}" alt="${esc(C.name)}" class="fade"></div>
        <div class="cside">
          <div class="cpick">${ORDER.map((c) => `<button class="cp ${c === cur ? 'on' : ''}" data-c="${c}" title="${esc(CLASSES[c].name)}"><img src="${img(c)}" alt=""><span>${esc(CLASSES[c].name)}</span></button>`).join('')}</div>
          <div class="cinfo fade">
            <h2>${esc(C.name)}</h2>
            <p class="ctag">${esc(C.desc)}</p>
            <p class="clore">${esc(LORE[cur])}</p>
            <h4>Особенность: ${esc(CLASS_BUFF[cur].n)} · сопротивление урону ${CLASS_BUFF[cur].res}%</h4>
            <p class="cbuff">${esc(CLASS_BUFF[cur].d)}</p>
            <h4>Основные навыки</h4>
            <div class="cskills">${skills.map(([id, sk]) => `<div><img src="${skillIcon(id, sk.color)}" alt=""><b>${esc(sk.name)}</b><span>${esc(sk.desc)}</span></div>`).join('')}</div>
            <div class="cname"><label for="cn">Имя героя</label><input id="cn" maxlength="24" autocomplete="off" spellcheck="false" value="${esc(name)}"><button id="cn-r" title="Придумать имя" aria-label="Придумать имя">🎲</button></div>
            <div class="cgo">${listChars().length ? '<button class="ghost" id="c-back">← К героям</button>' : ''}<button id="c-go">Начать</button></div>
          </div>
        </div>
      </div>`;
    root.querySelectorAll('[data-c]').forEach((b) => (b.onclick = () => { cur = b.dataset.c; draw(); }));
    const inp = root.querySelector('#cn');
    inp.oninput = () => { name = inp.value; auto = false; };
    root.querySelector('#cn-r').onclick = () => { auto = true; draw(); };
    const back = root.querySelector('#c-back'); if (back) back.onclick = () => { mode = 'list'; draw(); };
    root.querySelector('#c-go').onclick = () => onCreate(cur, cleanName(name) || randomName(cur));
  };
  draw();
}

// Выбор кампании — после выбора или создания героя
export function showCampaigns(root, hero, camps, { onPick, onBack }) {
  const prog = (id) => {
    const st = (hero.camp || 1) === id ? hero : hero.camps?.[id];
    if (!st) return 'Не начата';
    const b = (st.bosses || []).length;
    return `Боссов повержено: ${b}/5${st.diff ? ` · ${esc(diffName(st.diff))}` : ''}`;
  };
  root.innerHTML = `
    <div class="menu camps"><div class="mlogo"><h1>Ашерон</h1><p>${esc(hero.name || '')}: выберите путь</p></div>
      <div class="campgrid">${camps.map((c) => `
        <button class="camp ${(hero.camp || 1) === c.id ? 'last' : ''}" data-camp="${c.id}">
          <div class="cimg" style="background-image:url('${c.img}')"></div>
          <div class="ctext"><h3>${esc(c.name)}</h3><p class="csub">${esc(c.sub)}</p>${c.story.map((t) => `<p class="cstory">${esc(t)}</p>`).join('')}<small>${prog(c.id)}</small></div>
        </button>`).join('')}</div>
      <button class="ghost" id="camp-back">← К героям</button>
    </div>`;
  root.querySelectorAll('[data-camp]').forEach((b) => (b.onclick = () => onPick(+b.dataset.camp)));
  root.querySelector('#camp-back').onclick = onBack;
}
