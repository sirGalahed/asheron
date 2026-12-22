// Главное меню: выбор существующих героев и создание нового с большим портретом класса.
import { CLASSES } from './classes.js';
import { listChars, deleteChar } from './state.js';
import { randomName, cleanName } from './names.js';
import { diffName } from './world.js';
import { skillIcon } from './tex.js';
import { CLASS_BUFF } from './buffs.js';
import { ART } from './tex.js';

const ORDER = ['barbarian', 'amazon', 'sorceress', 'paladin', 'necromancer'];
export const LORE = {
  barbarian: 'Последний из клана Камнеломов. Хребет пал за одну ночь, когда с перевала спустились те, кому нет имени. Он шёл по их следу до самых ворот Ашерона — и ворота закрылись перед ним. Он не умеет просить. Он умеет ломать.',
  amazon: 'Дочь лесного народа с Ветлина Брода. Её учили читать ветер, следы и сердца зверей. Когда в лесу заржавели деревья, а звери стали ходить на двух ногах, она взяла копьё матери и пошла туда, откуда пришла гниль.',
  sorceress: 'Ученица Белой Башни, единственная, кто вышел из неё живой. Огонь слушается её охотнее, чем люди. Она ищет в Ашероне ответ, который сожгли вместе с её учителями, — и не боится сжечь ещё больше.',
  paladin: 'Рыцарь Белой Стены, давший обет хранить дорогу к вечному городу. Орден пал, вера осталась. Он несёт щит с крестом, который не раз раскалывался, и каждый раз чинил его сам.',
  necromancer: 'Изгнанник из склепов Предела. Он знает, что смерть — не конец, а дверь, и кто-то держит её открытой. Мёртвые служат ему без страха; живые — со страхом. Ему важно только одно: закрыть эту дверь.',
};
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const img = (c) => `img/cls_${c}.jpg`;
import { LOCKED, LOCKED_ORDER, isUnlocked } from './unlocks.js';
// классы-награды можно создавать после открытия (а в режиме разработки — сразу)
const playable = (c) => isUnlocked(c) || /[?&]dev\b/.test(location.search);

import { audioInit, setMusic } from './audio.js';
export function showMenu(root, { onPlay, onCreate }) {
  const picks = () => ORDER.map((c) => `<button class="cp ${c === cur ? 'on' : ''}" data-c="${c}" title="${esc(CLASSES[c].name)}"><img src="${img(c)}" alt=""><span>${esc(CLASSES[c].name)}</span></button>`).join('')
    + LOCKED_ORDER.map((c) => `<button class="cp ${c === cur ? 'on' : ''} ${playable(c) ? '' : 'lock'}" data-c="${c}" title="${esc(LOCKED[c].name)}"><img src="${img(c)}" alt=""><i class="lk">🔒</i><span>${esc(LOCKED[c].name)}</span></button>`).join('');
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
    const L = LOCKED[cur];
    if (L && !playable(cur)) {
      // класс-награда: виден в выборе с замком
      const open = false;
      root.innerHTML = `
      <div class="menu create">
        <div class="cbig"><img src="${img(cur)}" alt="${esc(L.name)}" class="fade ${open ? '' : 'locked'}"></div>
        <div class="cside">
          <div class="cpick">${picks()}</div>
          <div class="cinfo fade">
            <h2>${esc(L.name)}</h2>
            <p class="ctag">${esc(L.desc)}</p>
            <p class="clore">${esc(L.lore)}</p>
            <h4>Особенность: ${esc(L.feat)}</h4>
            <h4>Навыки</h4>
            <p class="cbuff">${L.skills.map(esc).join(' · ')}</p>
            <p class="clock">${open ? `Открыт за прохождение кампании «${esc(L.campName)}». Класс появится в игре с ближайшим обновлением.` : `Заблокирован. Награда за прохождение кампании «${esc(L.campName)}» любым героем.`}</p>
            <div class="cgo">${listChars().length ? '<button class="ghost" id="c-back">← К героям</button>' : ''}<button id="c-go" disabled>${open ? 'Скоро' : '🔒 Заблокирован'}</button></div>
          </div>
        </div>
      </div>`;
      root.querySelectorAll('[data-c]').forEach((b) => (b.onclick = () => { cur = b.dataset.c; draw(); }));
      const bk = root.querySelector('#c-back'); if (bk) bk.onclick = () => { mode = 'list'; draw(); };
      return;
    }
    if (auto) name = randomName(cur);
    const C = CLASSES[cur];
    const skills = Object.entries(C.skills).slice(0, 4);
    root.innerHTML = `
      <div class="menu create">
        <div class="cbig"><img src="${img(cur)}" alt="${esc(C.name)}" class="fade"></div>
        <div class="cside">
          <div class="cpick">${picks()}</div>
          <div class="cinfo fade">
            <h2>${esc(C.name)}</h2>
            <p class="ctag">${esc(C.desc)}</p>
            <p class="clore">${esc(LORE[cur] || L?.lore || '')}</p>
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
export function showCampaigns(root, hero, camps, { onPick, onBack, onArena, onRating }) {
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
        </button>`).join('')}${onArena ? `
        <div class="camp arena-card" id="camp-arena" role="button" tabindex="0">
          <div class="cimg" style="background-image:url('img/arena.jpg');background-position:center 65%"></div>
          <div class="ctext"><h3>Арена</h3><p class="csub">Бой один на один: с живым игроком или с ботом своего уровня</p>
            <p class="cstory">Пять секунд на поиск соперника. Если никого нет — выйдет случайный герой твоего уровня со своими умениями. За каждую победу — золотая звезда.</p>
            <div class="astars">${Array.from({ length: 5 }, (_, i) => `<i class="${i < (hero.stars || 0) ? 'on' : ''}">★</i>`).join('')}</div>
            <div class="abtns"><button class="go" id="arena-go">В бой</button><button class="ghost" id="arena-rating">Рейтинг</button></div>
          </div>
        </div>` : ''}</div>

      <button class="ghost" id="camp-back">← К героям</button>
    </div>`;
  root.querySelectorAll('[data-camp]').forEach((b) => (b.onclick = () => onPick(+b.dataset.camp)));
  root.querySelector('#camp-back').onclick = onBack;
  const ab = root.querySelector('#camp-arena');
  if (ab) {
    ab.onclick = (ev) => { if (ev.target.closest('#arena-rating')) return; onArena(); };
    root.querySelector('#arena-rating').onclick = (ev) => { ev.stopPropagation(); onRating?.(); };
  }
}

// Рейтинг арены прямо из меню: две вкладки, место — по уровню побеждённого соперника
export function showRating(rows, { status, onClose }) {
  let tab = 'pvp';
  const el = document.createElement('div'); el.className = 'rating-ov';
  const draw = () => {
    const list = (rows?.[tab] || []);
    el.innerHTML = `<div class="panel"><header><h2>Рейтинг арены</h2><button class="x" data-x aria-label="Закрыть">✕</button></header>
      <div class="tabs"><button class="${tab === 'pvp' ? 'on' : ''}" data-tab="pvp">PVP</button><button class="${tab === 'bots' ? 'on' : ''}" data-tab="bots">BOTS</button></div>
      <p class="sub">${esc(status || 'Место — по уровню самого сильного побеждённого соперника.')}</p>
      <table class="lead"><tr><th>#</th><th>Герой</th><th>Класс</th><th>Лучший соперник</th><th>Побед</th></tr>
      ${list.length ? list.map((r, i) => `<tr><td>${i + 1}</td><td>${esc(r.n || 'Странник')}</td><td>${esc(CLASSES[r.c]?.name || '')}</td><td>ур. ${r.best | 0}</td><td>${r.wins | 0}</td></tr>`).join('') : '<tr><td colspan="5" class="hint">Пока никто не побеждал</td></tr>'}</table>
      <div class="done-row"><button class="done" data-x>Готово</button></div></div>`;
    el.querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => { tab = b.dataset.tab; draw(); }));
    el.querySelectorAll('[data-x]').forEach((b) => (b.onclick = shut));
  };
  const shut = () => { el.remove(); onClose?.(); };
  el.onclick = (ev) => { if (ev.target === el) shut(); };
  draw(); document.body.appendChild(el);
  return { update(r, st) { rows = r; status = st; draw(); } };
}
