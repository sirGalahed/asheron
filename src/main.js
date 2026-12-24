import * as botLib from './bot.js';
import Phaser from 'phaser';
import { guardLoop } from './guard.js';
import { VIEW_H, AREAS, SEG, CAMPAIGNS, setCampaign } from './world.js';
import { H, newHero, save, loadChar, newCharId, bus, stats, skillStats, useCampaign } from './state.js';
import { showMenu, showCampaigns, showRating } from './menu.js';
import { localBoard } from './arena.js';
import { GameScene, G } from './game.js';
import { initUI } from './ui.js';
import { audioInit, setMusic, unlockAudio, audioBlocked, loadSfx } from './audio.js';
import { makeItem } from './items.js';
import { CLASSES } from './classes.js';
import { netStart, player, NET, arenaSend } from './net.js';
import { randomName } from './names.js';

const stage = document.getElementById('stage');
let game = null;

// Размер холста: высота мира всегда 720, ширина — по пропорциям экрана.
function layout() {
  // размеры окна после поворота на мобильных обновляются с задержкой — сверяемся с несколькими источниками
  const vv = window.visualViewport, W = vv?.width || innerWidth, Hh = vv?.height || innerHeight;
  const mq = window.matchMedia?.('(orientation: portrait)');
  const portrait = mq && Math.abs(W - Hh) < 40 ? mq.matches : Hh > W * 1.05;
  // при открытой клавиатуре (чат) высота окна сжимается — ориентацию тогда не трогаем
  const typing = /INPUT|TEXTAREA/.test(document.activeElement?.tagName || '');
  if (!typing) document.body.classList.toggle('portrait', portrait);
  const r = stage.getBoundingClientRect();
  const w = Math.max(320, Math.round((VIEW_H * r.width) / Math.max(1, r.height)));
  if (game) game.scale.setGameSize(Math.min(w, 2400), VIEW_H);
  return w;
}

function start() {
  const w = layout();
  game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: stage,
    backgroundColor: '#1a1020',
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, width: Math.min(w, 2400), height: VIEW_H },
    render: { antialias: true, roundPixels: false },
    input: { activePointers: 2 },
    // не больше 60 кадров даже на экранах 120/144 Гц
    fps: { target: 60, limit: 60 },
    scene: [GameScene],
  });
  guardLoop(game); window.__game = game;
  window.__H = H; window.__bus = bus;
  window.__bot = botLib; window.__AREAS = AREAS; window.__stats = stats; window.__sk = skillStats;
  window.__mk = (l, r, slot) => makeItem(l, r, slot || null, { id: H.s.cls, ...CLASSES[H.s.cls] });
}

let rt = 0;
const onResize = () => { cancelAnimationFrame(rt); rt = requestAnimationFrame(() => { layout(); game?.scale.refresh(); }); };
addEventListener('resize', onResize);
// после поворота перепроверяем несколько раз: браузер может отдать старые размеры
const settle = () => [60, 250, 600, 1200, 2000].forEach((ms) => setTimeout(onResize, ms));
addEventListener('orientationchange', settle);
screen.orientation?.addEventListener?.('change', settle);
window.visualViewport?.addEventListener('resize', onResize);
window.matchMedia?.('(orientation: portrait)').addEventListener?.('change', settle);
addEventListener('pageshow', settle);
document.addEventListener('visibilitychange', () => { if (!document.hidden) settle(); });
new ResizeObserver(onResize).observe(stage);

// ---------- главное меню: герои и создание нового ----------
const title = document.getElementById('title');
// после героя — выбор кампании; вторая кампания подгружает свой арт (art2.js)
let picking = false, begun = false;
const pickCampRef = {};
// большая графика грузится, пока игрок в меню; адрес с отпечатком файла — браузер хранит её до следующего обновления
function loadScript(f, tries = 3) {
  return new Promise((ok, bad) => {
    const sc = document.createElement('script'), v = window.ASH_VER?.[f];
    sc.src = f + (v ? `?v=${v}` : ''); sc.onload = ok;
    sc.onerror = () => { sc.remove(); if (tries > 1) setTimeout(() => loadScript(f, tries - 1).then(ok, bad), 1200); else bad(new Error(f)); };
    document.head.appendChild(sc);
  });
}
let artP = null;
const loadArt = () => (artP ||= loadScript('art.js').catch((e) => { artP = null; throw e; }));
// кампании в работе видны только с ?dev в адресе
const DEV = /[?&]dev\b/.test(location.search);
const pickCamp = (fresh) => showCampaigns(title, H.s, CAMPAIGNS.filter((c) => !c.wip || DEV), Object.assign(pickCampRef, {
  onBack: () => { H.s = null; H.cid = null; title.__redraw(); },
  onRating: () => {
    // сервер подключаем заранее, чтобы взять общий рейтинг; без него — победы на этом устройстве
    const loc = localBoard(), sortL = (m) => Object.values(loc[m] || {}).sort((a, b) => b.best - a.best || b.wins - a.wins);
    const local = { pvp: sortL('pvp'), bots: sortL('bots') };
    const v = showRating(null, { status: 'Загрузка…' });
    let got = false;
    bus.on('ar_top', (d) => { got = true; v.update(d); });
    netStart();
    let n = 0;
    const tick = () => {
      if (got) return;
      if (arenaSend({ t: 'ar_top' })) { setTimeout(() => { if (!got) v.update(local, 'Сервер не ответил — показаны победы на этом устройстве.'); }, 3000); return; }
      if (++n < 12) setTimeout(tick, 250); else v.update(local, 'Сервер недоступен — показаны победы на этом устройстве.');
    };
    tick();
  },
  onArena: () => {
    // арена прямо из меню: входим в последнюю кампанию героя и сразу ищем соперника
    let done = false;
    bus.on('ready', () => { if (done) return; done = true; setTimeout(() => G.scene?.arena?.find(), 1200); });
    pickCampRef.onPick(H.s.camp || 1, true);
  },
  onPick: (n, noStory) => {
    // защита от повторного нажатия, пока грузится арт: иначе запускались две игры сразу
    if (picking) return; picking = true;
    setCampaign(n);
    const first = useCampaign(H.s, n, SEG) || fresh;
    const go = () => { if (first && !noStory) storyOnReady(n); begin(); };
    showLoading();
    // своя графика кампании (art2.js, art3.js) подгружается поверх общей
    const key = `ASH_ART${n}`;
    const extra = n > 1 && !window[key] ? loadScript(`art${n}.js`) : null;
    loadArt().then(() => extra).then(() => { if (extra) Object.assign(window.ASH_ART, window[key] || {}); go(); })
      .catch(() => { const tip = document.querySelector('#loading .ld-tip'); if (tip) tip.textContent = 'Не удалось загрузить графику. Проверьте связь и обновите страницу.'; });
  },
}));
function storyOnReady(n) {
  const c = CAMPAIGNS.find((x) => x.id === n);
  let done = false;
  bus.on('ready', () => { if (done) return; done = true; setTimeout(() => bus.emit('dialog', { name: c.name, lines: c.story, page: true }), 2600); });
}
showMenu(title, {
  onPlay: (id) => { const st = loadChar(id); if (!st) return; H.cid = id; H.s = st; pickCamp(false); },
  onCreate: (cls, name) => { H.cid = newCharId(); H.s = newHero(cls); H.s.name = name; H.s.camp = 1; pickCamp(true); },
});

// графику начинаем качать, как только меню нарисовано
requestAnimationFrame(() => setTimeout(() => loadArt().catch(() => {}), 0));
// Музыка меню: пробуем сразу. Если браузер не даёт звук до первого нажатия — показываем заставку «Нажмите, чтобы войти».
audioInit(); setMusic({ menu: true });
const unlock = () => { unlockAudio(); document.getElementById('gatein')?.remove(); ['pointerup', 'keydown', 'click'].forEach((t) => removeEventListener(t, unlock, true)); };
['pointerup', 'keydown', 'click'].forEach((t) => addEventListener(t, unlock, true));
setTimeout(() => {
  if (begun || !audioBlocked() || document.getElementById('gatein')) return;
  const b = document.createElement('button'); b.id = 'gatein'; b.type = 'button';
  b.innerHTML = '<b>Ашерон</b><span>Нажмите, чтобы войти</span>'; document.body.appendChild(b); b.focus();
}, 250);

let uiReady = false;
// экран загрузки: герои в кольце монстров и прогресс-бар
function showLoading() {
  let el = document.getElementById('loading');
  if (!el) {
    el = document.createElement('div'); el.id = 'loading';
    el.innerHTML = '<div class="ld-img"></div><div class="ld-box"><div class="ld-title">Ашерон</div><div class="ld-bar"><i></i><b></b></div><div class="ld-tip"></div></div>';
    document.body.appendChild(el);
  }
  const tips = ['Зелья пьются сами, когда здоровья мало.', 'Сундук в конце подземелья — с телепортом домой.', 'Круг на земле — знак удара босса. Уходите из круга!', 'Ворота края откроются, когда падёт его хозяин.', 'Перк выбирается последним очком навыка — второй перк закроется.', 'Каждый новый край вдвое опаснее прежнего.'];
  if (el.dataset.on) return; el.dataset.on = '1';
  el.querySelector('.ld-tip').textContent = tips[Math.floor(Math.random() * tips.length)];
  el.classList.remove('done'); el.hidden = false;
  let shown = 0, target = 0.05; const t0 = performance.now();
  const bar = el.querySelector('.ld-bar i'), pct = el.querySelector('.ld-bar b');
  window.__loadProg = (p) => { target = Math.max(target, 0.05 + 0.85 * p); };
  let ready = false, fin = false;
  const finish = () => { if (fin) return; fin = true; bar.style.width = '100%'; pct.textContent = '100%'; el.classList.add('done'); setTimeout(() => { el.hidden = true; }, 700); };
  bus.on('ready', () => { ready = true; target = 1; setTimeout(finish, 2200); });
  const tick = () => {
    if (fin) return;
    shown += (target - shown) * 0.12;
    bar.style.width = `${(shown * 100).toFixed(1)}%`; pct.textContent = `${Math.round(shown * 100)}%`;
    if (ready && shown > 0.985 && performance.now() - t0 > 1400) { finish(); return; }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

function begin() {
  if (begun) return; begun = true;
  unlockAudio(); setMusic({ menu: true }); loadSfx();
  showLoading();
  title.hidden = true;
  if (!uiReady) { initUI(); uiReady = true; }
  layout();
  if (!H.s.name) H.s.name = player.name || randomName(H.s.cls);
  G.paused = false; start(); save(); netStart();
}
// Выход в главное меню: сохраняем и перезапускаем страницу
window.__toMenu = () => { save(); location.reload(); };

// Сохранение при уходе со страницы
addEventListener('pagehide', save);
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });

