import { BIOMES, VIEW_H } from './world.js';
// Процедурные текстуры: части тела, снаряжение, задники, постройки, эффекты.
// Всё рисуется на canvas 2D, чтобы позже заменить на арт из Qwen без правок логики.

export const PART = {
  head:  { w: 72, h: 80, px: 36, py: 68 },
  skirt: { w: 80, h: 124, px: 40, py: 4 },
  torso: { w: 84, h: 136, px: 42, py: 94 },
  uarm:  { w: 34, h: 62, px: 17, py: 9 },
  farm:  { w: 34, h: 66, px: 17, py: 8 },
  thigh: { w: 38, h: 64, px: 19, py: 8 },
  shin:  { w: 52, h: 70, px: 19, py: 6 },
  weapon:{ w: 80, h: 150, px: 40, py: 112 },
  shield:{ w: 70, h: 84, px: 35, py: 42 },
};

const OUT = '#1b130d';
export const MAT = [
  { a: '#8a5a34', b: '#5a3820', t: '#c89a64' },   // кожа
  { a: '#a9b2bc', b: '#5f6872', t: '#dfe6ec' },   // железо
  { a: '#7ea8de', b: '#34558a', t: '#e8eef4' },   // сталь
  { a: '#4a3a5e', b: '#1e1428', t: '#c070ff' },   // обсидиан
  { a: '#f0c45a', b: '#9a6a1a', t: '#ff7a2a' },   // золото
  { a: '#5a2a1e', b: '#1a0c0a', t: '#ff6a2a' },   // эпохальный: чёрная сталь с огнём
];
// Ткань для мантий, капюшонов и табардов по грейду
const CLOTH = [
  { c: '#6a5034', d: '#3a2a18', t: '#a8875a' }, { c: '#3e6036', d: '#20361c', t: '#a8d080' }, { c: '#2e4a86', d: '#16264a', t: '#c8d8f0' },
  { c: '#53307a', d: '#25123c', t: '#d08cff' }, { c: '#8a1c1c', d: '#40080a', t: '#f4c85a' }, { c: '#1e1418', d: '#070407', t: '#ff6a2a' },
];

export const LOOKS = {
  barbarian:   { skin: '#e2b48e', skinD: '#b98262', cloth: '#7a3b2e', clothD: '#4c2219', pants: '#4a3a2a', hair: '#3a2416', head: 'human' },
  amazon:      { skin: '#7a4a30', skinD: '#5a321e', cloth: '#8a6a2a', clothD: '#5a4018', pants: '#6a4a2a', hair: '#1a1210', head: 'human' },
  sorceress:   { skin: '#ecc8a8', skinD: '#ba9272', cloth: '#8a1a2a', clothD: '#4a0c16', pants: '#6a1422', hair: '#140c10', head: 'human', robe: true },
  paladin:     { skin: '#e0b08a', skinD: '#b07e5e', cloth: '#e8e2d4', clothD: '#a8a08e', pants: '#5a5a60', hair: '#6a4a2a', head: 'human' },
  necromancer: { skin: '#d8d0c8', skinD: '#9a928a', cloth: '#22202a', clothD: '#0e0c12', pants: '#1a181e', hair: '#0e0c10', head: 'human' },
  oracle: { skin: '#e8d8cc', skinD: '#a89888', cloth: '#d8d0e8', clothD: '#8a80a0', pants: '#c8c0d8', hair: '#2a2028', head: 'human' },
  dervish: { skin: '#b88a5e', skinD: '#7a5636', cloth: '#f6f2e8', clothD: '#c8c0b0', pants: '#e8e2d4', hair: '#1a120c', head: 'human' },
  tidecaller: { skin: '#cfe6ea', skinD: '#8aa8b0', cloth: '#2a7a9a', clothD: '#14485e', pants: '#1e6a80', hair: '#0e3a4a', head: 'human' },
  hero:     { skin: '#e2b48e', skinD: '#b98262', cloth: '#7a3b2e', clothD: '#4c2219', pants: '#3b3631', hair: '#3a2416', head: 'human' },
  goblin:   { skin: '#7fae4a', skinD: '#55792e', cloth: '#6b5236', clothD: '#43311f', pants: '#4b3a28', hair: '#2b2418', head: 'goblin', weapon: 'dagger' },
  skeleton: { skin: '#e6dfc8', skinD: '#a79e84', cloth: null, pants: null, hair: null, head: 'skull', weapon: 'rusty' },
  orc:      { skin: '#6f8a45', skinD: '#4a5e2c', cloth: '#5a4030', clothD: '#3a281c', pants: '#3a2c22', hair: '#1d1712', head: 'orc', weapon: 'cleaver' },
  cultist:  { skin: '#c9a58a', skinD: '#8f705a', cloth: '#4b2f5e', clothD: '#2c1a39', pants: '#2c1a39', hair: null, head: 'hood', robe: true, weapon: 'staff' },
  boss:     { skin: '#7e8f3c', skinD: '#55611f', cloth: '#6e2a20', clothD: '#3f1610', pants: '#2c221c', hair: '#140f0b', head: 'boss', weapon: 'greataxe' },
  elder:    { skin: '#dcae8c', skinD: '#a77c5e', cloth: '#6e7a4e', clothD: '#454d30', pants: '#454d30', hair: '#e8e4dc', head: 'elder', robe: true, weapon: 'cane' },
  merchant: { skin: '#d9a47e', skinD: '#a2704f', cloth: '#2f5d7a', clothD: '#1d3c52', pants: '#3a2f26', hair: '#5a3a1e', head: 'merchant' },
  smith:    { skin: '#c98d68', skinD: '#935f42', cloth: '#5a4636', clothD: '#382a1f', pants: '#2e2a26', hair: '#2a1a10', head: 'smith', apron: true, weapon: 'hammer' },
};
// Жители каждой деревни одеты по-своему: болотные — в мох и тину, горцы — в синюю шерсть, пепельные — в копоть, у Предела — в лиловое
const NPC_DRESS = [
  null,
  { skin: '#cdbc98', skinD: '#9a8a6a', cloth: ['#4a5a3a', '#2a3622'], hair: '#2a2418', pants: '#2a2a1e' },
  { skin: '#ecc8a6', skinD: '#b8927a', cloth: ['#4e6488', '#2c3a56'], hair: '#d8d0c0', pants: '#3a3a44' },
  { skin: '#b4825e', skinD: '#82583e', cloth: ['#5a2a1e', '#2e140e'], hair: '#1a1010', pants: '#241814' },
  { skin: '#dcd0d4', skinD: '#a498a0', cloth: ['#40305a', '#22182e'], hair: '#c8c0dc', pants: '#1e1826' },
];
const INN_CLOTH = [['#8a3a2a', '#4e1e16'], ['#6a6a3a', '#3e3e20'], ['#7a2e3e', '#441a24'], ['#6a3a1a', '#3a1e0c'], ['#5a2a4a', '#30162a']];
['elder', 'merchant', 'smith', 'inn'].forEach((kind) => {
  for (let vi = 0; vi < 5; vi++) {
    const base = LOOKS[kind === 'inn' ? 'merchant' : kind], D = NPC_DRESS[vi];
    const L = { ...base };
    if (D) Object.assign(L, { skin: D.skin, skinD: D.skinD, cloth: D.cloth[0], clothD: D.cloth[1], hair: kind === 'smith' ? base.hair : D.hair, pants: D.pants });
    if (kind === 'inn') { L.cloth = INN_CLOTH[vi][0]; L.clothD = INN_CLOTH[vi][1]; L.hair = ['#7a3a1e', '#3a2a1a', '#e8d8a0', '#2a1a14', '#e0d8f0'][vi]; L.apron = true; }
    if (kind === 'smith' && D) { L.cloth = shadeHex(D.cloth[0], 1.1); }
    LOOKS[`${kind}_b${vi}`] = L;
  }
});
function shadeHex(hex, k) { const n = parseInt(hex.slice(1), 16); const f = (v) => Math.max(0, Math.min(255, Math.round(v * k))); return '#' + [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => f(v).toString(16).padStart(2, '0')).join(''); }

import { obstacleTextures } from './obstacles.js';
export function mk(scene, key, w, h, draw) {
  if (scene.textures.exists(key) || scene.deferArt?.has(key)) return;
  const t = scene.textures.createCanvas(key, w, h);
  const c = t.getContext();
  c.lineJoin = 'round'; c.lineCap = 'round';
  draw(c, w, h);
  t.refresh();
}

function rr(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
function fs(c, fill, stroke = OUT, lw = 3) { c.fillStyle = fill; c.fill(); c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); }
function grad(c, x0, y0, x1, y1, a, b) { const g = c.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g; }
function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  r = Math.max(0, Math.min(255, Math.round(r * k))); g = Math.max(0, Math.min(255, Math.round(g * k))); b = Math.max(0, Math.min(255, Math.round(b * k)));
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
}

// ---------- Части тела ----------
function drawHead(c, L) {
  const cx = 36, cy = 40;
  if (L.head === 'skull') {
    c.beginPath(); c.ellipse(cx, cy - 2, 19, 21, 0, 0, Math.PI * 2); fs(c, grad(c, 20, 20, 50, 60, '#f3eedc', '#b9b095'));
    rr(c, cx - 10, cy + 14, 22, 12, 4); fs(c, '#d8d0b6');
    c.fillStyle = '#120c08';
    c.beginPath(); c.ellipse(cx + 3, cy, 5, 6, 0, 0, 7); c.fill();
    c.beginPath(); c.ellipse(cx + 14, cy, 4, 5, 0, 0, 7); c.fill();
    c.fillStyle = '#ff5a2a'; c.beginPath(); c.arc(cx + 4, cy + 1, 1.8, 0, 7); c.arc(cx + 14, cy + 1, 1.5, 0, 7); c.fill();
    c.strokeStyle = '#3b3326'; c.lineWidth = 1.5; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(cx - 6 + i * 5, cy + 15); c.lineTo(cx - 6 + i * 5, cy + 25); c.stroke(); }
    return;
  }
  const big = L.head === 'goblin' ? 1.08 : 1;
  // уши гоблина
  if (L.head === 'goblin') {
    c.beginPath(); c.moveTo(cx - 12, cy - 4); c.lineTo(cx - 34, cy - 16); c.lineTo(cx - 14, cy + 6); fs(c, L.skin);
  }
  c.beginPath(); c.ellipse(cx, cy, 19 * big, 21 * big, 0, 0, Math.PI * 2); fs(c, grad(c, cx - 15, cy - 20, cx + 15, cy + 20, shade(L.skin, 1.12), L.skinD));
  // нос
  c.beginPath();
  if (L.head === 'goblin') { c.moveTo(cx + 14, cy - 2); c.lineTo(cx + 30, cy + 6); c.lineTo(cx + 14, cy + 9); }
  else { c.moveTo(cx + 16, cy - 2); c.lineTo(cx + 23, cy + 7); c.lineTo(cx + 16, cy + 9); }
  fs(c, L.skin, OUT, 2.5);
  // глаз
  c.fillStyle = L.head === 'goblin' ? '#ffe35a' : L.head === 'boss' || L.head === 'orc' ? '#ffb02a' : '#1b130d';
  c.beginPath(); c.ellipse(cx + 9, cy - 4, 3, 3.6, 0, 0, 7); c.fill();
  c.strokeStyle = OUT; c.lineWidth = 3; c.beginPath(); c.moveTo(cx + 3, cy - 11); c.lineTo(cx + 15, cy - 9); c.stroke();
  // рот
  c.lineWidth = 2; c.beginPath(); c.moveTo(cx + 8, cy + 14); c.lineTo(cx + 17, cy + 13); c.stroke();
  if (L.head === 'orc' || L.head === 'boss') {
    c.beginPath(); c.moveTo(cx + 9, cy + 15); c.lineTo(cx + 11, cy + 4); c.lineTo(cx + 14, cy + 15); fs(c, '#f2ead2', OUT, 2);
  }
  if (L.head === 'boss') {
    c.strokeStyle = '#c0281c'; c.lineWidth = 3.5; c.beginPath(); c.moveTo(cx - 4, cy - 14); c.lineTo(cx + 6, cy + 10); c.moveTo(cx + 4, cy - 14); c.lineTo(cx + 14, cy + 8); c.stroke();
  }
  // волосы / уборы
  c.beginPath();
  switch (L.head) {
    case 'human':
      c.moveTo(cx - 20, cy + 4); c.quadraticCurveTo(cx - 24, cy - 26, cx + 2, cy - 24); c.quadraticCurveTo(cx + 20, cy - 24, cx + 19, cy - 10);
      c.lineTo(cx + 4, cy - 14); c.lineTo(cx - 6, cy - 6); c.lineTo(cx - 10, cy + 8); c.closePath(); fs(c, L.hair); break;
    case 'elder':
      c.moveTo(cx - 20, cy + 6); c.quadraticCurveTo(cx - 22, cy - 26, cx + 4, cy - 22); c.quadraticCurveTo(cx + 18, cy - 20, cx + 18, cy - 12);
      c.lineTo(cx - 6, cy - 8); c.lineTo(cx - 10, cy + 12); c.closePath(); fs(c, L.hair);
      c.beginPath(); c.moveTo(cx - 22, cy + 6); c.quadraticCurveTo(cx - 10, cy + 34, cx + 8, cy + 30); c.lineTo(cx + 4, cy + 14); c.closePath(); fs(c, '#6e7a4e'); break;
    case 'merchant':
      c.ellipse(cx, cy - 16, 30, 7, 0, 0, 7); fs(c, '#3a2a1a'); c.beginPath(); rr(c, cx - 16, cy - 38, 32, 24, 6); fs(c, '#4a3522');
      c.fillStyle = '#c9a040'; c.fillRect(cx - 16, cy - 20, 32, 4);
      c.beginPath(); c.moveTo(cx + 6, cy + 18); c.quadraticCurveTo(cx + 12, cy + 30, cx + 20, cy + 16); fs(c, L.hair, OUT, 2); break;
    case 'smith':
      c.moveTo(cx - 6, cy + 10); c.quadraticCurveTo(cx + 2, cy + 40, cx + 22, cy + 22); c.lineTo(cx + 18, cy + 10); c.closePath(); fs(c, L.hair); break;
    case 'orc': case 'boss':
      c.moveTo(cx - 18, cy - 6); c.quadraticCurveTo(cx - 8, cy - 34, cx + 8, cy - 22); c.lineTo(cx - 4, cy - 14); c.closePath(); fs(c, L.hair); break;
    case 'goblin':
      c.moveTo(cx - 16, cy - 10); c.quadraticCurveTo(cx, cy - 30, cx + 14, cy - 16); c.lineTo(cx - 2, cy - 14); c.closePath(); fs(c, L.hair); break;
    case 'hood':
      c.moveTo(cx - 24, cy + 22); c.quadraticCurveTo(cx - 30, cy - 34, cx + 6, cy - 30); c.quadraticCurveTo(cx + 26, cy - 24, cx + 22, cy + 4);
      c.lineTo(cx + 14, cy - 10); c.quadraticCurveTo(cx - 6, cy - 14, cx - 8, cy + 22); c.closePath(); fs(c, L.cloth);
      c.fillStyle = '#9a6cff'; c.beginPath(); c.arc(cx + 9, cy - 4, 2.5, 0, 7); c.fill(); break;
  }
}

function drawTorso(c, L) {
  const p = PART.torso;
  if (L.head === 'skull') {
    // позвоночник и рёбра
    c.strokeStyle = OUT; c.lineWidth = 9; c.beginPath(); c.moveTo(p.px, 20); c.lineTo(p.px, p.py); c.stroke();
    c.strokeStyle = '#e6dfc8'; c.lineWidth = 5; c.stroke();
    for (let i = 0; i < 5; i++) {
      const y = 28 + i * 11, w = 22 - i * 2;
      c.beginPath(); c.ellipse(p.px + 2, y, w, 5, 0, Math.PI, 0); c.strokeStyle = OUT; c.lineWidth = 7; c.stroke(); c.strokeStyle = '#e6dfc8'; c.lineWidth = 3.5; c.stroke();
    }
    c.beginPath(); c.ellipse(p.px, p.py - 4, 18, 8, 0, 0, 7); fs(c, '#d8d0b6');
    return;
  }
  const top = 16, bot = p.py + 4;
  if (L.robe) {
    c.beginPath(); c.moveTo(p.px - 22, top + 4); c.lineTo(p.px + 22, top + 4); c.lineTo(p.px + 32, p.h - 4); c.lineTo(p.px - 32, p.h - 4); c.closePath();
    fs(c, grad(c, 0, 0, p.w, 0, L.clothD, L.cloth));
  }
  c.beginPath();
  c.moveTo(p.px - 24, top + 6); c.quadraticCurveTo(p.px, top - 4, p.px + 24, top + 6);
  c.lineTo(p.px + 18, bot); c.lineTo(p.px - 18, bot); c.closePath();
  fs(c, grad(c, p.px - 24, 0, p.px + 24, 0, L.clothD, L.cloth));
  if (L.head === 'orc' || L.head === 'boss') {
    // голая грудь с перевязью
    c.beginPath(); c.moveTo(p.px - 20, top + 8); c.quadraticCurveTo(p.px, top + 2, p.px + 20, top + 8); c.lineTo(p.px + 16, top + 50); c.lineTo(p.px - 16, top + 50); c.closePath();
    fs(c, grad(c, p.px - 20, 0, p.px + 20, 0, L.skinD, L.skin));
    c.strokeStyle = '#3a281c'; c.lineWidth = 7; c.beginPath(); c.moveTo(p.px - 18, top + 10); c.lineTo(p.px + 16, top + 48); c.stroke();
  }
  if (L.apron) { rr(c, p.px - 14, top + 22, 28, bot - top - 10, 5); fs(c, '#6a5038'); }
  // пояс
  rr(c, p.px - 20, bot - 12, 40, 9, 3); fs(c, '#3a2614');
  c.fillStyle = '#c9a040'; c.fillRect(p.px - 4, bot - 11, 8, 7);
}

function drawLimb(c, part, fill, fillD, len, wTop, wBot, extra) {
  const p = PART[part];
  c.beginPath();
  c.moveTo(p.px - wTop / 2, p.py); c.lineTo(p.px + wTop / 2, p.py);
  c.lineTo(p.px + wBot / 2, p.py + len); c.lineTo(p.px - wBot / 2, p.py + len); c.closePath();
  fs(c, grad(c, p.px - wTop / 2, 0, p.px + wTop / 2, 0, fillD, fill));
  c.beginPath(); c.arc(p.px, p.py, wTop / 2, 0, 7); c.fillStyle = fill; c.fill();
  if (extra) extra(c, p);
}

function bodyTextures(scene, id) {
  const L = LOOKS[id];
  const sk = L.head === 'skull';
  const sleeve = sk ? L.skin : L.cloth, sleeveD = sk ? L.skinD : L.clothD;
  const leg = sk ? L.skin : L.pants, legD = sk ? L.skinD : shade(L.pants, 0.7);
  const thin = sk ? 0.55 : 1;
  mk(scene, `${id}_head`, PART.head.w, PART.head.h, (c) => drawHead(c, L));
  mk(scene, `${id}_torso`, PART.torso.w, PART.torso.h, (c) => drawTorso(c, L));
  mk(scene, `${id}_uarm`, PART.uarm.w, PART.uarm.h, (c) => drawLimb(c, 'uarm', sleeve, sleeveD, 40, 20 * thin, 16 * thin));
  mk(scene, `${id}_farm`, PART.farm.w, PART.farm.h, (c) => drawLimb(c, 'farm', L.skin, L.skinD, 38, 16 * thin, 13 * thin, (c, p) => {
    c.beginPath(); c.arc(p.px, p.py + 44, 8.5, 0, 7); fs(c, L.skin);
  }));
  mk(scene, `${id}_thigh`, PART.thigh.w, PART.thigh.h, (c) => drawLimb(c, 'thigh', leg, legD, 48, 24 * thin, 19 * thin));
  mk(scene, `${id}_shin`, PART.shin.w, PART.shin.h, (c) => drawLimb(c, 'shin', leg, legD, 46, 19 * thin, 15 * thin, (c, p) => {
    rr(c, p.px - 10, p.py + 42, 32, 13, 5); fs(c, sk ? L.skin : '#2e2116');
  }));
}

// ---------- Снаряжение (накладки на части тела) ----------
function gearTextures(scene) {
  MAT.forEach((m, r) => {
    mk(scene, `g_helm_${r}`, PART.head.w, PART.head.h, (c) => {
      const cx = 36, cy = 40;
      c.beginPath(); c.moveTo(cx - 22, cy + 6); c.quadraticCurveTo(cx - 26, cy - 30, cx + 2, cy - 28); c.quadraticCurveTo(cx + 24, cy - 26, cx + 22, cy - 2);
      c.lineTo(cx + 18, cy - 4); c.lineTo(cx + 18, cy - 10); c.lineTo(cx - 12, cy - 10); c.lineTo(cx - 14, cy + 10); c.closePath();
      fs(c, grad(c, cx - 20, cy - 30, cx + 20, cy, m.t, m.b));
      if (r > 0) { c.beginPath(); c.moveTo(cx + 12, cy - 10); c.lineTo(cx + 16, cy + 14); c.lineTo(cx + 20, cy - 10); fs(c, m.a, OUT, 2); }
      if (r === 2) { c.beginPath(); c.moveTo(cx - 4, cy - 28); c.quadraticCurveTo(cx - 30, cy - 48, cx - 34, cy - 16); fs(c, '#c0281c', OUT, 2); }
      c.fillStyle = m.t; c.fillRect(cx - 12, cy - 13, 30, 3);
    });
    mk(scene, `g_chest_${r}`, PART.torso.w, PART.torso.h, (c) => {
      const p = PART.torso, top = 14, bot = p.py + 2;
      c.beginPath(); c.moveTo(p.px - 27, top + 6); c.quadraticCurveTo(p.px, top - 6, p.px + 27, top + 6);
      c.lineTo(p.px + 21, bot); c.lineTo(p.px - 21, bot); c.closePath();
      fs(c, grad(c, p.px - 27, 0, p.px + 27, 0, m.b, m.a));
      if (r === 1) { c.strokeStyle = shade(m.b, 0.8); c.lineWidth = 1.5; for (let y = top + 10; y < bot; y += 6) { c.beginPath(); c.moveTo(p.px - 22, y); c.lineTo(p.px + 22, y); c.stroke(); } }
      if (r === 2) { c.beginPath(); c.moveTo(p.px - 16, top + 10); c.lineTo(p.px + 16, top + 10); c.lineTo(p.px, top + 46); c.closePath(); fs(c, m.t, OUT, 2); }
      c.beginPath(); c.ellipse(p.px - 20, top + 8, 13, 10, -0.3, 0, 7); fs(c, m.a);
      rr(c, p.px - 22, bot - 13, 44, 10, 3); fs(c, r === 0 ? '#3a2614' : m.b);
    });
    mk(scene, `g_gloves_${r}`, PART.farm.w, PART.farm.h, (c) => {
      const p = PART.farm;
      rr(c, p.px - 10, p.py + 22, 20, 18, 4); fs(c, m.a);
      c.beginPath(); c.arc(p.px, p.py + 44, 9.5, 0, 7); fs(c, m.b);
    });
    mk(scene, `g_boots_${r}`, PART.shin.w, PART.shin.h, (c) => {
      const p = PART.shin;
      rr(c, p.px - 12, p.py + 20, 24, 30, 4); fs(c, grad(c, p.px - 12, 0, p.px + 12, 0, m.b, m.a));
      rr(c, p.px - 12, p.py + 40, 36, 16, 6); fs(c, m.b);
      if (r > 0) { c.fillStyle = m.t; c.fillRect(p.px - 12, p.py + 20, 24, 4); }
    });
    mk(scene, `g_shield_${r}`, PART.shield.w, PART.shield.h, (c) => {
      const x = 35, y = 42;
      c.beginPath(); c.moveTo(x - 30, y - 34); c.lineTo(x + 30, y - 34); c.lineTo(x + 28, y + 6); c.quadraticCurveTo(x + 20, y + 32, x, y + 40); c.quadraticCurveTo(x - 20, y + 32, x - 28, y + 6); c.closePath();
      fs(c, grad(c, x - 30, y - 30, x + 30, y + 30, r === 0 ? '#9a6a3a' : m.a, r === 0 ? '#5a3a1e' : m.b));
      c.lineWidth = 5; c.strokeStyle = r === 0 ? '#6f7278' : m.t; c.stroke();
      c.beginPath(); c.arc(x, y - 4, 9, 0, 7); fs(c, r === 2 ? '#f0c45a' : '#8d939b', OUT, 2);
    });
    ['sword', 'axe', 'mace', 'bow', 'spear', 'staff', 'wand', 'dagger'].forEach((k) => mk(scene, `g_${k}_${r}`, PART.weapon.w, PART.weapon.h, (c) => drawWeapon(c, k, m, r)));
  });
  // оружие монстров и NPC
  const mm = { a: '#8a7a68', b: '#4a3e32', t: '#b8a890' };
  ['dagger', 'rusty', 'cleaver', 'staff', 'greataxe', 'cane', 'hammer'].forEach((k) => mk(scene, `g_${k}`, PART.weapon.w, PART.weapon.h, (c) => drawWeapon(c, k, mm, 0)));
}

function drawWeapon(c, k, m, r) {
  const x = PART.weapon.px, gy = PART.weapon.py; // хват
  const handle = (len, col = '#4a2e18') => { rr(c, x - 4, gy - 6, 8, len, 3); fs(c, col, OUT, 2.5); };
  const blade = (len, w, col) => {
    c.beginPath(); c.moveTo(x - w / 2, gy - 14); c.lineTo(x - w / 2, gy - 14 - len); c.lineTo(x, gy - 24 - len); c.lineTo(x + w / 2, gy - 14 - len); c.lineTo(x + w / 2, gy - 14); c.closePath();
    fs(c, grad(c, x - w / 2, 0, x + w / 2, 0, '#ffffff', col), OUT, 2.5);
  };
  switch (k) {
    case 'sword':
      handle(26); blade(64 + r * 6, 12 + r, m.a);
      rr(c, x - 16, gy - 18, 32, 7, 3); fs(c, r === 2 ? '#f0c45a' : m.b, OUT, 2.5); break;
    case 'axe':
      handle(32); c.beginPath(); rr(c, x - 4, gy - 84, 8, 76, 3); fs(c, '#5a361c', OUT, 2.5);
      c.beginPath(); c.moveTo(x + 2, gy - 82); c.quadraticCurveTo(x + 34 + r * 3, gy - 92, x + 30 + r * 3, gy - 50); c.quadraticCurveTo(x + 18, gy - 60, x + 2, gy - 58); c.closePath();
      fs(c, grad(c, x, 0, x + 34, 0, m.b, '#ffffff')); break;
    case 'mace':
      handle(30); rr(c, x - 4, gy - 70, 8, 64, 3); fs(c, '#5a361c', OUT, 2.5);
      c.beginPath(); c.arc(x, gy - 80, 15 + r * 1.5, 0, 7); fs(c, grad(c, x - 15, gy - 95, x + 15, gy - 65, m.t, m.b));
      c.fillStyle = OUT; for (let i = 0; i < 6; i++) { const a = i * 1.047; c.beginPath(); c.arc(x + Math.cos(a) * 15, gy - 80 + Math.sin(a) * 15, 3.5, 0, 7); c.fill(); } break;
    case 'bow':
      c.beginPath(); c.moveTo(x + 4, gy - 100); c.quadraticCurveTo(x + 34, gy - 50, x + 4, gy + 4); c.lineWidth = 7; c.strokeStyle = OUT; c.stroke(); c.lineWidth = 4; c.strokeStyle = r ? m.a : '#8a5a2a'; c.stroke();
      c.beginPath(); c.moveTo(x + 4, gy - 100); c.lineTo(x + 4, gy + 4); c.lineWidth = 1.5; c.strokeStyle = '#e8e2d4'; c.stroke(); break;
    case 'spear':
      rr(c, x - 3, gy - 96, 6, 126, 3); fs(c, '#6a4a2a', OUT, 2); blade(14, 10, m.a); c.save(); c.translate(0, -84); blade(14, 10, m.a); c.restore(); break;
    case 'staff2':
      break;
    case 'wand':
      rr(c, x - 3, gy - 40, 6, 52, 3); fs(c, r ? m.b : '#5a3a1e', OUT, 2); c.beginPath(); c.arc(x, gy - 46, 8, 0, 7); fs(c, r ? m.t : '#a0d0ff', OUT, 2); break;
    case 'dagger':
      handle(18); blade(32, 9, '#9a9488'); rr(c, x - 10, gy - 17, 20, 5, 2); fs(c, '#6a5a3a', OUT, 2); break;
    case 'rusty':
      handle(24); blade(58, 12, '#8a5a3a'); rr(c, x - 14, gy - 18, 28, 6, 2); fs(c, '#5a4a3a', OUT, 2); break;
    case 'cleaver':
      handle(26); c.beginPath(); c.moveTo(x - 6, gy - 14); c.lineTo(x - 8, gy - 80); c.lineTo(x + 18, gy - 86); c.lineTo(x + 14, gy - 14); c.closePath(); fs(c, grad(c, x - 8, 0, x + 18, 0, '#d0cabd', '#6e665a')); break;
    case 'staff':
      rr(c, x - 4, gy - 96, 8, 128, 3); fs(c, r > 1 ? m.b : '#3a2614', OUT, 2.5);
      c.beginPath(); c.arc(x, gy - 100, 11, 0, 7); fs(c, r > 1 ? m.t : '#a070ff', '#2a1640', 2.5); break;
    case 'greataxe':
      rr(c, x - 5, gy - 100, 10, 132, 3); fs(c, '#4a2a14', OUT, 2.5);
      c.beginPath(); c.moveTo(x, gy - 98); c.quadraticCurveTo(x + 22, gy - 112, x + 21, gy - 50); c.quadraticCurveTo(x + 10, gy - 62, x, gy - 58); c.closePath(); fs(c, grad(c, x, 0, x + 22, 0, '#6e665a', '#e0dacb'));
      c.beginPath(); c.moveTo(x, gy - 98); c.quadraticCurveTo(x - 22, gy - 112, x - 21, gy - 50); c.quadraticCurveTo(x - 10, gy - 62, x, gy - 58); c.closePath(); fs(c, grad(c, x - 22, 0, x, 0, '#e0dacb', '#6e665a')); break;
    case 'cane':
      rr(c, x - 3, gy - 70, 6, 102, 3); fs(c, '#6a4a2a', OUT, 2); break;
    case 'hammer':
      handle(28); rr(c, x - 3, gy - 60, 6, 54, 2); fs(c, '#5a361c', OUT, 2);
      rr(c, x - 14, gy - 76, 28, 18, 3); fs(c, '#6f7278', OUT, 2.5); break;
  }
}

// ---------- Задники (бесшовные по горизонтали) ----------
const TW = 1024;
function wrapDraw(fn) { [-TW, 0, TW].forEach((o) => fn(o)); }
function ridge(c, h, base, amp, seeds, fill) {
  c.beginPath(); c.moveTo(0, h);
  for (let x = 0; x <= TW; x += 4) {
    let y = base;
    seeds.forEach(([k, a, ph]) => (y -= Math.sin((x / TW) * Math.PI * 2 * k + ph) * a * amp));
    c.lineTo(x, y);
  }
  c.lineTo(TW, h); c.closePath(); c.fillStyle = fill; c.fill();
}

function backdropTextures(scene) {
  mk(scene, 'sun', 260, 260, (c) => {
    const g = c.createRadialGradient(130, 130, 10, 130, 130, 130);
    g.addColorStop(0, 'rgba(255,240,200,1)'); g.addColorStop(0.25, 'rgba(255,200,120,0.85)'); g.addColorStop(1, 'rgba(255,140,80,0)');
    c.fillStyle = g; c.fillRect(0, 0, 260, 260);
  });
  BIOMES.forEach((B, i) => {
    mk(scene, `sky_${i}`, 8, 512, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h);
      B.sky.forEach((col, k) => g.addColorStop([0, 0.45, 0.75, 1][k], col));
      c.fillStyle = g; c.fillRect(0, 0, w, h);
    });
    mk(scene, `far_${i}`, TW, 360, (c, w, h) => {
      const amp = B.id === 'mountains' ? 2.2 : B.id === 'swamp' ? 0.5 : 1;
      ridge(c, h, 250, amp, [[2, 40, 0.3 + i], [5, 22, 1.2], [9, 10, 2.1]], B.far);
      ridge(c, h, 290, amp, [[3, 30, 1.7 + i], [7, 16, 0.4], [13, 6, 1]], shade(B.far, 0.85));
      if (B.id === 'mountains') { c.fillStyle = 'rgba(255,255,255,0.35)'; ridge(c, h, 250, amp, [[2, 40, 0.3 + i], [5, 22, 1.2], [9, 10, 2.1]], 'rgba(0,0,0,0)'); }
      if (B.id === 'ash') { c.fillStyle = '#ff6a20'; for (let k = 0; k < 6; k++) { c.globalAlpha = 0.4; c.fillRect(k * 170 + 40, 300, 60, 3); } c.globalAlpha = 1; }
    });
    mk(scene, `mid_${i}`, TW, 360, (c, w, h) => {
      ridge(c, h, 270, B.id === 'mountains' ? 1.8 : 1, [[2, 26, 2.2 + i], [6, 12, 0.7], [11, 5, 1.4]], B.mid);
      const rnd = mulberry(11 + i);
      wrapDraw((o) => {
        [[140, 120], [520, 90], [800, 140]].forEach(([x, th]) => {
          const X = x + o; c.fillStyle = shade(B.mid, 0.8);
          if (B.id === 'edge') { c.beginPath(); c.moveTo(X, 300); c.lineTo(X + 16, 300 - th * 1.4); c.lineTo(X + 32, 300); c.fill(); c.fillStyle = 'rgba(160,120,255,0.5)'; c.fillRect(X + 14, 300 - th, 4, 30); return; }
          if (B.id === 'swamp') { c.fillRect(X, 290 - th * 0.5, 50, th * 0.5); c.fillRect(X + 10, 270 - th * 0.5, 6, 30); return; }
          c.fillRect(X, 250 - th, 34, th + 40); c.fillRect(X - 6, 244 - th, 46, 12);
          for (let k = 0; k < 4; k++) c.fillRect(X - 6 + k * 13, 234 - th, 7, 10);
          c.fillStyle = 'rgba(255,170,90,0.5)'; c.fillRect(X + 13, 268 - th, 7, 12);
        });
      });
      void rnd;
    });
    mk(scene, `near_${i}`, TW, 520, (c, w, h) => {
      const trees = [[60, 1.0], [210, 0.8], [400, 1.15], [610, 0.9], [760, 1.05], [930, 0.85]];
      wrapDraw((o) => trees.forEach(([x, sc]) => tree(c, x + o, h, sc, B)));
    });
    mk(scene, `ground_${i}`, 512, 256, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, B.ground[0]); g.addColorStop(0.15, shade(B.ground[0], 1.15)); g.addColorStop(1, shade(B.ground[0], 0.5));
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      // широкая дорога (псевдо-3D)
      c.fillStyle = B.ground[1]; c.fillRect(0, 36, w, 196);
      c.fillStyle = 'rgba(0,0,0,0.18)'; c.fillRect(0, 36, w, 8); c.fillRect(0, 224, w, 8);
      const rnd = mulberry(7 + i);
      for (let k = 0; k < 320; k++) { c.fillStyle = `rgba(${rnd() < 0.5 ? '30,20,12' : '220,200,170'},${0.1 + rnd() * 0.22})`; c.beginPath(); c.ellipse(rnd() * w, 44 + rnd() * 180, 2 + rnd() * 6, 1 + rnd() * 2, 0, 0, 7); c.fill(); }
      for (let k = 0; k < 8; k++) { c.strokeStyle = 'rgba(0,0,0,0.08)'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, 60 + k * 22); c.lineTo(w, 60 + k * 22 + (rnd() - 0.5) * 6); c.stroke(); }
    });
    // земля под деревьями параллакса: склон за деревьями и кромка с травой у их корней
    const gcol = B.id === 'mountains' ? '#8a96a4' : B.id === 'ash' ? '#3a2620' : B.id === 'edge' ? '#2a2236' : B.id === 'swamp' ? '#34402a' : '#5a3a24';
    mk(scene, `nearg_${i}`, TW, 200, (c, w, h) => {
      const rnd = mulberry(21 + i);
      const top = (x) => 40 + Math.sin(x / TW * Math.PI * 2 * 3 + i) * 16 + Math.sin(x / TW * Math.PI * 2 * 7) * 8;
      const g = c.createLinearGradient(0, 20, 0, h);
      g.addColorStop(0, shade(gcol, 1.15)); g.addColorStop(0.35, gcol); g.addColorStop(1, shade(gcol, 0.55));
      c.fillStyle = g; c.beginPath(); c.moveTo(0, h);
      for (let x = 0; x <= w; x += 8) c.lineTo(x, top(x));
      c.lineTo(w, h); c.closePath(); c.fill();
      for (let k = 0; k < 260; k++) {
        const x = rnd() * w, y = top(x) + 10 + rnd() * (h - top(x) - 10);
        c.fillStyle = `rgba(${rnd() < 0.5 ? '0,0,0' : '255,240,210'},${0.05 + rnd() * 0.1})`;
        c.beginPath(); c.ellipse(x, y, 3 + rnd() * 10, 1.5 + rnd() * 3, 0, 0, 7); c.fill();
      }
      if (B.id === 'mountains') { c.fillStyle = 'rgba(240,246,255,0.75)'; c.beginPath(); c.moveTo(0, top(0)); for (let x = 0; x <= w; x += 8) c.lineTo(x, top(x)); for (let x = w; x >= 0; x -= 8) c.lineTo(x, top(x) + 10 + Math.sin(x / 23) * 5); c.fill(); }
    });
    mk(scene, `lip_${i}`, TW, 90, (c, w, h) => {
      const rnd = mulberry(31 + i);
      const g = c.createLinearGradient(0, 30, 0, h);
      g.addColorStop(0, shade(gcol, 0.85)); g.addColorStop(1, shade(gcol, 0.45));
      c.fillStyle = g; c.beginPath(); c.moveTo(0, h);
      for (let x = 0; x <= w; x += 6) c.lineTo(x, 44 + Math.sin(x / 37 + i) * 6 + Math.sin(x / 11) * 3);
      c.lineTo(w, h); c.closePath(); c.fill();
      const tuft = B.id === 'mountains' ? '#c8d4e0' : B.id === 'ash' ? '#5a3020' : B.id === 'edge' ? '#4a3a66' : shade(B.near[0], 0.8);
      wrapDraw((o) => {
        for (let k = 0; k < 140; k++) {
          const x = (k / 140) * TW + o + rnd() * 6, hh = 8 + rnd() * 22;
          c.fillStyle = rnd() < 0.5 ? tuft : shade(tuft, 0.7);
          c.beginPath(); c.moveTo(x - 4, 52); c.quadraticCurveTo(x + rnd() * 8 - 4, 52 - hh * 0.6, x + rnd() * 12 - 6, 52 - hh); c.quadraticCurveTo(x + 1, 52 - hh * 0.5, x + 4, 52); c.fill();
        }
        for (let k = 0; k < 18; k++) { const x = rnd() * TW + o; c.fillStyle = shade(gcol, 0.6 + rnd() * 0.5); c.beginPath(); c.ellipse(x, 52 + rnd() * 8, 6 + rnd() * 10, 4 + rnd() * 5, 0, 0, 7); c.fill(); }
      });
    });
    mk(scene, `front_${i}`, TW, 90, (c, w, h) => {
      const rnd = mulberry(3 + i);
      wrapDraw((o) => {
        for (let k = 0; k < 80; k++) {
          const x = (k / 80) * TW + o, hh = 30 + rnd() * 55;
          c.fillStyle = rnd() < 0.5 ? shade(B.near[3], 0.5) : shade(B.near[0], 0.6);
          c.beginPath(); c.moveTo(x - 6, h); c.quadraticCurveTo(x + rnd() * 10 - 5, h - hh * 0.6, x + rnd() * 16 - 8, h - hh); c.quadraticCurveTo(x + 2, h - hh * 0.5, x + 6, h); c.fill();
        }
      });
    });
  });
}

function tree(c, x, h, s, B) {
  const base = h, tw = 16 * s;
  c.fillStyle = B.trunk;
  c.beginPath(); c.moveTo(x - tw, base); c.quadraticCurveTo(x - tw * 0.4, base - 160 * s, x - 4, base - 260 * s); c.lineTo(x + 4, base - 260 * s); c.quadraticCurveTo(x + tw * 0.4, base - 160 * s, x + tw, base); c.fill();
  const blobs = [[0, -300, 70], [-55, -250, 52], [55, -255, 56], [-25, -350, 48], [30, -340, 46], [-80, -200, 36], [80, -205, 38]];
  const cols = B.near;
  blobs.forEach(([dx, dy, r], i) => {
    c.beginPath(); c.arc(x + dx * s, base + dy * s, r * s, 0, 7);
    c.fillStyle = cols[i % 4]; c.fill();
  });
  c.fillStyle = 'rgba(255,200,120,0.18)';
  blobs.slice(0, 4).forEach(([dx, dy, r]) => { c.beginPath(); c.arc(x + dx * s + r * s * 0.3, base + dy * s - r * s * 0.3, r * s * 0.5, 0, 7); c.fill(); });
}

function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------- Постройки деревни ----------
function buildingTextures(scene) {
  // Дома в стиле края: th — тема (0 лес, 1 болото на сваях, 2 горы из камня под снегом, 3 пепел и лава, 4 Предел)
  const house = (key, w, h, wall, roof, sign, th = 0) => mk(scene, key, w, h, (c) => {
    const stilts = th === 1 ? 46 : 0;
    const bx = 20, by = 120, bw = w - 40, bh = h - by - 4 - stilts;
    const rnd = mulberry(key.length * 31 + th * 7 + w);
    if (stilts) { c.fillStyle = '#2a2018'; for (let x = bx + 10; x < bx + bw; x += 44) { rr(c, x, by + bh - 4, 12, stilts + 8, 2); fs(c, '#3a2c1e', OUT, 2); } rr(c, bx - 8, by + bh - 6, bw + 16, 12, 3); fs(c, '#4a3824'); rr(c, w / 2 - 20, by + bh + 4, 40, stilts, 2); c.strokeStyle = '#5a4430'; c.lineWidth = 4; for (let y = by + bh + 10; y < by + bh + stilts; y += 10) { c.beginPath(); c.moveTo(w / 2 - 18, y); c.lineTo(w / 2 + 18, y); c.stroke(); } }
    rr(c, bx, by, bw, bh, 4); fs(c, grad(c, bx, by, bx + bw, by, shade(wall, 0.8), wall));
    if (th === 2 || th === 3 || th === 4) {
      c.strokeStyle = th === 3 ? 'rgba(255,90,30,0.45)' : 'rgba(0,0,0,0.3)'; c.lineWidth = th === 3 ? 2.5 : 2;
      for (let y = by + 18, row = 0; y < by + bh; y += 22, row++) { c.beginPath(); c.moveTo(bx, y); c.lineTo(bx + bw, y); c.stroke(); for (let x = bx + (row % 2 ? 18 : 36); x < bx + bw; x += 38) { c.beginPath(); c.moveTo(x, y - 22); c.lineTo(x, y); c.stroke(); } }
    } else {
      c.strokeStyle = 'rgba(40,24,12,0.6)'; c.lineWidth = 6;
      for (let x = bx + 20; x < bx + bw; x += 46) { c.beginPath(); c.moveTo(x, by); c.lineTo(x, by + bh); c.stroke(); }
      if (th === 1) { c.fillStyle = 'rgba(90,120,60,0.5)'; for (let k = 0; k < 14; k++) { c.beginPath(); c.ellipse(bx + rnd() * bw, by + bh - rnd() * 40, 8 + rnd() * 12, 4 + rnd() * 5, 0, 0, 7); c.fill(); } }
    }
    // крыша
    const peak = th === 4 ? -30 : th === 2 ? 0 : 10, eave = th === 4 ? 14 : 4;
    c.beginPath(); c.moveTo(eave, by + 6); c.lineTo(w / 2, peak + 10); c.lineTo(w - eave, by + 6); c.closePath(); fs(c, grad(c, 0, 10, 0, by, shade(roof, 1.2), shade(roof, 0.7)));
    c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 2;
    for (let y = peak + 30; y < by; y += th === 1 ? 10 : 16) { const k = (y - peak - 10) / (by - peak - 4); c.beginPath(); c.moveTo(w / 2 - k * (w / 2 - eave), y); c.lineTo(w / 2 + k * (w / 2 - eave), y); c.stroke(); }
    if (th === 1) { c.strokeStyle = shade(roof, 0.6); c.lineWidth = 2; for (let x = eave + 6; x < w - eave; x += 7) { c.beginPath(); c.moveTo(x, by + 4); c.lineTo(x + rnd() * 4 - 2, by + 14 + rnd() * 10); c.stroke(); } }
    if (th === 2) { c.beginPath(); c.moveTo(w / 2, peak + 10); for (let i = 0; i <= 12; i++) { const t = i / 12; c.lineTo(w / 2 - t * (w / 2 - eave) * 0.8, peak + 10 + t * (by - peak) * 0.8 + (i % 2 ? 8 : 0)); } c.lineTo(w / 2 - (w / 2 - eave) * 0.8 + 6, peak + 10 + (by - peak) * 0.8 - 10); for (let i = 12; i >= 0; i--) { const t = i / 12; c.lineTo(w / 2 + t * (w / 2 - eave) * 0.8, peak + 10 + t * (by - peak) * 0.8 + (i % 2 ? 8 : 0)); } c.closePath(); fs(c, '#eef3f8', OUT, 2); rr(c, w * 0.68, peak + 30, 24, 60, 2); fs(c, '#6a6a70'); }
    if (th === 3) { rr(c, w * 0.7, peak + 24, 22, 70, 2); fs(c, '#2a1a16'); c.fillStyle = 'rgba(255,110,30,0.7)'; c.fillRect(w * 0.7 + 4, peak + 26, 14, 6); }
    if (th === 4) { c.beginPath(); c.moveTo(w / 2 - 4, peak + 12); c.lineTo(w / 2, peak - 20); c.lineTo(w / 2 + 4, peak + 12); fs(c, '#8a6aff', OUT, 2); }
    rr(c, w / 2 - 22, by + bh - 76, 44, 76, th === 4 ? 22 : 6); fs(c, th === 3 ? '#1a0c08' : '#3a2414');
    const win = th === 3 ? '#ff7a2a' : th === 4 ? '#b48aff' : th === 1 ? '#c8e07a' : '#ffc46a';
    [[bx + 22, by + 28], [bx + bw - 62, by + 28]].forEach(([x, y]) => {
      if (th === 4) { c.beginPath(); c.moveTo(x, y + 34); c.lineTo(x, y + 10); c.quadraticCurveTo(x + 20, y - 12, x + 40, y + 10); c.lineTo(x + 40, y + 34); c.closePath(); fs(c, win); }
      else { rr(c, x, y, 40, 34, 3); fs(c, win); }
      c.fillStyle = OUT; c.fillRect(x + 18, y, 4, 34); c.fillRect(x, y + 15, 40, 4);
    });
    if (sign) { rr(c, w / 2 - 44, by - 8, 88, 26, 4); fs(c, th === 4 ? '#2a2036' : th === 3 ? '#2a1a14' : '#5a3a1e'); c.fillStyle = th === 4 ? '#d8c8ff' : '#f0d28a'; c.font = 'bold 15px serif'; c.textAlign = 'center'; c.fillText(sign, w / 2, by + 10); }
  });
  const THEMES = [
    { wall: ['#8a6a4a', '#9a7a52', '#6e5a4a', '#9a6e44'], roof: ['#5a3a2a', '#2f5d7a', '#4a3a32', '#7a2e22'] },
    { wall: ['#5a5038', '#5e5640', '#4a4232', '#625a3e'], roof: ['#7a7040', '#6a6a3a', '#5a5232', '#8a7a46'] },
    { wall: ['#8a8a90', '#94949c', '#7a7a82', '#9a9aa2'], roof: ['#3a4250', '#2e4a6a', '#383c44', '#4a3a3a'] },
    { wall: ['#3a2a26', '#42302a', '#2e2220', '#463228'], roof: ['#1e1614', '#2a1a14', '#1a1210', '#3a1a12'] },
    { wall: ['#3a3246', '#40384e', '#302a3a', '#463a50'], roof: ['#1a1424', '#221a30', '#16121e', '#2a1a2e'] },
  ];
  THEMES.forEach((T, vi) => {
    house(`b_elder_${vi}`, 300, 330 + (vi === 1 ? 46 : 0), T.wall[0], T.roof[0], null, vi);
    house(`b_shop_${vi}`, 320, 340 + (vi === 1 ? 46 : 0), T.wall[1], T.roof[1], 'ЛАВКА', vi);
    house(`b_smith_${vi}`, 300, 320 + (vi === 1 ? 46 : 0), T.wall[2], T.roof[2], 'КУЗНЯ', vi);
    house(`b_inn_${vi}`, 380, 360 + (vi === 1 ? 46 : 0), T.wall[3], T.roof[3], 'ТРАКТИР', vi);
  });
  house('b_elder', 300, 330, '#8a6a4a', '#5a3a2a');
  house('b_shop', 320, 340, '#9a7a52', '#2f5d7a', 'ЛАВКА');
  house('b_smith', 300, 320, '#6e5a4a', '#4a3a32', 'КУЗНЯ');
  house('b_inn', 380, 360, '#9a6e44', '#7a2e22', 'ТРАКТИР');
  mk(scene, 'b_anvil', 120, 70, (c) => {
    c.beginPath(); c.moveTo(10, 10); c.lineTo(110, 10); c.lineTo(90, 30); c.lineTo(76, 30); c.lineTo(80, 60); c.lineTo(40, 60); c.lineTo(44, 30); c.lineTo(20, 30); c.closePath(); fs(c, grad(c, 0, 10, 0, 60, '#8d939b', '#3f444a'));
    c.fillStyle = 'rgba(255,140,40,0.8)'; c.beginPath(); c.arc(60, 8, 5, 0, 7); c.fill();
  });
  mk(scene, 'b_stall', 200, 150, (c) => {
    for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(10 + i * 36, 10); c.lineTo(46 + i * 36, 10); c.lineTo(46 + i * 36, 44); c.quadraticCurveTo(28 + i * 36, 56, 10 + i * 36, 44); c.closePath(); fs(c, i % 2 ? '#e8d8b0' : '#2f5d7a', OUT, 2); }
    rr(c, 14, 90, 172, 30, 3); fs(c, '#6a4a2a');
    c.fillStyle = '#5a3a1e'; c.fillRect(18, 44, 8, 100); c.fillRect(174, 44, 8, 100);
    [['#c0281c', 40], ['#3a7ac0', 70], ['#e0b040', 110], ['#5fa040', 150]].forEach(([col, x]) => { c.beginPath(); c.arc(x, 84, 9, 0, 7); fs(c, col, OUT, 2); });
  });
  mk(scene, 'b_gate', 340, 560, (c, w, h) => {
    rr(c, 0, 0, w, h, 6); fs(c, grad(c, 0, 0, w, 0, '#e8e2d4', '#9a948a'));
    c.strokeStyle = 'rgba(80,70,60,0.35)'; c.lineWidth = 2;
    for (let y = 30; y < h; y += 40) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
    c.beginPath(); c.moveTo(60, h); c.lineTo(60, 220); c.arc(170, 220, 110, Math.PI, 0); c.lineTo(280, h); c.closePath(); fs(c, '#3a2c22');
    c.strokeStyle = '#c9a040'; c.lineWidth = 5; c.beginPath(); c.moveTo(170, 110); c.lineTo(170, h); c.stroke();
    for (let y = 160; y < h; y += 60) { c.fillStyle = '#c9a040'; c.beginPath(); c.arc(150, y, 5, 0, 7); c.arc(190, y, 5, 0, 7); c.fill(); }
    c.fillStyle = 'rgba(255,240,200,0.25)'; c.beginPath(); c.arc(170, 60, 26, 0, 7); c.fill();
  });
  mk(scene, 'b_sign', 120, 190, (c) => {
    rr(c, 54, 30, 12, 160, 3); fs(c, '#4a2e18');
    c.beginPath(); c.moveTo(4, 40); c.lineTo(84, 40); c.lineTo(100, 56); c.lineTo(84, 72); c.lineTo(4, 72); c.closePath(); fs(c, '#8a6a42');
    c.beginPath(); c.moveTo(116, 84); c.lineTo(36, 84); c.lineTo(20, 100); c.lineTo(36, 116); c.lineTo(116, 116); c.closePath(); fs(c, '#7a5a38');
  });
  mk(scene, 'b_waypoint', 120, 230, (c) => {
    c.beginPath(); c.moveTo(30, 226); c.lineTo(38, 30); c.lineTo(60, 6); c.lineTo(82, 30); c.lineTo(90, 226); c.closePath(); fs(c, grad(c, 30, 0, 90, 0, '#8a8a94', '#4a4a56'));
    c.strokeStyle = '#7ad0ff'; c.lineWidth = 3; c.beginPath(); c.moveTo(60, 50); c.lineTo(60, 180); c.moveTo(46, 80); c.lineTo(74, 110); c.moveTo(74, 80); c.lineTo(46, 110); c.stroke();
  });
  mk(scene, 'b_statue', 160, 330, (c) => {
    rr(c, 20, 270, 120, 58, 6); fs(c, grad(c, 0, 270, 0, 330, '#7a7468', '#3e3a34'));
    c.beginPath(); c.moveTo(52, 272); c.lineTo(58, 120); c.lineTo(80, 96); c.lineTo(102, 120); c.lineTo(108, 272); c.closePath(); fs(c, grad(c, 40, 0, 120, 0, '#9a9488', '#4e4a44'));
    c.beginPath(); c.arc(80, 76, 24, 0, 7); fs(c, '#8a8478');
    c.strokeStyle = '#6e685e'; c.lineWidth = 8; c.beginPath(); c.moveTo(80, 100); c.lineTo(80, 20); c.stroke();
    c.fillStyle = 'rgba(255,90,40,0.7)'; c.beginPath(); c.arc(80, 18, 9, 0, 7); c.fill();
  });
  mk(scene, 'b_cache', 90, 70, (c) => {
    rr(c, 6, 22, 78, 44, 6); fs(c, grad(c, 0, 22, 0, 66, '#8a5a2a', '#4a2e14')); rr(c, 6, 10, 78, 20, 8); fs(c, '#6a4220');
    c.fillStyle = '#ffd23a'; c.fillRect(38, 26, 14, 14);
  });
  mk(scene, 'b_bridge', 420, 140, (c) => {
    c.fillStyle = '#4a2e18'; for (let x = 10; x < 420; x += 60) c.fillRect(x, 40, 10, 100);
    rr(c, 0, 30, 420, 22, 4); fs(c, '#7a5a38');
    c.strokeStyle = '#3a2414'; c.lineWidth = 5; c.beginPath(); c.moveTo(0, 6); c.lineTo(420, 6); c.stroke();
    for (let x = 10; x < 420; x += 60) { c.beginPath(); c.moveTo(x + 5, 6); c.lineTo(x + 5, 32); c.stroke(); }
  });
  mk(scene, 'b_barrow', 360, 150, (c) => {
    c.beginPath(); c.ellipse(180, 150, 175, 120, 0, Math.PI, 0); fs(c, grad(c, 0, 30, 0, 150, '#5a4a3e', '#3a2c24'));
    rr(c, 150, 90, 60, 60, 26); fs(c, '#140c08');
    c.beginPath(); c.moveTo(144, 150); c.lineTo(144, 88); c.lineTo(216, 88); c.lineTo(216, 150); c.strokeStyle = '#8a8070'; c.lineWidth = 8; c.stroke();
  });
}

// ---------- Эффекты и предметы ----------
function fxTextures(scene) {
  mk(scene, 'fx_glow', 64, 64, (c) => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
  mk(scene, 'fx_spark', 12, 12, (c) => { c.fillStyle = '#fff'; c.beginPath(); c.arc(6, 6, 5, 0, 7); c.fill(); });
  mk(scene, 'fx_axe', 60, 60, (c) => {
    c.translate(30, 30); rr(c, -3, -26, 6, 52, 2); fs(c, '#5a361c', OUT, 2);
    c.beginPath(); c.moveTo(2, -24); c.quadraticCurveTo(24, -30, 22, -4); c.quadraticCurveTo(12, -10, 2, -8); c.closePath(); fs(c, grad(c, 0, 0, 24, 0, '#6f7278', '#ffffff'));
  });
  mk(scene, 'fx_flame', 90, 170, (c) => {
    const g = c.createLinearGradient(0, 0, 90, 0); g.addColorStop(0, 'rgba(255,80,0,0)'); g.addColorStop(0.6, 'rgba(255,140,30,0.9)'); g.addColorStop(1, 'rgba(255,240,180,1)');
    c.fillStyle = g; c.beginPath(); c.moveTo(0, 85); c.quadraticCurveTo(40, 0, 90, 20); c.quadraticCurveTo(60, 85, 90, 150); c.quadraticCurveTo(40, 170, 0, 85); c.fill();
  });
  mk(scene, 'fx_bolt', 40, 40, (c) => { const g = c.createRadialGradient(20, 20, 2, 20, 20, 20); g.addColorStop(0, '#fff'); g.addColorStop(0.4, '#c090ff'); g.addColorStop(1, 'rgba(110,40,200,0)'); c.fillStyle = g; c.fillRect(0, 0, 40, 40); });
  mk(scene, 'fx_wave', 120, 90, (c) => {
    const g = c.createLinearGradient(0, 90, 0, 0); g.addColorStop(0, 'rgba(255,200,120,0.95)'); g.addColorStop(1, 'rgba(255,120,40,0)');
    c.fillStyle = g; c.beginPath(); c.moveTo(0, 90); c.quadraticCurveTo(70, 70, 90, 0); c.quadraticCurveTo(110, 60, 120, 90); c.closePath(); c.fill();
  });
  mk(scene, 'fx_arrow', 70, 14, (c) => { c.strokeStyle = '#6a4a2a'; c.lineWidth = 3; c.beginPath(); c.moveTo(4, 7); c.lineTo(56, 7); c.stroke(); c.beginPath(); c.moveTo(56, 1); c.lineTo(68, 7); c.lineTo(56, 13); fs(c, '#d8d8e0', OUT, 1.5); c.fillStyle = '#e8e2d4'; c.fillRect(2, 2, 10, 4); c.fillRect(2, 8, 10, 4); });
  mk(scene, 'fx_bone', 90, 22, (c) => { c.beginPath(); c.moveTo(2, 11); c.lineTo(70, 4); c.lineTo(88, 11); c.lineTo(70, 18); c.closePath(); fs(c, grad(c, 0, 0, 90, 0, '#a89e84', '#f6f0dc'), OUT, 2); });
  mk(scene, 'fx_hammer', 60, 60, (c) => { c.translate(30, 30); rr(c, -3, -4, 6, 30, 2); fs(c, '#c9a040', OUT, 2); rr(c, -16, -22, 32, 20, 4); fs(c, grad(c, -16, -22, 16, 0, '#fff8d0', '#c9a040'), OUT, 2.5); });
  mk(scene, 'fx_meteor', 80, 80, (c) => { const g = c.createRadialGradient(40, 40, 4, 40, 40, 40); g.addColorStop(0, '#fff6c0'); g.addColorStop(0.3, '#ff9a2a'); g.addColorStop(0.7, 'rgba(200,40,0,0.7)'); g.addColorStop(1, 'rgba(120,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 80, 80); });
  mk(scene, 'fx_cloud', 128, 64, (c) => { const g = c.createRadialGradient(64, 32, 4, 64, 32, 60); g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.scale(1, 0.5); c.beginPath(); c.arc(64, 64, 62, 0, 7); c.fill(); });
  mk(scene, 'shadow', 120, 30, (c) => { const g = c.createRadialGradient(60, 15, 0, 60, 15, 60); g.addColorStop(0, 'rgba(0,0,0,0.45)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.scale(1, 0.25); c.beginPath(); c.arc(60, 60, 60, 0, 7); c.fill(); });
  [['#e8e2d4', 0], ['#5fd35f', 1], ['#5aa0ff', 2], ['#c070ff', 3], ['#ffc02a', 4], ['#ff6a2a', 5]].forEach(([col, r]) => mk(scene, `loot_${r}`, 40, 40, (c) => {
    c.beginPath(); c.moveTo(8, 18); c.quadraticCurveTo(4, 38, 20, 38); c.quadraticCurveTo(36, 38, 32, 18); c.closePath(); fs(c, '#7a5232', OUT, 2.5);
    c.beginPath(); c.moveTo(12, 18); c.lineTo(20, 8); c.lineTo(28, 18); fs(c, '#5a3820', OUT, 2.5);
    c.strokeStyle = col; c.lineWidth = 3; c.beginPath(); c.moveTo(12, 20); c.lineTo(28, 20); c.stroke();
  }));
  mk(scene, 'loot_gold', 30, 30, (c) => { c.beginPath(); c.arc(15, 15, 10, 0, 7); fs(c, grad(c, 5, 5, 25, 25, '#fff0a0', '#c08a20'), OUT, 2); });
  mk(scene, 'loot_pot', 30, 34, (c) => { c.beginPath(); c.arc(15, 22, 10, 0, 7); fs(c, '#c0281c', OUT, 2); rr(c, 11, 4, 8, 10, 2); fs(c, '#d8c8a8', OUT, 2); });
}

export function buildTextures(scene) {
  obstacleTextures(scene, mk);
  Object.keys(LOOKS).forEach((id) => bodyTextures(scene, id));
  gearTextures(scene);
  styleTextures(scene);
  areaTextures(scene);
  backdropTextures(scene);
  buildingTextures(scene);
  fxTextures(scene);
}



// ---------- Боковые пути: входы, порталы, задники пещер и ущелий ----------
function areaTextures(scene) {
  const rock = (c, x, y, w, h, col) => { c.beginPath(); c.moveTo(x, y + h); c.lineTo(x + w * 0.1, y + h * 0.3); c.lineTo(x + w * 0.35, y); c.lineTo(x + w * 0.7, y + h * 0.15); c.lineTo(x + w, y + h); c.closePath(); fs(c, grad(c, x, y, x + w, y + h, shade(col, 1.25), shade(col, 0.6))); };
  // тропа наверх: каменные ступени уходят в склон, рядом указатель
  mk(scene, 'p_up', 220, 230, (c) => {
    c.beginPath(); c.moveTo(0, 230); c.quadraticCurveTo(40, 60, 120, 40); c.quadraticCurveTo(200, 30, 220, 230); c.closePath(); fs(c, grad(c, 0, 40, 0, 230, '#6a5a48', '#2a2018'));
    for (let i = 0; i < 7; i++) { const y = 220 - i * 26, w = 120 - i * 9, x = 60 + i * 6; rr(c, x, y - 14, w, 16, 3); fs(c, grad(c, x, y - 14, x, y, '#b8a890', '#6a5a48'), OUT, 2.5); }
    c.fillStyle = 'rgba(255,230,160,0.35)'; c.beginPath(); c.ellipse(120, 44, 40, 14, 0, 0, 7); c.fill();
    rr(c, 22, 90, 8, 130, 2); fs(c, '#4a3220');
    c.beginPath(); c.moveTo(10, 96); c.lineTo(58, 96); c.lineTo(70, 110); c.lineTo(58, 124); c.lineTo(10, 124); c.closePath(); fs(c, '#8a6a3a');
    c.save(); c.translate(36, 110); c.rotate(-Math.PI / 2); c.fillStyle = '#1b130d'; c.beginPath(); c.moveTo(-8, -6); c.lineTo(8, 0); c.lineTo(-8, 6); c.fill(); c.restore();
  });
  // спуск вниз: провал в земле с лестницей
  mk(scene, 'p_down', 260, 110, (c) => {
    c.beginPath(); c.ellipse(130, 50, 120, 42, 0, 0, 7); fs(c, '#4a3a2a');
    c.beginPath(); c.ellipse(130, 54, 104, 34, 0, 0, 7); const g = c.createRadialGradient(130, 60, 4, 130, 56, 104); g.addColorStop(0, '#000'); g.addColorStop(1, '#1a120c'); c.fillStyle = g; c.fill();
    for (let i = 0; i < 4; i++) { rr(c, 92 + i * 4, 30 + i * 12, 76 - i * 8, 9, 2); fs(c, grad(c, 0, 30 + i * 12, 0, 39 + i * 12, '#9a8a70', '#4a3a2a'), OUT, 2); }
    [[24, 40], [222, 44], [60, 86], [196, 84]].forEach(([x, y]) => { c.beginPath(); c.ellipse(x, y, 16, 9, 0, 0, 7); fs(c, '#7a6a58', OUT, 2); });
  });
  // вход в пещеру: каменная арка с тёмным зевом
  mk(scene, 'p_cave', 300, 260, (c) => {
    c.beginPath(); c.moveTo(0, 260); c.lineTo(10, 140); c.quadraticCurveTo(30, 30, 140, 14); c.quadraticCurveTo(260, 20, 290, 130); c.lineTo(300, 260); c.closePath(); fs(c, grad(c, 0, 0, 300, 260, '#8a8070', '#3a342c'));
    c.beginPath(); c.moveTo(64, 260); c.lineTo(70, 170); c.quadraticCurveTo(90, 80, 150, 76); c.quadraticCurveTo(214, 80, 230, 170); c.lineTo(236, 260); c.closePath();
    const g = c.createRadialGradient(150, 230, 10, 150, 190, 150); g.addColorStop(0, '#000'); g.addColorStop(1, '#14100c'); fs(c, g, OUT, 4);
    rock(c, 6, 200, 70, 60, '#6a6052'); rock(c, 230, 196, 70, 64, '#6a6052');
    c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 3; [[40, 100, 80, 60], [200, 50, 250, 110], [30, 170, 60, 150]].forEach(([a, b, d, e]) => { c.beginPath(); c.moveTo(a, b); c.lineTo(d, e); c.stroke(); });
  });
  // портал: круг рун и столб света
  mk(scene, 'p_portal', 180, 260, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 230); g.addColorStop(0, 'rgba(160,200,255,0)'); g.addColorStop(1, 'rgba(160,200,255,0.55)');
    c.fillStyle = g; c.fillRect(56, 0, 68, 230);
    c.beginPath(); c.ellipse(90, 230, 84, 26, 0, 0, 7); c.lineWidth = 6; c.strokeStyle = '#9ac8ff'; c.stroke();
    c.beginPath(); c.ellipse(90, 230, 64, 18, 0, 0, 7); c.lineWidth = 3; c.strokeStyle = '#e8f4ff'; c.stroke();
    c.fillStyle = '#cfe4ff'; for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; c.fillRect(90 + Math.cos(a) * 74 - 3, 230 + Math.sin(a) * 22 - 3, 6, 6); }
  });

  // развилка: тропа уходит вглубь, рядом столб с указателями
  mk(scene, 'p_fork', 220, 210, (c) => {
    c.beginPath(); c.moveTo(40, 210); c.quadraticCurveTo(90, 120, 150, 70); c.lineTo(186, 70); c.quadraticCurveTo(150, 130, 180, 210); c.closePath();
    fs(c, grad(c, 0, 70, 0, 210, '#6a5a44', '#4a3c2c'), 'rgba(0,0,0,0.35)', 2);
    c.fillStyle = 'rgba(255,240,200,0.18)'; c.beginPath(); c.ellipse(168, 72, 22, 8, 0, 0, 7); c.fill();
    rr(c, 30, 60, 10, 150, 2); fs(c, '#4a3220');
    c.beginPath(); c.moveTo(8, 70); c.lineTo(80, 70); c.lineTo(94, 84); c.lineTo(80, 98); c.lineTo(8, 98); c.closePath(); fs(c, '#8a6a3a');
    c.beginPath(); c.moveTo(62, 110); c.lineTo(-2, 110); c.lineTo(-2, 110); c.lineTo(10, 124); c.lineTo(62, 138); c.closePath(); fs(c, '#7a5a34');
    c.fillStyle = '#1b130d'; c.beginPath(); c.moveTo(58, 78); c.lineTo(72, 84); c.lineTo(58, 90); c.fill();
  });
  // завал поперёк дороги: камни и брёвна
  mk(scene, 'p_wall', 360, 230, (c) => {
    const rnd = mulberry(5);
    for (let k = 0; k < 7; k++) { const x = 20 + k * 46 + rnd() * 10, w = 60 + rnd() * 30; rr(c, x - 10, 150 - (k % 3) * 18, w, 22, 10); fs(c, grad(c, 0, 140, 0, 170, '#7a5434', '#3e2a18')); c.fillStyle = '#c8a070'; c.beginPath(); c.ellipse(x - 6, 161 - (k % 3) * 18, 6, 10, 0, 0, 7); c.fill(); }
    for (let k = 0; k < 9; k++) { const x = 10 + rnd() * 330, y = 120 + rnd() * 100, r = 26 + rnd() * 30; c.beginPath(); c.moveTo(x - r, y + r * 0.6); c.lineTo(x - r * 0.7, y - r * 0.5); c.lineTo(x, y - r * 0.8); c.lineTo(x + r * 0.8, y - r * 0.3); c.lineTo(x + r, y + r * 0.6); c.closePath(); fs(c, grad(c, x - r, y - r, x + r, y + r, '#8a8478', '#3a3630')); }
    rr(c, 300, 40, 10, 120, 2); fs(c, '#4a3220'); rr(c, 250, 44, 100, 36, 4); fs(c, '#8a6a3a');
    c.strokeStyle = '#b8180e'; c.lineWidth = 6; c.beginPath(); c.moveTo(266, 50); c.lineTo(334, 74); c.moveTo(334, 50); c.lineTo(266, 74); c.stroke();
  });
  // сундук в конце пути
  mk(scene, 'p_chest', 110, 86, (c) => {
    rr(c, 8, 34, 94, 48, 6); fs(c, grad(c, 8, 34, 8, 82, '#8a5a2a', '#4a2c14'));
    c.beginPath(); c.moveTo(8, 40); c.quadraticCurveTo(55, 0, 102, 40); c.closePath(); fs(c, grad(c, 8, 10, 8, 40, '#a06a34', '#6a4020'));
    c.fillStyle = '#d8a640'; [14, 50, 88].forEach((x) => c.fillRect(x, 22, 8, 60)); rr(c, 46, 44, 18, 20, 3); fs(c, '#f0c45a', OUT, 2);
  });
  BIOMES.forEach((B, i) => {
    // стены ущелья над головой
    mk(scene, `ravine_${i}`, TW, 380, (c, w, h) => {
      const col = B.id === 'mountains' ? '#6a7888' : B.id === 'ash' ? '#3a2420' : B.id === 'edge' ? '#241c30' : B.id === 'swamp' ? '#2e3a2a' : '#4a3426';
      const rnd = mulberry(41 + i);
      const edge = (x) => 250 + Math.sin(x / TW * Math.PI * 4 + i) * 50 + Math.sin(x / TW * Math.PI * 2 * 9) * 18;
      c.beginPath(); c.moveTo(0, 0); c.lineTo(w, 0); for (let x = w; x >= 0; x -= 8) c.lineTo(x, edge(x) + (rnd() - 0.5) * 10); c.closePath();
      fs(c, grad(c, 0, 0, 0, h, shade(col, 0.5), col), OUT, 4);
      for (let k = 0; k < 90; k++) { const x = rnd() * w, y = rnd() * edge(x) * 0.95; c.fillStyle = `rgba(${rnd() < 0.5 ? '0,0,0' : '255,240,220'},${0.06 + rnd() * 0.1})`; c.beginPath(); c.ellipse(x, y, 8 + rnd() * 26, 4 + rnd() * 10, rnd() * 3, 0, 7); c.fill(); }
      if (B.id !== 'ash' && B.id !== 'mountains') for (let k = 0; k < 40; k++) { const x = rnd() * w; c.strokeStyle = shade(B.near[0], 0.8); c.lineWidth = 2; c.beginPath(); c.moveTo(x, edge(x) - 4); c.quadraticCurveTo(x + 6, edge(x) + 30, x + rnd() * 10 - 5, edge(x) + 30 + rnd() * 50); c.stroke(); }
    });
    // пещера: дальняя стена с кристаллами и сталактиты
    mk(scene, `cave_${i}`, TW, VIEW_H, (c, w, h) => {
      const col = B.id === 'mountains' ? '#3a4658' : B.id === 'ash' ? '#2a1410' : B.id === 'edge' ? '#16101e' : B.id === 'swamp' ? '#1a2418' : '#2a1e18';
      const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, shade(col, 0.4)); g.addColorStop(0.6, col); g.addColorStop(1, shade(col, 0.6));
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      const rnd = mulberry(51 + i);
      for (let k = 0; k < 140; k++) { const x = rnd() * w, y = rnd() * h; c.fillStyle = `rgba(${rnd() < 0.6 ? '0,0,0' : '255,240,220'},${0.05 + rnd() * 0.08})`; c.beginPath(); c.ellipse(x, y, 10 + rnd() * 40, 6 + rnd() * 16, rnd() * 3, 0, 7); c.fill(); }
      const glow = '#' + (B.haze >>> 0).toString(16).padStart(6, '0');
      wrapDraw((o) => { for (let k = 0; k < 9; k++) { const x = (k / 9) * TW + o + 40, y = 330 + (k % 3) * 40, hh = 40 + (k * 37) % 60; c.fillStyle = glow; c.globalAlpha = 0.07; c.beginPath(); c.ellipse(x, y - hh / 2, 26, hh * 0.8, 0, 0, 7); c.fill(); c.globalAlpha = 0.85; c.beginPath(); c.moveTo(x - 10, y); c.lineTo(x - 2, y - hh); c.lineTo(x + 6, y); c.closePath(); c.fill(); c.beginPath(); c.moveTo(x + 4, y); c.lineTo(x + 14, y - hh * 0.6); c.lineTo(x + 20, y); c.closePath(); c.fill(); c.globalAlpha = 1; } });
      wrapDraw((o) => { for (let k = 0; k < 26; k++) { const x = (k / 26) * TW + o, hh = 40 + ((k * 53) % 90); c.beginPath(); c.moveTo(x - 14, 0); c.lineTo(x, hh); c.lineTo(x + 14, 0); c.closePath(); fs(c, shade(col, 0.7), OUT, 2); } });
      wrapDraw((o) => { for (let k = 0; k < 14; k++) { const x = (k / 14) * TW + o + 20, hh = 50 + ((k * 71) % 80); c.beginPath(); c.moveTo(x - 22, 480); c.lineTo(x, 480 - hh); c.lineTo(x + 22, 480); c.closePath(); fs(c, shade(col, 0.85), OUT, 2); } });
    });
  });
  // сталактиты переднего плана и туман
  mk(scene, 'cave_top', TW, 150, (c) => {
    wrapDraw((o) => { for (let k = 0; k < 12; k++) { const x = (k / 12) * TW + o + 30, hh = 50 + ((k * 61) % 100); c.beginPath(); c.moveTo(x - 30, 0); c.quadraticCurveTo(x - 6, hh * 0.6, x, hh); c.quadraticCurveTo(x + 6, hh * 0.6, x + 30, 0); c.closePath(); fs(c, grad(c, x - 30, 0, x + 30, 0, '#0e0a0a', '#2a2220'), '#050303', 3); } });
    c.fillStyle = '#0a0606'; c.fillRect(0, 0, TW, 14);
  });
  mk(scene, 'mist', TW, 140, (c) => {
    const rnd = mulberry(77);
    for (let k = 0; k < 60; k++) { const x = rnd() * TW, y = 40 + rnd() * 70; const g = c.createRadialGradient(x, y, 2, x, y, 70); g.addColorStop(0, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(x - 70, y - 70, 140, 140); }
  });
  mk(scene, 'vignette', 256, 256, (c) => {
    const g = c.createRadialGradient(128, 140, 40, 128, 128, 182); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.6, 'rgba(0,0,0,0.25)'); g.addColorStop(1, 'rgba(0,0,0,0.92)');
    c.fillStyle = g; c.fillRect(0, 0, 256, 256);
  });
}

// ---------- Виды доспехов: мантия, обвязка, табард, капюшон, обруч, рога ----------
let texScene = null;
function folds(c, x0, x1, y0, y1, col, n = 6) {
  c.strokeStyle = col; c.lineWidth = 2;
  for (let i = 1; i < n; i++) { const x = x0 + (x1 - x0) * i / n; c.beginPath(); c.moveTo(x, y0 + 6); c.quadraticCurveTo(x + (i % 2 ? 3 : -3), (y0 + y1) / 2, x + (i - n / 2) * 1.2, y1 - 3); c.stroke(); }
}
function trim(c, path, col, w = 4) { path(); c.strokeStyle = OUT; c.lineWidth = w + 3; c.stroke(); path(); c.strokeStyle = col; c.lineWidth = w; c.stroke(); }
function styleTextures(scene) {
  texScene = scene;
  CLOTH.forEach((C, r) => {
    const m = MAT[r], gem = ['#8a7a6a', '#6ad070', '#6aa8ff', '#c070ff', '#ff4a3a', '#ff8a2a'][r];
    // мантия: корпус до бёдер
    mk(scene, `g_robe_${r}`, PART.torso.w, PART.torso.h, (c) => {
      const p = PART.torso, top = 12;
      c.beginPath(); c.moveTo(p.px - 26, top + 8); c.quadraticCurveTo(p.px, top - 6, p.px + 27, top + 8);
      c.lineTo(p.px + 24, p.py + 40); c.lineTo(p.px - 24, p.py + 40); c.closePath();
      fs(c, grad(c, p.px - 26, 0, p.px + 27, 0, C.d, C.c));
      folds(c, p.px - 20, p.px + 22, top + 30, p.py + 40, shade(C.d, 0.8), 5);
      trim(c, () => { c.beginPath(); c.moveTo(p.px + 4, top + 4); c.lineTo(p.px + 10, p.py + 40); }, C.t, r >= 2 ? 4 : 2.5);
      rr(c, p.px - 24, p.py - 14, 48, 9, 3); fs(c, r >= 3 ? m.a : shade(C.c, 0.6));
      c.beginPath(); c.ellipse(p.px + 2, top + 6, 20, 8, 0, 0, 7); fs(c, shade(C.c, 1.15));
      if (r >= 3) { c.beginPath(); c.arc(p.px + 8, p.py - 10, 5, 0, 7); fs(c, gem, OUT, 2); }
      if (r === 5) { c.strokeStyle = '#ff6a2a'; c.lineWidth = 1.5; for (let y = top + 30; y < p.py + 30; y += 16) { c.beginPath(); c.moveTo(p.px - 14, y); c.lineTo(p.px - 8, y + 6); c.lineTo(p.px - 14, y + 12); c.stroke(); } }
    });
    // подол мантии (висит на бёдрах)
    mk(scene, `g_robeskirt_${r}`, PART.skirt.w, PART.skirt.h, (c) => {
      const p = PART.skirt, L = 108;
      c.beginPath(); c.moveTo(p.px - 22, p.py); c.lineTo(p.px + 22, p.py); c.lineTo(p.px + 36, p.py + L); c.quadraticCurveTo(p.px, p.py + L + 8, p.px - 34, p.py + L); c.closePath();
      fs(c, grad(c, p.px - 34, 0, p.px + 36, 0, C.d, C.c));
      folds(c, p.px - 30, p.px + 32, p.py, p.py + L, shade(C.d, 0.75), 7);
      trim(c, () => { c.beginPath(); c.moveTo(p.px - 34, p.py + L - 2); c.quadraticCurveTo(p.px, p.py + L + 6, p.px + 36, p.py + L - 2); }, C.t, r >= 2 ? 5 : 3);
      trim(c, () => { c.beginPath(); c.moveTo(p.px + 8, p.py); c.lineTo(p.px + 14, p.py + L + 2); }, C.t, r >= 2 ? 3.5 : 2);
    });
    // табард поверх доспеха
    mk(scene, `g_tabard_${r}`, PART.torso.w, PART.torso.h, (c) => {
      const p = PART.torso, top = 12;
      c.beginPath(); c.moveTo(p.px - 27, top + 6); c.quadraticCurveTo(p.px, top - 6, p.px + 27, top + 6); c.lineTo(p.px + 21, p.py + 2); c.lineTo(p.px - 21, p.py + 2); c.closePath();
      fs(c, grad(c, p.px - 27, 0, p.px + 27, 0, m.b, m.a));
      c.beginPath(); c.moveTo(p.px - 10, top + 2); c.lineTo(p.px + 18, top + 2); c.lineTo(p.px + 16, p.py + 40); c.lineTo(p.px - 8, p.py + 40); c.closePath();
      const cloth = r === 5 ? '#2a1a1a' : r === 4 ? '#f4ecd8' : '#e8e2d4';
      fs(c, grad(c, p.px - 10, 0, p.px + 18, 0, shade(cloth, 0.8), cloth));
      const cr = r === 5 ? '#ff6a2a' : r >= 3 ? C.t : '#b8180e';
      c.fillStyle = cr; c.fillRect(p.px + 1, top + 18, 6, 34); c.fillRect(p.px - 7, top + 28, 22, 6);
      trim(c, () => { c.beginPath(); c.moveTo(p.px - 10, top + 2); c.lineTo(p.px - 8, p.py + 40); c.moveTo(p.px + 18, top + 2); c.lineTo(p.px + 16, p.py + 40); }, r >= 2 ? '#f0c45a' : '#a8875a', 2);
      c.beginPath(); c.ellipse(p.px - 20, top + 8, 13, 10, -0.3, 0, 7); fs(c, m.a);
      rr(c, p.px - 22, p.py - 12, 44, 9, 3); fs(c, '#3a2614');
    });
    mk(scene, `g_tabardskirt_${r}`, PART.skirt.w, PART.skirt.h, (c) => {
      const p = PART.skirt, L = 56;
      const cloth = r === 5 ? '#2a1a1a' : r === 4 ? '#f4ecd8' : '#e8e2d4';
      c.beginPath(); c.moveTo(p.px - 8, p.py); c.lineTo(p.px + 16, p.py); c.lineTo(p.px + 18, p.py + L); c.lineTo(p.px - 10, p.py + L); c.closePath();
      fs(c, grad(c, p.px - 10, 0, p.px + 18, 0, shade(cloth, 0.75), cloth));
      c.fillStyle = r === 5 ? '#ff6a2a' : r >= 3 ? C.t : '#b8180e'; c.fillRect(p.px - 10, p.py + L - 8, 28, 5);
      c.beginPath(); c.moveTo(p.px - 20, p.py); c.lineTo(p.px - 8, p.py); c.lineTo(p.px - 6, p.py + 40); c.lineTo(p.px - 22, p.py + 38); c.closePath(); fs(c, m.b);
    });
    // обвязка: ремни крест-накрест, пояс, меховой наплечник
    mk(scene, `g_harness_${r}`, PART.torso.w, PART.torso.h, (c) => {
      const p = PART.torso, top = 14;
      const strap = r === 5 ? '#2a1610' : r >= 3 ? '#3a2418' : '#5a3a20';
      [[p.px - 24, top + 10, p.px + 20, p.py - 10], [p.px + 24, top + 10, p.px - 18, p.py - 10]].forEach(([x0, y0, x1, y1]) => trim(c, () => { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); }, strap, 7));
      c.fillStyle = m.t; [0.3, 0.55, 0.8].forEach((t) => { c.beginPath(); c.arc(p.px - 24 + 44 * t, top + 10 + (p.py - 20 - top) * t, 2.4, 0, 7); c.fill(); });
      rr(c, p.px - 24, p.py - 16, 48, 13, 3); fs(c, strap);
      rr(c, p.px - 2, p.py - 19, 14, 18, 3); fs(c, m.a, OUT, 2.5);
      if (r >= 2) { c.beginPath(); c.arc(p.px + 5, p.py - 10, 3.5, 0, 7); fs(c, gem, OUT, 1.5); }
      const fur = r === 5 ? '#2a2026' : r === 4 ? '#e8d8b0' : r === 3 ? '#4a3a4a' : '#7a5a3a';
      c.beginPath(); for (let i = 0; i <= 10; i++) { const a = Math.PI * (1.05 + i / 10 * 0.95); const rr2 = 17 + (i % 2 ? 4 : 0); c.lineTo(p.px - 16 + Math.cos(a) * rr2, top + 16 + Math.sin(a) * rr2 * 0.8); } c.closePath(); fs(c, fur);
      if (r >= 3) { c.beginPath(); c.moveTo(p.px - 30, top + 4); c.lineTo(p.px - 26, top - 4); c.lineTo(p.px - 20, top + 4); fs(c, '#e8e2d4', OUT, 2); }
    });
    // капюшон: лицо остаётся открытым
    mk(scene, `g_hood_${r}`, PART.head.w, PART.head.h, (c) => {
      c.beginPath(); c.ellipse(32, 36, 31, 35, 0, 0, 7); c.moveTo(10, 60); c.lineTo(8, 80); c.lineTo(58, 80); c.lineTo(54, 60);
      fs(c, grad(c, 2, 0, 64, 0, C.d, C.c));
      c.save(); c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.ellipse(46, 44, 17, 25, -0.1, 0, 7); c.fill(); c.restore();
      c.save(); c.beginPath(); c.ellipse(46, 44, 17, 25, -0.1, 0, 7); c.lineWidth = 6; c.strokeStyle = 'rgba(0,0,0,.45)'; c.stroke(); c.restore();
      c.beginPath(); c.ellipse(46, 44, 19, 27, -0.1, -1.9, 1.6); c.lineWidth = r >= 2 ? 4 : 2.5; c.strokeStyle = C.t; c.stroke();
      folds(c, 8, 30, 10, 70, shade(C.d, 0.8), 3);
      if (r >= 4) { c.beginPath(); c.arc(30, 8, 4, 0, 7); fs(c, gem, OUT, 1.5); }
    });
    // обруч на лбу
    mk(scene, `g_circlet_${r}`, PART.head.w, PART.head.h, (c) => {
      const band = r === 0 ? '#b87333' : r === 1 ? '#d8dde4' : r === 5 ? '#3a2a24' : '#f0c45a';
      trim(c, () => { c.beginPath(); c.moveTo(12, 30); c.quadraticCurveTo(34, 18, 62, 24); }, band, 4);
      c.beginPath(); c.moveTo(56, 25); c.lineTo(60, 14); c.lineTo(64, 25); c.closePath(); fs(c, band, OUT, 2);
      c.beginPath(); c.arc(60, 25, r >= 2 ? 4.5 : 3, 0, 7); fs(c, gem, OUT, 1.5);
      if (r >= 3) { [36, 46].forEach((x) => { c.beginPath(); c.arc(x, 20.5 + (x - 36) * 0.05, 2.4, 0, 7); fs(c, gem, OUT, 1); }); }
    });
    // рогатый шлем
    mk(scene, `g_horns_${r}`, PART.head.w, PART.head.h, (c) => {
      const cx = 34, cy = 36, horn = r === 5 ? '#2a1a1a' : r >= 3 ? '#e8e2d4' : '#d8c8a0';
      [[cx - 14, -1], [cx + 10, 1]].forEach(([x, d]) => { c.beginPath(); c.moveTo(x - 5, cy - 14); c.quadraticCurveTo(x + d * 4 - 18 * (d < 0), cy - 34, x + d * 16, cy - 34); c.quadraticCurveTo(x + d * 6, cy - 26, x + 6, cy - 14); c.closePath(); fs(c, grad(c, x - 10, cy - 34, x + 10, cy - 14, horn, shade(horn, 0.6)), OUT, 2.5); });
      c.beginPath(); c.moveTo(cx - 22, cy + 4); c.quadraticCurveTo(cx - 24, cy - 26, cx + 2, cy - 24); c.quadraticCurveTo(cx + 24, cy - 24, cx + 22, cy); c.lineTo(cx + 18, cy - 6); c.lineTo(cx - 14, cy - 6); c.lineTo(cx - 16, cy + 8); c.closePath();
      fs(c, grad(c, cx - 20, cy - 28, cx + 20, cy, m.t, m.b));
      c.fillStyle = m.a; c.fillRect(cx - 18, cy - 9, 38, 4);
      if (r >= 2) { c.beginPath(); c.arc(cx + 2, cy - 16, 3.5, 0, 7); fs(c, gem, OUT, 1.5); }
    });
  });
}
// Иконка вида доспеха собирается из той же текстуры, что надевается на героя
export function styleIcon(it) {
  if (!texScene) return null;
  const r = it.rarity, key = `g_${it.style}_${r}`;
  if (!texScene.textures.exists(key)) return null;
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const c = cv.getContext('2d');
  const src = texScene.textures.get(key).getSourceImage();
  if (it.slot === 'chest') {
    const sk = texScene.textures.exists(`g_${it.style}skirt_${r}`) ? texScene.textures.get(`g_${it.style}skirt_${r}`).getSourceImage() : null;
    const k = 0.42;
    if (sk) c.drawImage(sk, 32 - PART.skirt.px * k, 4 + (PART.torso.py - 4) * k, sk.width * k, sk.height * k);
    c.drawImage(src, 32 - PART.torso.px * k, 4, src.width * k, src.height * k);
  } else c.drawImage(src, -4, -6, 72, 80);
  return cv.toDataURL();
}

// ---------- Иконки для DOM-интерфейса ----------
const iconCache = {};
export const ART = () => (typeof window !== 'undefined' && window.ASH_ART) || {};
export function itemIcon(it) {
  const key = `${it.slot}_${it.kind}_${it.style || ''}_${it.rarity}`;
  if (iconCache[key]) return iconCache[key];
  // растровые значки (Gemini): по виду оружия, по стилю одежды или по ячейке
  const rk = it.slot === 'weapon' || it.kind === 'conch' ? it.kind : (it.style && it.style !== 'armor' && it.style !== 'helm' ? it.style : it.slot);
  if (ART()[`it_${rk}`]) return (iconCache[key] = ART()[`it_${rk}`]);
  if (it.style && it.style !== 'armor' && it.style !== 'helm') { const si = styleIcon(it); if (si) return (iconCache[key] = si); }
  const art = ART()[`it_${it.slot === 'weapon' ? it.kind : it.slot}_${Math.min(4, it.rarity)}`];
  if (art) return (iconCache[key] = art);
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const c = cv.getContext('2d'); c.lineJoin = 'round'; c.lineCap = 'round';
  const m = MAT[it.rarity];
  c.save();
  if (it.slot === 'weapon') { c.translate(32, 32); c.rotate(0.78); c.scale(0.42, 0.42); c.translate(-40, -76); drawWeapon(c, it.kind, m, it.rarity); }
  else if (it.slot === 'shield') { c.translate(4, 0); c.scale(0.8, 0.76); drawGearIcon(c, 'shield', m, it.rarity); }
  else drawGearIcon(c, it.slot, m, it.rarity);
  c.restore();
  return (iconCache[key] = cv.toDataURL());
}
function drawGearIcon(c, slot, m, r) {
  const g = (x0, y0, x1, y1) => grad(c, x0, y0, x1, y1, m.t, m.b);
  switch (slot) {
    case 'shield': { const x = 35, y = 42; c.beginPath(); c.moveTo(x - 30, y - 34); c.lineTo(x + 30, y - 34); c.lineTo(x + 28, y + 6); c.quadraticCurveTo(x + 20, y + 32, x, y + 40); c.quadraticCurveTo(x - 20, y + 32, x - 28, y + 6); c.closePath(); fs(c, r === 0 ? '#8a5a2a' : g(5, 5, 60, 80)); c.lineWidth = 5; c.strokeStyle = r === 0 ? '#6f7278' : m.t; c.stroke(); break; }
    case 'helm': c.beginPath(); c.moveTo(10, 48); c.quadraticCurveTo(6, 8, 32, 8); c.quadraticCurveTo(58, 8, 54, 48); c.lineTo(44, 48); c.lineTo(44, 30); c.lineTo(20, 30); c.lineTo(20, 48); c.closePath(); fs(c, g(10, 8, 54, 48)); break;
    case 'chest': c.beginPath(); c.moveTo(8, 16); c.lineTo(22, 8); c.quadraticCurveTo(32, 16, 42, 8); c.lineTo(56, 16); c.lineTo(50, 30); c.lineTo(48, 56); c.lineTo(16, 56); c.lineTo(14, 30); c.closePath(); fs(c, g(8, 8, 56, 56)); break;
    case 'gloves': c.beginPath(); c.moveTo(18, 56); c.lineTo(16, 30); c.quadraticCurveTo(14, 12, 24, 12); c.lineTo(44, 12); c.quadraticCurveTo(52, 16, 48, 30); c.lineTo(46, 56); c.closePath(); fs(c, g(16, 12, 48, 56)); break;
    case 'boots': c.beginPath(); c.moveTo(18, 8); c.lineTo(38, 8); c.lineTo(38, 38); c.lineTo(56, 44); c.lineTo(56, 56); c.lineTo(14, 56); c.lineTo(16, 40); c.closePath(); fs(c, g(14, 8, 56, 56)); break;
  }
}

const skillCache = {};
const ICON_ALIAS = { cleave: 'strike', frenzy: 'strike', zeal: 'strike', jab: 'charge', leap: 'charge', bash: 'charge', blink: 'charge', skin: 'guard', evade: 'guard', eshield: 'guard', armor: 'guard',
  shot: 'axe', multi: 'axe', frost: 'axe', fire: 'flame', spear: 'axe', hammer: 'axe', bolt: 'flame', fireball: 'flame', meteor: 'flame', firewall: 'flame', holyfire: 'flame', sanct: 'slam', cloud: 'slam',
  nova: 'whirl', prison: 'whirl', chain: 'charge', javelin: 'charge', fist: 'slam', inner: 'cry', weaken: 'cry', might: 'cry', light: 'cry', drain: 'cry', corpse: 'slam', skel: 'guard' };
export function skillIcon(id, color) {
  if (skillCache[id]) return skillCache[id];
  const art = ART()[`ico_${id}`];
  if (art) return (skillCache[id] = art);
  const shape = ICON_ALIAS[id] || id;
  const cv = document.createElement('canvas'); cv.width = cv.height = 72;
  const c = cv.getContext('2d'); c.lineJoin = 'round'; c.lineCap = 'round';
  const bg = c.createRadialGradient(36, 30, 4, 36, 36, 50); bg.addColorStop(0, shade(color, 0.7)); bg.addColorStop(1, '#120c0a');
  c.fillStyle = bg; c.fillRect(0, 0, 72, 72);
  c.strokeStyle = color; c.fillStyle = color; c.lineWidth = 5;
  switch (shape) {
    case 'strike': c.beginPath(); c.arc(20, 56, 40, -1.4, -0.1); c.stroke(); c.lineWidth = 2; c.beginPath(); c.arc(20, 56, 32, -1.2, -0.2); c.stroke(); break;
    case 'whirl': for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(36, 36, 10 + i * 9, i, i + 3.6); c.stroke(); } break;
    case 'axe': c.save(); c.translate(36, 36); c.rotate(0.6); c.beginPath(); c.moveTo(-2, -24); c.lineTo(-2, 26); c.stroke(); c.beginPath(); c.moveTo(0, -24); c.quadraticCurveTo(24, -28, 20, 0); c.quadraticCurveTo(10, -8, 0, -6); c.fill(); c.restore(); break;
    case 'slam': c.beginPath(); c.moveTo(6, 54); c.lineTo(66, 54); c.stroke(); for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(16 + i * 14, 50); c.lineTo(22 + i * 14, 24 + (i % 2) * 10); c.lineTo(28 + i * 14, 50); c.fill(); } break;
    case 'cry': c.beginPath(); c.arc(26, 36, 10, 0, 7); c.fill(); for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(30, 36, 18 + i * 9, -0.8, 0.8); c.stroke(); } break;
    case 'charge': for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(10 + i * 16, 18); c.lineTo(28 + i * 16, 36); c.lineTo(10 + i * 16, 54); c.stroke(); } break;
    case 'flame': c.beginPath(); c.moveTo(36, 8); c.quadraticCurveTo(62, 34, 48, 58); c.quadraticCurveTo(36, 66, 24, 58); c.quadraticCurveTo(10, 34, 36, 8); c.fill(); c.fillStyle = '#ffe9a0'; c.beginPath(); c.arc(36, 48, 9, 0, 7); c.fill(); break;
    case 'guard': c.beginPath(); c.moveTo(14, 12); c.lineTo(58, 12); c.lineTo(56, 36); c.quadraticCurveTo(50, 56, 36, 62); c.quadraticCurveTo(22, 56, 16, 36); c.closePath(); c.stroke(); break;
  }
  return (skillCache[id] = cv.toDataURL());
}

// ---------- передний план: силуэты перед дорогой (руины, телеги, лодки, мосты…) ----------
export const FG_W = 4600, FG_H = 460;
function poly(c, pts) { c.beginPath(); c.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.closePath(); c.fill(); }
const PROPS = {
  cart(c, x, b, s, r) { // разбитая телега: кузов наклонён, одно колесо отвалилось
    c.save(); c.translate(x, b); c.rotate(-0.12);
    c.fillRect(-110 * s, -92 * s, 200 * s, 16 * s); c.fillRect(-110 * s, -128 * s, 10 * s, 40 * s); c.fillRect(80 * s, -128 * s, 10 * s, 40 * s);
    for (let k = 0; k < 6; k++) c.fillRect((-96 + k * 32) * s, -122 * s, 8 * s, 32 * s);
    c.fillRect(90 * s, -86 * s, 110 * s, 7 * s);
    c.lineWidth = 9 * s; c.beginPath(); c.arc(-60 * s, -40 * s, 40 * s, 0, 7); c.stroke();
    for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; c.fillRect(-60 * s, -42 * s, Math.cos(a) * 40 * s, 4 * s); c.save(); c.translate(-60 * s, -40 * s); c.rotate(a); c.fillRect(0, -2 * s, 40 * s, 4 * s); c.restore(); }
    c.restore();
    c.save(); c.translate(x + 120 * s, b - 6 * s); c.scale(1, 0.35); c.lineWidth = 9 * s; c.beginPath(); c.arc(0, 0, 40 * s, 0, 7); c.stroke(); c.restore();
  },
  crates(c, x, b, s, r) {
    c.fillRect(x - 70 * s, b - 64 * s, 66 * s, 64 * s); c.fillRect(x + 2 * s, b - 52 * s, 58 * s, 52 * s); c.fillRect(x - 40 * s, b - 120 * s, 56 * s, 56 * s);
    c.beginPath(); c.ellipse(x + 92 * s, b - 40 * s, 26 * s, 40 * s, 0, 0, 7); c.fill(); // бочка
    c.save(); c.globalCompositeOperation = 'destination-out'; c.lineWidth = 3 * s; c.beginPath();
    c.moveTo(x - 66 * s, b - 60 * s); c.lineTo(x - 8 * s, b - 4 * s); c.moveTo(x - 8 * s, b - 60 * s); c.lineTo(x - 66 * s, b - 4 * s); c.stroke(); c.restore();
  },
  boat(c, x, b, s, r) { // лодка, вытащенная на берег, на боку
    c.save(); c.translate(x, b); c.rotate(0.08);
    c.beginPath(); c.moveTo(-150 * s, -60 * s); c.quadraticCurveTo(-40 * s, 10 * s, 150 * s, -46 * s); c.lineTo(160 * s, -78 * s); c.quadraticCurveTo(0, -40 * s, -160 * s, -96 * s); c.closePath(); c.fill();
    c.fillRect(-20 * s, -190 * s, 7 * s, 150 * s); // сломанная мачта
    c.restore();
    c.save(); c.translate(x + 150 * s, b - 4 * s); c.rotate(-0.5); c.fillRect(0, -4 * s, 120 * s, 6 * s); c.fillRect(110 * s, -14 * s, 26 * s, 26 * s); c.restore(); // весло
  },
  pier(c, x, b, s, r) { // гнилые мостки на сваях
    for (let k = 0; k < 5; k++) c.fillRect(x + (-160 + k * 80) * s, b - (110 + (k % 2) * 30) * s, 12 * s, (110 + (k % 2) * 30) * s);
    c.save(); c.translate(x, b - 100 * s); c.rotate(-0.05); c.fillRect(-180 * s, 0, 260 * s, 12 * s); c.restore();
    c.save(); c.translate(x + 100 * s, b - 92 * s); c.rotate(0.3); c.fillRect(0, 0, 90 * s, 10 * s); c.restore();
  },
  bridge(c, x, b, s, r) { // край разрушенного моста с перилами
    c.beginPath(); c.moveTo(x - 220 * s, b); c.lineTo(x - 220 * s, b - 150 * s); c.lineTo(x + 40 * s, b - 150 * s); c.lineTo(x + 70 * s, b - 135 * s); c.lineTo(x + 20 * s, b - 128 * s); c.lineTo(x - 40 * s, b - 120 * s); c.quadraticCurveTo(x - 110 * s, b - 70 * s, x - 120 * s, b); c.fill();
    for (let k = 0; k < 6; k++) c.fillRect(x + (-210 + k * 46) * s, b - 196 * s, 7 * s, 48 * s);
    c.fillRect(x - 214 * s, b - 200 * s, 230 * s, 8 * s);
  },
  ruin(c, x, b, s, r) { // обломок стены с аркой
    poly(c, [x - 120 * s, b, x - 120 * s, b - 230 * s, x - 90 * s, b - 250 * s, x - 70 * s, b - 214 * s, x - 30 * s, b - 236 * s, x + 10 * s, b - 190 * s, x + 60 * s, b - 160 * s, x + 90 * s, b - 120 * s, x + 110 * s, b]);
    c.save(); c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.moveTo(x - 70 * s, b); c.lineTo(x - 70 * s, b - 110 * s); c.arc(x - 30 * s, b - 110 * s, 40 * s, Math.PI, 0); c.lineTo(x + 10 * s, b); c.fill(); c.restore();
    for (let k = 0; k < 4; k++) c.fillRect(x + (120 + k * 26) * s, b - (14 + (k % 2) * 10) * s, 22 * s, (14 + (k % 2) * 10) * s);
  },
  column(c, x, b, s, r) {
    c.fillRect(x - 26 * s, b - 200 * s, 52 * s, 200 * s); c.fillRect(x - 36 * s, b - 22 * s, 72 * s, 22 * s);
    poly(c, [x - 30 * s, b - 200 * s, x - 10 * s, b - 228 * s, x + 6 * s, b - 206 * s, x + 30 * s, b - 236 * s, x + 30 * s, b - 200 * s]);
    c.save(); c.translate(x + 110 * s, b - 14 * s); c.rotate(0.06); c.fillRect(-80 * s, -26 * s, 160 * s, 40 * s); c.restore();
  },
  stump(c, x, b, s, r) { // повалённое дерево и пень
    poly(c, [x - 40 * s, b, x - 34 * s, b - 70 * s, x - 20 * s, b - 82 * s, x - 4 * s, b - 66 * s, x + 12 * s, b - 86 * s, x + 30 * s, b - 64 * s, x + 40 * s, b]);
    c.save(); c.translate(x + 60 * s, b - 22 * s); c.rotate(-0.04); c.fillRect(0, -22 * s, 240 * s, 42 * s); c.restore();
    c.lineWidth = 7 * s; c.beginPath(); c.moveTo(x + 180 * s, b - 40 * s); c.lineTo(x + 210 * s, b - 110 * s); c.lineTo(x + 240 * s, b - 130 * s); c.moveTo(x + 210 * s, b - 110 * s); c.lineTo(x + 196 * s, b - 150 * s); c.stroke();
  },
  deadtree(c, x, b, s, r) {
    c.lineWidth = 22 * s; c.beginPath(); c.moveTo(x, b); c.quadraticCurveTo(x - 10 * s, b - 150 * s, x + 20 * s, b - 280 * s); c.stroke();
    c.lineWidth = 9 * s; c.beginPath(); c.moveTo(x - 4 * s, b - 160 * s); c.quadraticCurveTo(x - 70 * s, b - 200 * s, x - 110 * s, b - 190 * s); c.moveTo(x + 10 * s, b - 220 * s); c.quadraticCurveTo(x + 70 * s, b - 250 * s, x + 100 * s, b - 300 * s); c.moveTo(x + 18 * s, b - 270 * s); c.lineTo(x - 20 * s, b - 320 * s); c.stroke();
  },
  rocks(c, x, b, s, r) {
    poly(c, [x - 130 * s, b, x - 110 * s, b - 90 * s, x - 60 * s, b - 140 * s, x - 10 * s, b - 120 * s, x + 20 * s, b - 60 * s, x + 70 * s, b - 80 * s, x + 120 * s, b - 30 * s, x + 140 * s, b]);
  },
  cairn(c, x, b, s, r) { // курган с копьём и рваным стягом
    for (let k = 0; k < 5; k++) { c.beginPath(); c.ellipse(x + (k % 2 ? 10 : -6) * s, b - (14 + k * 24) * s, (46 - k * 7) * s, 15 * s, 0, 0, 7); c.fill(); }
    c.fillRect(x + 20 * s, b - 260 * s, 6 * s, 220 * s);
    poly(c, [x + 26 * s, b - 250 * s, x + 96 * s, b - 236 * s, x + 76 * s, b - 214 * s, x + 98 * s, b - 196 * s, x + 26 * s, b - 200 * s]);
  },
  graves(c, x, b, s, r) {
    [[-110, 70, -0.1], [-30, 96, 0.05], [50, 60, 0.18], [120, 80, -0.05]].forEach(([dx, hh, a]) => { c.save(); c.translate(x + dx * s, b); c.rotate(a); c.beginPath(); c.moveTo(-18 * s, 0); c.lineTo(-18 * s, -hh * s + 18 * s); c.arc(0, -hh * s + 18 * s, 18 * s, Math.PI, 0); c.lineTo(18 * s, 0); c.fill(); c.restore(); });
    c.fillRect(x - 160 * s, b - 120 * s, 6 * s, 120 * s); c.fillRect(x - 176 * s, b - 96 * s, 38 * s, 6 * s);
  },
  fence(c, x, b, s, r) { // кованая ограда, местами погнутая
    c.fillRect(x - 180 * s, b - 110 * s, 360 * s, 6 * s); c.fillRect(x - 180 * s, b - 40 * s, 360 * s, 6 * s);
    for (let k = 0; k < 13; k++) { const px = x + (-174 + k * 29) * s, a = (k === 7 || k === 8) ? 0.3 : 0; c.save(); c.translate(px, b); c.rotate(a); c.fillRect(-3 * s, -150 * s, 6 * s, 150 * s); poly(c, [-8 * s, -150 * s, 0, -172 * s, 8 * s, -150 * s]); c.restore(); }
  },
  statue(c, x, b, s, r) { // обезглавленная статуя на постаменте
    c.fillRect(x - 50 * s, b - 70 * s, 100 * s, 70 * s); c.fillRect(x - 60 * s, b - 80 * s, 120 * s, 14 * s);
    poly(c, [x - 30 * s, b - 80 * s, x - 36 * s, b - 200 * s, x - 56 * s, b - 230 * s, x - 20 * s, b - 250 * s, x + 24 * s, b - 246 * s, x + 50 * s, b - 214 * s, x + 30 * s, b - 196 * s, x + 30 * s, b - 80 * s]);
    c.fillRect(x + 44 * s, b - 300 * s, 8 * s, 110 * s);
  },
  spikes(c, x, b, s, r) { // кристаллы или сталагмиты
    [[-90, 120, 30], [-40, 200, 36], [10, 140, 28], [60, 230, 40], [110, 110, 26]].forEach(([dx, hh, w]) => poly(c, [x + (dx - w / 2) * s, b, x + (dx + 4) * s, b - hh * s, x + (dx + w / 2) * s, b]));
  },
  minecart(c, x, b, s, r) {
    c.fillRect(x - 200 * s, b - 10 * s, 400 * s, 6 * s);
    for (let k = 0; k < 9; k++) c.fillRect(x + (-190 + k * 46) * s, b - 8 * s, 16 * s, 8 * s);
    poly(c, [x - 70 * s, b - 90 * s, x + 70 * s, b - 90 * s, x + 56 * s, b - 24 * s, x - 56 * s, b - 24 * s]);
    c.beginPath(); c.arc(x - 34 * s, b - 22 * s, 14 * s, 0, 7); c.arc(x + 34 * s, b - 22 * s, 14 * s, 0, 7); c.fill();
    c.fillRect(x + 140 * s, b - 240 * s, 18 * s, 240 * s); c.fillRect(x + 100 * s, b - 250 * s, 120 * s, 16 * s);
  },
  spears(c, x, b, s, r) { // воткнутые копья и мечи
    [[-60, -0.2, 200], [-20, 0.1, 170], [30, -0.05, 220], [80, 0.25, 150]].forEach(([dx, a, hh]) => { c.save(); c.translate(x + dx * s, b); c.rotate(a); c.fillRect(-3 * s, -hh * s, 6 * s, hh * s); poly(c, [-8 * s, -hh * s, 0, -(hh + 26) * s, 8 * s, -hh * s]); c.restore(); });
    c.beginPath(); c.ellipse(x + 10 * s, b - 6 * s, 90 * s, 12 * s, 0, 0, 7); c.fill();
  },
};
const FG_SETS = {
  forest: ['cart', 'crates', 'stump', 'ruin', 'deadtree', 'fence'],
  swamp: ['boat', 'pier', 'deadtree', 'crates', 'stump', 'boat'],
  mountains: ['rocks', 'cart', 'bridge', 'cairn', 'ruin', 'rocks'],
  ash: ['column', 'spears', 'deadtree', 'ruin', 'cart', 'rocks'],
  edge: ['statue', 'graves', 'fence', 'column', 'spikes', 'ruin'],
  cave: ['spikes', 'minecart', 'rocks', 'crates', 'spikes'],
};
export function fgTexture(scene, key, B, kind) {
  mk(scene, key, FG_W, FG_H, (c, w, h) => {
    const rnd = mulberry(key.length * 977 + key.charCodeAt(3) * 31 + (kind === 'cave' ? 5 : 0));
    const list = FG_SETS[kind === 'cave' ? 'cave' : B.id] || FG_SETS.forest;
    const sil = kind === 'cave' ? '#07060a' : shade(B.trunk, 0.55), rim = '#' + (B.haze >>> 0).toString(16).padStart(6, '0');
    const n = 3, slot = w / n;
    // растровые предметы переднего плана (Flux): fg_<край>_<i>, затемнённые как силуэты с лёгким цветом
    const setId = kind === 'cave' ? 'cave' : B.id;
    const rast = [0, 1, 2, 3].map((i) => `fg_${setId}_${i}`).filter((k) => scene.textures.exists(k));
    if (rast.length) {
      for (let k = 0; k < n; k++) {
        const src = scene.textures.get(rast[Math.floor(rnd() * rast.length)]).getSourceImage();
        const hh = (230 + rnd() * 120), ww = src.width * hh / src.height;
        const x = slot * k + slot * (0.25 + rnd() * 0.5) - ww / 2;
        const flip = rnd() < 0.5;
        c.save(); c.filter = setId === 'clouds' ? 'blur(1px) brightness(0.97)' : 'blur(1.2px) brightness(0.42) saturate(0.75)'; // облака переднего плана остаются белыми
        if (flip) { c.translate(x + ww, 0); c.scale(-1, 1); c.drawImage(src, 0, h - hh + 6, ww, hh); } else c.drawImage(src, x, h - hh + 6, ww, hh);
        c.restore();
      }
      return;
    }
    for (let k = 0; k < n; k++) {
      const name = list[Math.floor(rnd() * list.length)];
      const x = slot * k + slot * (0.3 + rnd() * 0.4), s = 1.4 + rnd() * 0.45, base = h - 4;
      // мягкая подсветка контура цветом неба, затем силуэт
      c.save(); c.fillStyle = rim; c.strokeStyle = rim; c.globalAlpha = 0.35; c.filter = 'blur(3px)'; c.translate(0, -3); PROPS[name](c, x, base, s, rnd); c.restore();
      c.save(); c.fillStyle = sil; c.strokeStyle = sil; PROPS[name](c, x, base, s, rnd); c.restore();
      // земля под предметом
      c.fillStyle = sil; c.beginPath(); c.ellipse(x, h, 260 * s, 26, 0, Math.PI, 0); c.fill();
    }
  });
}
