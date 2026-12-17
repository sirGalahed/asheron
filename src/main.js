import Phaser from 'phaser';
import { VIEW_H, AREAS } from './world.js';
import { H, newHero, loadSaved, clearSave, save } from './state.js';
import { GameScene, G } from './game.js';
import { initUI, showClassSelect } from './ui.js';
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

// ---------- титульный экран ----------
const title = document.getElementById('title');
const saved = loadSaved();
document.getElementById('t-cont').hidden = !saved;
document.getElementById('t-cont').onclick = () => { H.s = saved; begin(false); };
document.getElementById('t-new').onclick = () => { begin(true); };

let uiReady = false;
function begin(fresh) {
  audioInit();
  title.hidden = true;
  if (!uiReady) { initUI(); uiReady = true; }
  layout();
  const go = () => { G.paused = false; start(); save(); netStart(); };
  if (fresh) showClassSelect((c, name) => { clearSave(); H.s = newHero(c); H.s.name = name; go(); });
  else { if (!H.s.name) H.s.name = player.name || randomName(H.s.cls); go(); }
}

// Сохранение при уходе со страницы
addEventListener('pagehide', save);
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });

addEventListener('pointerdown', () => audioInit(), { once: true });
addEventListener('keydown', () => audioInit(), { once: true });
