// Звук без файлов: мягкие эффекты и генеративная музыка на WebAudio.
// Эффекты тихие, с фильтрами и ограничением частоты, чтобы не утомлять.

let ctx = null, master, sfxBus, musBus, musMaster, verb, enabled = true, musicOn = true;
const last = {};

export function audioInit() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
  master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
  sfxBus = ctx.createGain(); sfxBus.gain.value = 0.32;
  musBus = ctx.createGain(); musBus.gain.value = 0.1; // музыка вдвое тише прежнего
  musMaster = ctx.createGain(); musMaster.gain.value = 1; musMaster.connect(master);
  verb = ctx.createConvolver(); verb.buffer = impulse(2.4);
  const vg = ctx.createGain(); vg.gain.value = 0.35; verb.connect(vg); vg.connect(master);
  fetch('music/index.json').then((r) => r.json()).then((l) => { FM.list = l; const c = FM.cur; if (c && !l.includes(c)) { FM.bad[c] = 1; synthLevel(true); } }).catch(() => { FM.list = []; synthLevel(true); });
  FM.bus = ctx.createGain(); FM.bus.gain.value = 1; FM.bus.connect(musMaster);
  sfxBus.connect(master); musBus.connect(musMaster); musBus.connect(verb); sfxBus.connect(verb);
  try { enabled = localStorage.getItem('asheron-sound') !== 'off'; musicOn = localStorage.getItem('asheron-music') !== 'off'; } catch (e) { /* нет */ }
  sfxBus.gain.value = enabled ? 0.32 : 0; musMaster.gain.value = musicOn ? 1 : 0;
  startMusic();
}
// звук запрещён браузером до первого нажатия?
export const audioBlocked = () => !!ctx && musicOn && ctx.state !== 'running';
// первое нажатие: будим звук и запускаем дорожку, которую браузер не пустил
export function unlockAudio() {
  audioInit(); if (!ctx) return;
  if (ctx.state !== 'running') ctx.resume();
  const el = FM.cur && FM.el[FM.cur];
  if (el?.paused) el.play().then(() => synthLevel(false)).catch(() => {});
}
// ---------- записанные звуки (ElevenLabs): dist/sfx/<группа>_<n>.mp3, список в sfx/index.json ----------
const SF = { n: {}, buf: {} };
export function loadSfx() {
  if (SF.on || !ctx) return; SF.on = true;
  fetch('sfx/index.json').then((r) => r.json()).then((idx) => {
    SF.n = idx;
    for (const [g, n] of Object.entries(idx)) for (let i = 1; i <= n; i++) {
      fetch(`sfx/${g}_${i}.mp3`).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b)).then((buf) => { SF.buf[`${g}_${i}`] = buf; }).catch(() => {});
    }
  }).catch(() => {});
}
// сыграть файл; вариант i (1..n) или случайный. Возвращает false, если файла нет — тогда звучит синтез
export function playFx(g, i, vol = 1) {
  if (!ctx || !enabled) return false;
  const n = SF.n[g]; if (!n) return false;
  const k = `${g}_${i ? ((i - 1) % n) + 1 : 1 + Math.floor(Math.random() * n)}`, buf = SF.buf[k];
  if (!buf) return false;
  const src = ctx.createBufferSource(), gn = ctx.createGain();
  src.buffer = buf; src.playbackRate.value = 0.95 + Math.random() * 0.1; gn.gain.value = vol * 1.6; src.connect(gn); gn.connect(sfxBus); src.start();
  return true;
}
export function toggleSound() {
  enabled = !enabled;
  try { localStorage.setItem('asheron-sound', enabled ? 'on' : 'off'); } catch (e) { /* нет */ }
  if (sfxBus) sfxBus.gain.setTargetAtTime(enabled ? 0.32 : 0, ctx.currentTime, 0.1);
  return enabled;
}
export const soundOn = () => enabled;
// Голос героя без слов: боль — при потере 20% здоровья за 2 с (не чаще раза в 8 с), радость — крит или эпическая вещь (не чаще раза в 15 с)
const FEMALE = { amazon: 1, sorceress: 1, oracle: 1, tidecaller: 1 };
const VO = { pain: -99, joy: -99 };
export function heroVoice(kind, cls) {
  if (!ctx || !enabled) return;
  const t = ctx.currentTime, gap = kind === 'pain' ? 8 : 15;
  if (t - VO[kind] < gap) return;
  if (playFx(`${kind}_${FEMALE[cls] ? 'f' : 'm'}`, 0, 0.9)) VO[kind] = t;
}
export function bossRoar(boss, v) { if (ok('roar', 2.5)) playFx("roar", v, 1); }
// музыка включается и выключается отдельно от звуков
export function toggleMusic() {
  musicOn = !musicOn;
  try { localStorage.setItem('asheron-music', musicOn ? 'on' : 'off'); } catch (e) { /* нет */ }
  if (musMaster) { musMaster.gain.setTargetAtTime(musicOn ? 1 : 0, ctx.currentTime, 0.2); musBus.gain.setTargetAtTime(musicOn && !FM.live ? 0.1 : 0, ctx.currentTime, 0.2); }
  return musicOn;
}
export const musicOnNow = () => musicOn;

function impulse(sec) {
  const n = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3); }
  return b;
}
let noiseBuf = null;
function noise() {
  if (!noiseBuf) { const n = ctx.sampleRate; noiseBuf = ctx.createBuffer(1, n, n); const d = noiseBuf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; }
  const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; return s;
}
function env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
function tone(type, f0, f1, t, a, peak, d, dest = sfxBus, filt) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + a + d);
  env(g, t, a, peak, d);
  let node = o;
  if (filt) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = filt; o.connect(f); node = f; }
  node.connect(g); g.connect(dest); o.start(t); o.stop(t + a + d + 0.05);
}
function hiss(type, freq, q, t, a, peak, d, sweep, dest = sfxBus) {
  const s = noise(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
  if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, t + a + d);
  env(g, t, a, peak, d);
  s.connect(f); f.connect(g); g.connect(dest); s.start(t, Math.random()); s.stop(t + a + d + 0.05);
}
const ok = (k, gap = 0.06) => { if (!ctx || !enabled) return false; const t = ctx.currentTime; if (last[k] && t - last[k] < gap) return false; last[k] = t; return true; };
const r = (a, b) => a + Math.random() * (b - a);

// ---------- эффекты ----------
export const sfx = {
  hit(crit) {
    if (!ok('hit', 0.07)) return; const t = ctx.currentTime;
    tone('sine', r(150, 190), 55, t, 0.004, crit ? 0.5 : 0.32, 0.12, sfxBus, 900);
    hiss('bandpass', r(900, 1400), 1.2, t, 0.002, crit ? 0.22 : 0.13, 0.07);
  },
  swing() { if (!ok('swing', 0.12)) return; const t = ctx.currentTime; hiss('bandpass', 500, 2, t, 0.05, 0.1, 0.12, 2200); },
  shoot() { if (!ok('shoot', 0.08)) return; const t = ctx.currentTime; hiss('highpass', 2500, 1, t, 0.003, 0.08, 0.09, 6000); tone('triangle', 520, 300, t, 0.002, 0.05, 0.06); },
  hurt() { if (!ok('hurt', 0.2)) return; const t = ctx.currentTime; tone('sine', 110, 60, t, 0.005, 0.38, 0.18, sfxBus, 500); hiss('lowpass', 600, 0.7, t, 0.004, 0.12, 0.1); },
  kill() { if (!ok('kill', 0.1)) return; const t = ctx.currentTime; tone('sine', 90, 40, t, 0.005, 0.3, 0.25, sfxBus, 400); },
  gold() { if (!ok('gold', 0.09)) return; const t = ctx.currentTime; tone('sine', 1320, 0, t, 0.003, 0.06, 0.12); tone('sine', 1760, 0, t + 0.06, 0.003, 0.05, 0.16); },
  item(rar = 0) { if (!ok('item', 0.15)) return; const t = ctx.currentTime; [523, 659, 784, 1047].slice(0, 2 + Math.min(2, rar)).forEach((f, i) => tone('triangle', f, 0, t + i * 0.07, 0.005, 0.07, 0.3)); },
  level() { const t = ctx.currentTime; if (!ok('lvl', 0.5)) return; [392, 523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, 0, t + i * 0.09, 0.01, 0.1, 0.5)); },
  horn() { if (!ok('horn', 1)) return; const t = ctx.currentTime; tone('sawtooth', 98, 0, t, 0.25, 0.12, 1.6, sfxBus, 700); tone('sawtooth', 147, 0, t + 0.05, 0.25, 0.08, 1.5, sfxBus, 700); },
  ui() { if (!ok('ui', 0.05)) return; tone('sine', 660, 0, ctx.currentTime, 0.003, 0.04, 0.06); },
  // магия по стихиям
  magic(el) {
    if (!ok('m_' + el, 0.1)) return; const t = ctx.currentTime;
    switch (el) {
      case 'fire': hiss('lowpass', 400, 0.8, t, 0.04, 0.2, 0.35, 2400); tone('sawtooth', 90, 140, t, 0.03, 0.05, 0.3, sfxBus, 600); break;
      case 'cold': [1568, 2093, 2637].forEach((f, i) => tone('sine', f, f * 0.98, t + i * 0.03, 0.01, 0.035, 0.45)); hiss('highpass', 5000, 0.5, t, 0.02, 0.04, 0.3); break;
      case 'lightning': hiss('bandpass', 3000, 0.6, t, 0.002, 0.18, 0.12, 800); tone('square', 120, 60, t, 0.002, 0.04, 0.12, sfxBus, 1500); break;
      case 'holy': [523, 784, 1047].forEach((f) => tone('sine', f, 0, t, 0.04, 0.05, 0.7)); break;
      case 'shadow': tone('sine', 220, 110, t, 0.05, 0.1, 0.4, sfxBus, 700); hiss('bandpass', 300, 3, t, 0.08, 0.06, 0.35, 120); break;
      case 'poison': hiss('bandpass', 700, 4, t, 0.05, 0.07, 0.4, 300); tone('sine', 180, 160, t, 0.04, 0.05, 0.3); break;
      default: sfx.swing();
    }
  },
};

const ELEMENT = {
  fireball: 'fire', bolt: 'fire', fire: 'fire', meteor: 'fire', firewall: 'fire', holyfire: 'fire', slam: 'fire',
  nova: 'cold', frost: 'cold',
  chain: 'lightning', javelin: 'lightning', fist: 'lightning', blink: 'lightning',
  light: 'holy', might: 'holy', sanct: 'holy', hammer: 'holy', cry: 'holy', skin: 'holy', eshield: 'holy', evade: 'holy', inner: 'holy',
  weaken: 'shadow', drain: 'shadow', skel: 'shadow', prison: 'shadow', armor: 'shadow', corpse: 'shadow', spear: 'shadow',
  cloud: 'poison',
  bell: 'holy', doom: 'shadow', prophecy: 'shadow', thread: 'holy', charm: 'shadow', incense: 'holy', foresee: 'holy', still: 'holy', mark: 'holy', trance: 'holy',
  spray: 'cold', crabs: 'cold', elemental: 'cold', tentacles: 'cold', seahorse: 'cold', flood: 'cold', storm: 'lightning', song: 'holy',
};
// у каждого умения свой записанный звук: [группа, вариант]
const SKILL_FX = {
  bolt: ['fire', 1], fire: ['fire', 2], fireball: ['fire', 3], firewall: ['fire', 4], holyfire: ['holy', 3], meteor: ['meteor', 1],
  frost: ['ice', 1], nova: ['ice', 2],
  chain: ['lightning', 1], javelin: ['lightning', 2], fist: ['lightning', 3],
  hammer: ['holy', 1], light: ['holy', 2], sanct: ['holy', 3], might: ['holy', 4], zeal: ['holy', 4],
  spear: ['bone', 1], skel: ['bone', 2], armor: ['bone', 3], prison: ['bone', 3], weaken: ['bone', 4], drain: ['bone', 4],
  cloud: ['poison', 1], corpse: ['poison', 2],
  cleave: ['melee', 1], whirl: ['melee', 2], axe: ['melee', 2], jab: ['melee', 3], bash: ['melee', 4], slam: ['meteor', 1],
  shot: ['bow', 1], multi: ['bow', 2],
  cry: ['warcry', 1], frenzy: ['warcry', 1],
  skin: ['shield', 1], evade: ['shield', 2], inner: ['shield', 2], eshield: ['shield', 3],
  leap: ['dash', 1], blink: ['dash', 2],
  // оракул
  bell: ['bell', 1], doom: ['bell', 1], prophecy: ['bell', 1], thread: ['holy', 2], charm: ['holy', 4], incense: ['holy', 1], foresee: ['shield', 2], still: ['holy', 3],
  // дервиш
  reap: ['melee', 1], spin: ['melee', 2], flurry: ['melee', 3], dash: ['sand', 1], double: ['sand', 1], simoom: ['sand', 1], mark: ['holy', 1], trance: ['shield', 1],
  // зовущая прилив
  spray: ['water', 1], crabs: ['water', 2], elemental: ['water', 1], tentacles: ['water', 2], seahorse: ['water', 1], flood: ['water', 2], storm: ['lightning', 3], song: ['holy', 2],
};
export function castSound(id, def) {
  const f = SKILL_FX[id];
  if (f && ok('cast_' + id, 0.12) && playFx(f[0], f[1], 0.8)) return;
  if (def.tex === 'fx_arrow') return sfx.shoot();
  const el = ELEMENT[id];
  if (el) sfx.magic(el); else sfx.swing();
}

// ---------- музыка ----------
// Лады и тембры краёв. Мелодии собираются из лада случайно — своя музыка, без цитат.
const NOTE = (m) => 440 * Math.pow(2, (m - 69) / 12);
const MODES = { dorian: [0, 2, 3, 5, 7, 9, 10], phrygian: [0, 1, 3, 5, 7, 8, 10], aeolian: [0, 2, 3, 5, 7, 8, 10], phrygdom: [0, 1, 4, 5, 7, 8, 10], locrian: [0, 1, 3, 5, 6, 8, 10], lydian: [0, 2, 4, 6, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 11] };
const THEMES = [
  { root: 50, mode: 'dorian', bpm: 72, pad: 'triangle', lead: 'triangle', cut: 1400 },
  { root: 52, mode: 'phrygian', bpm: 60, pad: 'sawtooth', lead: 'sine', cut: 700 },
  { root: 57, mode: 'aeolian', bpm: 64, pad: 'sine', lead: 'sine', cut: 2600 },
  { root: 49, mode: 'phrygdom', bpm: 76, pad: 'sawtooth', lead: 'triangle', cut: 900 },
  { root: 47, mode: 'locrian', bpm: 56, pad: 'sawtooth', lead: 'sine', cut: 800 },
];
const VILLAGE = { root: 55, mode: 'lydian', bpm: 66, pad: 'triangle', lead: 'sine', cut: 1800 };
// Голос эпической темы по классу
const CLASS_LEAD = {
  barbarian: { wave: 'sawtooth', cut: 1600, oct: 0 }, amazon: { wave: 'triangle', cut: 3000, oct: 12 },
  sorceress: { wave: 'square', cut: 2200, oct: 12 }, paladin: { wave: 'sawtooth', cut: 2400, oct: 12 }, necromancer: { wave: 'square', cut: 900, oct: 0 }, oracle: { wave: 'sine', cut: 3000, oct: 12 }, dervish: { wave: 'sawtooth', cut: 1800, oct: 0 }, tidecaller: { wave: 'triangle', cut: 2600, oct: 12 },
};

const M = { theme: THEMES[0], battle: false, cls: 'barbarian', step: 0, next: 0, iv: null, chord: 0, mel: [], gainA: null, gainB: null };

function startMusic() {
  M.gainA = ctx.createGain(); M.gainA.gain.value = 1; M.gainA.connect(musBus);
  M.gainB = ctx.createGain(); M.gainB.gain.value = 0; M.gainB.connect(musBus);
  M.next = ctx.currentTime + 0.2;
  M.iv = setInterval(schedule, 100);
}
// ---- музыка из файлов (Suno): music/<имя>.mp3, плавная смена; если файла нет — играет синтезатор ----
const TRACK = ['forest', 'swamp', 'mountains', 'ash', 'edge'];
const FM = { el: {}, g: {}, bad: {}, cur: null, live: false, bus: null };
function fileTrack(name) {
  if (FM.el[name] || FM.bad[name]) return FM.el[name];
  if (FM.list && !FM.list.includes(name)) { FM.bad[name] = 1; return null; }
  const el = new Audio(); el.loop = true; el.preload = 'auto'; el.src = `music/${name}.mp3`;
  const g = ctx.createGain(); g.gain.value = 0;
  try { ctx.createMediaElementSource(el).connect(g); } catch (e) { FM.bad[name] = 1; return null; }
  g.connect(FM.bus);
  el.addEventListener('error', () => { FM.bad[name] = 1; delete FM.el[name]; if (FM.cur === name) synthLevel(true); });
  FM.el[name] = el; FM.g[name] = g;
  return el;
}
function synthLevel(on) { musBus.gain.setTargetAtTime(on && musicOn ? 0.1 : 0, ctx.currentTime, 0.8); FM.live = !on; }
function playFile(name) {
  if (name === FM.cur) return;
  const t = ctx.currentTime, prev = FM.cur;
  FM.cur = name;
  if (prev && FM.el[prev]) { FM.g[prev].gain.setTargetAtTime(0, t, 0.9); const pe = FM.el[prev]; setTimeout(() => { if (FM.cur !== prev) pe.pause(); }, 4000); }
  const el = fileTrack(name);
  if (!el) { synthLevel(name !== 'menu'); return; }
  FM.g[name].gain.setTargetAtTime(name === 'battle' ? 0.28 : 0.22, t, name === 'battle' ? 0.5 : 1.4);
  el.play().then(() => synthLevel(false)).catch((e) => synthLevel(e?.name !== 'NotAllowedError')); // запрет автозапуска — ждём нажатия, а не включаем синтезатор
}
// боевая тема (игра включает её при здоровье ≤30% в бою) держится ещё 4 с после
const BATTLE_TAIL = 4;
export function setMusic({ biome, village, battle, cls, menu }) {
  if (!ctx) return;
  if (menu) { playFile(FM.list?.includes('menu') ? 'menu' : 'edge'); return; } // своей темы меню пока нет — звучит «Край мира»
  const now = ctx.currentTime;
  if (battle) M.lastFight = now;
  let want = M.fileBattle || false;
  if (battle && !want) { want = true; M.battleAt = now; }
  if (!battle && want && now - (M.lastFight || 0) > BATTLE_TAIL) want = false;
  M.fileBattle = want;
  battle = want;
  playFile(battle ? 'battle' : village ? 'village' : TRACK[biome] || TRACK[0]);
  const th = village ? VILLAGE : THEMES[biome] || THEMES[0];
  if (th !== M.theme) { M.theme = th; M.mel = []; M.sec = null; }
  if (cls) M.cls = cls;
  if (battle !== M.battle) {
    M.battle = battle;
    const t = ctx.currentTime;
    M.gainA.gain.setTargetAtTime(battle ? 0 : 1, t, 1.2);
    M.gainB.gain.setTargetAtTime(battle ? 1 : 0, t, 0.8);
    M.step = 0;
  }
}

function scale(th, deg, oct = 0) {
  const m = MODES[th.mode], n = m.length;
  const o = Math.floor(deg / n), i = ((deg % n) + n) % n;
  return th.root + m[i] + 12 * (o + oct);
}
// Мирная музыка собирается из частей по 8 тактов: каждая часть — свой приём, своя гармония,
// свой мотив и тембр. Так музыка не повторяется по кругу.
const PROGS = [[0, 5, 3, 4], [0, 3, 4, 0], [0, 6, 5, 4], [0, 2, 3, 4], [0, 4, 5, 3], [5, 3, 0, 4], [0, 0, 3, 5]];
const SECTIONS = ['arp', 'melody', 'drone', 'pulse', 'melody', 'arp', 'bells', 'rest'];
const LEADS = ['sine', 'triangle', 'square'];
const rnd = (a) => a[Math.floor(Math.random() * a.length)];
function newSection() {
  const th = M.theme;
  M.sec = {
    kind: M.sec?.kind === 'rest' ? rnd(SECTIONS.filter((k) => k !== 'rest')) : rnd(SECTIONS),
    prog: rnd(PROGS), shift: Math.random() < 0.25 ? rnd([-2, 2, 3, -3]) : 0,
    tempo: 0.88 + Math.random() * 0.24,
    lead: rnd(LEADS), cut: th.cut * (0.8 + Math.random() * 0.9),
    motif: Array.from({ length: 8 }, (_, i) => (Math.random() < (i % 2 ? 0.45 : 0.85) ? rnd([0, 1, 2, 4, 5, 7, -1, 3]) : null)),
    bars: 0,
  };
}
function schedule() {
  if (!ctx || !musicOn) return;
  if (FM.live) { M.next = ctx.currentTime + 0.2; return; }
  while (M.next < ctx.currentTime + 0.4) {
    if (M.battle) battleStep(M.next); else calmStep(M.next);
  }
}

function calmStep(t) {
  const th = M.theme, s = M.step++;
  if (!M.sec || (s % 8 === 0 && M.sec.bars >= 8)) newSection();
  const S = M.sec, beat = 60 / (th.bpm * S.tempo);
  if (s % 8 === 0) S.bars++;
  const bar = Math.floor(s / 8), chordDeg = S.prog[bar % S.prog.length];
  const sc = (deg, oct) => scale(th, deg, oct) + S.shift;
  const padTh = { pad: S.kind === 'drone' ? 'sine' : th.pad, cut: S.cut };
  if (S.kind !== 'rest' && s % 8 === 0) {
    [0, 2, 4].forEach((k) => padNote(sc(chordDeg + k, -1), t, beat * 8, padTh, M.gainA, S.kind === 'drone' ? 0.035 : 0.05));
    padNote(sc(chordDeg, -2), t, beat * 8, padTh, M.gainA, 0.06);
  }
  if (S.kind === 'arp' && Math.random() < 0.6) pluck(NOTE(sc(chordDeg + rnd([0, 2, 4, 7, 9]), 0)), t, beat * 1.6, S.lead, S.cut * 1.5, M.gainA, 0.045);
  if (S.kind === 'melody') { const m = S.motif[s % 8]; if (m !== null) pluck(NOTE(sc(chordDeg + m + (bar % 4 === 3 ? 2 : 0), 1)), t, beat * (s % 8 === 6 ? 2.4 : 1.4), S.lead, S.cut * 2, M.gainA, 0.04); }
  if (S.kind === 'drone' && s % 4 === 0 && Math.random() < 0.5) bell(NOTE(sc(chordDeg + rnd([0, 4, 7]), 1)), t, beat * 4, 0.03);
  if (S.kind === 'bells' && Math.random() < 0.35) bell(NOTE(sc(chordDeg + rnd([0, 2, 4, 6, 7]), 1)), t, beat * 3, 0.035);
  if (S.kind === 'pulse') {
    if (s % 4 === 0) softDrum(t, 0.25);
    if (s % 2 === 0) pluck(NOTE(sc(chordDeg, -1) + (s % 8 === 6 ? 7 : 0)), t, beat * 0.9, 'triangle', 600, M.gainA, 0.05);
    if (Math.random() < 0.3) pluck(NOTE(sc(chordDeg + rnd([2, 4, 7]), 0)), t, beat, S.lead, S.cut, M.gainA, 0.035);
  }
  if (S.kind === 'rest' && s % 8 === 0 && Math.random() < 0.6) bell(NOTE(sc(chordDeg + 4, 1)), t, beat * 6, 0.025);
  M.next += beat / 2;
}

// Боевая тема: несколько ритмов, гармоний и «проломов», мелодия класса меняется каждые 2 такта
const BATTLE_PROGS = [[0, 0, 5, 3, 0, 0, 4, 4], [0, 5, 3, 4, 0, 5, 6, 4], [0, 3, 0, 4, 0, 3, 5, 4], [0, 0, 6, 5, 0, 0, 4, 5]];
const BEATS = [(s) => s % 8 === 0 || s % 8 === 3 || s % 16 === 10, (s) => s % 4 === 0, (s) => s % 8 === 0 || s % 8 === 2 || s % 8 === 5, (s) => s % 16 === 0 || s % 16 === 6 || s % 16 === 8 || s % 16 === 11];
function battleStep(t) {
  const th = M.theme, s = M.step++;
  if (!M.bsec || s % 64 === 0) M.bsec = { prog: rnd(BATTLE_PROGS), beat: rnd(BEATS), bpm: rnd([120, 128, 136, 144]), brk: Math.random() < 0.2, octave: rnd([0, 0, 12]) };
  const B = M.bsec, e = 60 / B.bpm / 2;
  const bar = Math.floor(s / 16), chordDeg = B.prog[bar % 8];
  const L = CLASS_LEAD[M.cls] || CLASS_LEAD.barbarian;
  const root = scale(th, chordDeg, -2);
  const breakdown = B.brk && (s % 64) >= 48;
  if (!breakdown) { if (B.beat(s)) drum(t, 0.55); if (s % 8 === 4) snare(t); if (s % 2 === 1 && Math.random() < 0.3) hat(t); }
  else if (s % 16 === 0) drum(t, 0.7);
  if (!breakdown || s % 4 === 0) pluck(NOTE(root + (s % 4 === 3 ? 7 : s % 8 === 6 ? 12 : 0)), t, e * 0.9, 'sawtooth', 420, M.gainB, 0.08);
  if (s % 16 === 0) [0, 7, 12].forEach((k) => padNote(root + 12 + k, t, e * 16, { pad: 'sawtooth', cut: breakdown ? 600 : 900 }, M.gainB, 0.035));
  if (s % 32 === 0) M.mel = Array.from({ length: 16 }, (_, i) => (i % 2 && Math.random() < 0.6 ? null : chordDeg + rnd([0, 2, 4, 5, 4, 2, 7, 4, 9, 6])));
  const m = M.mel[(s % 32) >> 1];
  if (s % 2 === 0 && m !== null && m !== undefined && Math.random() < 0.85) pluck(NOTE(scale(th, m, 0) + L.oct + B.octave), t, e * 1.8, L.wave, L.cut, M.gainB, 0.05);
  M.next += e;
}
function bell(freq, t, dur, vol) {
  [1, 2.76, 5.4].forEach((h, i) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = freq * h; env(g, t, 0.004, vol / (1 + i * 2), dur / (1 + i)); o.connect(g); g.connect(M.gainA); o.start(t); o.stop(t + dur + 0.1); });
}
function softDrum(t, v) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'sine'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(70, t + 0.2);
  env(g, t, 0.004, v * 0.25, 0.25); o.connect(g); g.connect(M.gainA); o.start(t); o.stop(t + 0.3);
}
function hat(t) { hiss('highpass', 7000, 0.7, t, 0.001, 0.02, 0.05, null, M.gainB); }

function padNote(midi, t, dur, th, dest, vol) {
  const o = ctx.createOscillator(), o2 = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  o.type = o2.type = th.pad; o.frequency.value = NOTE(midi); o2.frequency.value = NOTE(midi) * 1.004;
  f.type = 'lowpass'; f.frequency.value = th.cut;
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + dur * 0.3); g.gain.linearRampToValueAtTime(0.0001, t + dur);
  o.connect(f); o2.connect(f); f.connect(g); g.connect(dest);
  o.start(t); o2.start(t); o.stop(t + dur + 0.1); o2.stop(t + dur + 0.1);
}
function pluck(freq, t, dur, wave, cut, dest, vol) {
  const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  o.type = wave; o.frequency.value = freq; f.type = 'lowpass'; f.frequency.setValueAtTime(cut, t); f.frequency.exponentialRampToValueAtTime(Math.max(200, cut * 0.3), t + dur);
  env(g, t, 0.008, vol, dur);
  o.connect(f); f.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05);
}
function drum(t, v) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'sine'; o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.25);
  env(g, t, 0.003, v * 0.5, 0.3); o.connect(g); g.connect(M.gainB); o.start(t); o.stop(t + 0.4);
  hiss('lowpass', 300, 0.7, t, 0.002, v * 0.12, 0.12, null, M.gainB);
}
function snare(t) { hiss('bandpass', 1800, 0.8, t, 0.002, 0.06, 0.14, 900, M.gainB); }
