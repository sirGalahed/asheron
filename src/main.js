import Phaser from 'phaser';
import { VIEW_H, AREAS } from './world.js';
import { H, newHero, save, loadChar, newCharId } from './state.js';
import { showMenu } from './menu.js';
import { GameScene, G } from './game.js';
import { initUI } from './ui.js';
import { audioInit } from './audio.js';
import { makeItem } from './items.js';
import { CLASSES } from './classes.js';
import { netStart, player } from './net.js';
import { randomName } from './names.js';

const stage = document.getElementById('stage');
let game = null;

// Размер холста: высота мира всегда 720, ширина — по пропорциям экрана.
function layout() {
  const portrait = innerHeight > innerWidth * 1.05;
  document.body.classList.toggle('portrait', portrait);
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
    scene: [GameScene],
  });
  window.__game = game;
  window.__H = H;
  window.__AREAS = AREAS;
  window.__mk = (l, r, slot) => makeItem(l, r, slot || null, { id: H.s.cls, ...CLASSES[H.s.cls] });
}

let rt = 0;
const onResize = () => { cancelAnimationFrame(rt); rt = requestAnimationFrame(() => { layout(); game?.scale.refresh(); }); };
addEventListener('resize', onResize);
addEventListener('orientationchange', () => setTimeout(onResize, 120));
new ResizeObserver(onResize).observe(stage);

// ---------- главное меню: герои и создание нового ----------
const title = document.getElementById('title');
showMenu(title, {
  onPlay: (id) => { const st = loadChar(id); if (!st) return; H.cid = id; H.s = st; begin(); },
  onCreate: (cls, name) => { H.cid = newCharId(); H.s = newHero(cls); H.s.name = name; begin(); },
});

let uiReady = false;
function begin() {
  audioInit();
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

addEventListener('pointerdown', () => audioInit(), { once: true });
addEventListener('keydown', () => audioInit(), { once: true });
