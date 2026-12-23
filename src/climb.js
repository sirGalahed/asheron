// Столп Света: подъём по вертикальной дороге. Камера стоит на месте, дорога — полоса посередине экрана,
// слева и справа ограничена краями. Герой идёт вверх — мир прокручивается вниз; враги сыплются сверху.
// На вершине ждёт босс края.
import Phaser from 'phaser';
import { VIEW_H, VILLAGE_W, BIOMES, MONSTERS, CLIMB, SUB_BASE, biomeOf, bossX, inVillage, villageX } from './world.js';
import { H, bus, rnd, rint, pick } from './state.js';

const HALF = 250;           // полуширина дороги
const HERO_Y = 610;         // герой всегда на своём обычном месте на экране
const HEIGHT = 9000;        // высота Столпа в пикселях подъёма

export class Climb {
  constructor(scene) { this.g = scene; this.on = false; this.progress = 0; this.layers = []; this.spawnT = 2; this.buildEntrance(); }

  // вход на Столп — врата в деревне у её правого края
  buildEntrance() {
    const g = this.g, bi = this.bi(); if (bi < 0) return;
    const x = villageX(bi) + VILLAGE_W + 560, iy = 526; // правее статуи Судии
    const key = g.textures.exists('p_dungeon_4') ? 'p_dungeon_4' : 'p_up';
    const img = g.add.image(x, iy, key).setOrigin(0.5, 1).setDepth(iy - 220);
    if (g.textures.exists('p_dungeon_4')) img.setScale(300 / img.height);
    const name = 'Подъём на Столп Света  ▲';
    const label = g.add.text(x, iy - 330, name, { fontFamily: 'Georgia, serif', fontSize: '19px', color: '#cfefff', stroke: '#0a1020', strokeThickness: 5, align: 'center' }).setOrigin(0.5).setDepth(4000).setAlpha(0);
    this.entrance = { kind: 'portal', climb: true, x, iy, ay: 548, dir: 'up', name, img, label, lh: 330 };
    g.portals.push(this.entrance);
    // от врат вверх, за край экрана, бьёт столб из нестерпимо ярких разрядов
    textures(g);
    const top = -260, bot = iy - 150, h = bot - top;
    this.beam = [];
    const glow = g.add.image(x, bot, 'fx_glow').setOrigin(0.5, 1).setBlendMode('ADD').setTint(0xbfefff).setDepth(iy - 221).setDisplaySize(260, h + 120).setAlpha(0.85);
    const core = g.add.image(x, bot, 'fx_glow').setOrigin(0.5, 1).setBlendMode('ADD').setTint(0xffffff).setDepth(iy - 221).setDisplaySize(90, h + 60).setAlpha(0.95);
    this.beam.push(glow, core);
    for (let j = 0; j < 5; j++) {
      const b = g.add.image(x + (j - 2) * 16, bot, 'cl_bolt', j).setOrigin(0.5, 1).setBlendMode('ADD').setDepth(iy - 221).setDisplaySize(120, h);
      this.beam.push(b);
    }
    this.beamT = 0;
  }
  villageEnd() { const bi = this.bi(); return villageX(bi) + VILLAGE_W + 780; } // деревня продолжается до врат подъёма

  bi() { return BIOMES.findIndex((B) => B.vertical); }
  entryX() { const bi = this.bi(); return villageX(bi) + VILLAGE_W + 660; }
  // середина подъёма — там, где рядом нет ни ловушек, ни книг, ни порталов
  spot() {
    const g = this.g, bi = this.bi(), busy = [];
    if (g.obs) { g.obs.bars.forEach((b) => busy.push(b.x)); g.obs.traps.forEach((t) => busy.push(t.x)); g.obs.items.forEach((n) => busy.push(n.x)); }
    (g.portals || []).forEach((p) => busy.push(p.x)); (g.npcs || []).forEach((n) => busy.push(n.x));
    let best = this.entryX() + 1500, bd = -1;
    for (let x = this.entryX() + 800; x < villageX(bi) + 12000; x += 50) {
      const d = Math.min(4000, ...busy.map((q) => Math.abs(q - x)));
      if (d > bd) { bd = d; best = x; }
    }
    return best;
  }
  start() { if (!this.on && !this.g.arena?.on) this.enter(); }

  enter() {
    const g = this.g, cam = g.cameras.main;
    this.on = true; CLIMB.on = true;
    this.cx = this.spot();
    g.hero.x = this.cx; g.hy = HERO_Y; this.progress = 0;
    cam.stopFollow(); cam.centerOn(this.cx, VIEW_H / 2);
    if (g.obs) { g.obs.off = true; g.obs.setShown(false); }
    g.clearField?.();
    (g.sets?.[g.curKey]?.layers || []).forEach((l) => l.s.setVisible(false));
    this.build();
    this.buildMarks();
    this.showHud(true);
    bus.emit('toast', 'Столп Света. Путь только вверх.');
  }
  leave(toX) {
    const g = this.g;
    this.on = false; CLIMB.on = false;
    this.layers.forEach((o) => o.destroy()); this.layers = [];
    this.dropMarks();
    if (g.obs) { g.obs.off = false; g.obs.setShown(true); }
    (g.sets?.[g.curKey]?.layers || []).forEach((l) => l.s.setVisible(true).setAlpha(1));
    g.hero.x = toX; g.hy = Phaser.Math.Clamp(g.hy, 528, 690);
    g.moveTarget = null; g.pendingNpc = null; // цель шага была в координатах подъёма
    g.clearField?.();
    g.cameras.main.startFollow(g.hero.root, true, 0.12, 0);
    this.showHud(false);
  }

  // указатели на другие дороги края и в подземелье: стоят у краёв подъёма на своей высоте
  buildMarks() {
    const g = this.g, bi = this.bi(), a = this.villageEnd(), b = bossX(bi);
    this.marks = [];
    const src = g.portals.filter((p) => !p.climb && !p.back && p.to && p.x > a && p.x < SUB_BASE && biomeOf(p.x) === bi).sort((p, q) => p.x - q.x)
      .filter((p, i, arr) => arr.findIndex((q) => q.to.A === p.to.A) === i); // по одному указателю на каждую дорогу
    src.forEach((p, i) => {
      const mp = Phaser.Math.Clamp(HEIGHT * (0.15 + 0.7 * (p.x - a) / Math.max(1, b - a)), 600, HEIGHT - 900);
      const side = i % 2 ? 1 : -1, x = this.cx + side * (HALF - 75);
      const img = g.add.image(x, 0, p.key).setOrigin(0.5, 1).setScale(Math.min(1, 210 / (g.textures.get(p.key).getSourceImage().height || 210))).setDepth(-170);
      if (p.tint) img.setTint(p.tint);
      const label = g.add.text(x, 0, p.name, { fontFamily: 'Georgia, serif', fontSize: '19px', color: p.col || '#f3dca0', stroke: '#1b130d', strokeThickness: 5, align: 'center' }).setOrigin(0.5).setDepth(4000).setAlpha(0);
      const m = { kind: 'portal', name: p.name, dir: 'any', to: p.to, x, iy: 0, ay: 0, img, label, lh: 250, mp };
      this.marks.push(m); g.portals.push(m);
    });
    this.placeMarks();
  }
  placeMarks() {
    for (const m of this.marks || []) {
      const y = HERO_Y - (m.mp - this.progress);
      m.iy = m.ay = y; m.img.setY(y + 10).setVisible(y > -100 && y < VIEW_H + 300); m.label.setY(y - m.lh);
    }
  }
  dropMarks() {
    const g = this.g;
    for (const m of this.marks || []) { m.img.destroy(); m.label.destroy(); }
    g.portals = g.portals.filter((p) => !(this.marks || []).includes(p)); this.marks = [];
  }

  minX() { return this.cx - HALF; }
  maxX() { return this.cx + HALF; }

  // экран: в центре дорога, по бокам — потоки энергии; всё прокручивается вниз по мере подъёма
  build() {
    const g = this.g, W = g.cameras.main.width;
    textures(g);
    const add = (key, x, w, f, d) => { const o = g.add.tileSprite(x, 0, w, VIEW_H, key).setOrigin(0.5, 0).setScrollFactor(0).setDepth(d); o.f = f; this.layers.push(o); return o; };
    // бока — позади мира: над ними видны летающие враги (место подъёма выбрано вдали от построек и ловушек)
    const side = (W / 2 - HALF);
    add('cl_far', side / 2, side, 0.12, -200); add('cl_far', W - side / 2, side, 0.12, -200);
    add('cl_stream', W / 2 - HALF - 170, 300, 0.5, -190);
    add('cl_stream', W / 2 + HALF + 170, 300, 0.5, -190).setFlipX(true);
    // края дороги — такие же столбы нестерпимо ярких разрядов, как над вратами подъёма
    this.bolts = [];
    for (const sx of [-1, 1]) {
      const ex = W / 2 + sx * (HALF + 20);
      const glow = g.add.image(ex, VIEW_H / 2, 'fx_glow').setScrollFactor(0).setDepth(-179).setBlendMode('ADD').setTint(0xbfefff).setDisplaySize(200, VIEW_H * 1.6).setAlpha(0.85);
      const core = g.add.image(ex, VIEW_H / 2, 'fx_glow').setScrollFactor(0).setDepth(-179).setBlendMode('ADD').setTint(0xffffff).setDisplaySize(70, VIEW_H * 1.5).setAlpha(0.95);
      this.layers.push(glow, core); this.bolts.push(glow, core);
      glow.glowI = 0; core.glowI = 1;
      for (let j = 0; j < 5; j++) {
        const b = g.add.image(ex + (j - 2) * 14, 0, 'cl_bolt', j).setOrigin(0.5, 0).setScrollFactor(0).setDepth(-179).setBlendMode('ADD').setDisplaySize(110, VIEW_H);
        this.layers.push(b); this.bolts.push(b);
      }
    }
    add('cl_road', W / 2, HALF * 2, 1, -185);
  }

  // столб над вратами: мерцание и перескок разрядов
  animBeam(dt) {
    if (!this.beam) return;
    this.beamT -= dt;
    if (this.beamT > 0) return;
    this.beamT = rnd(0.04, 0.1);
    this.beam.forEach((b, i) => {
      if (i < 2) { b.setAlpha(i ? rnd(0.85, 1) : rnd(0.65, 0.95)); return; }
      b.setFrame(rint(0, 5)).setFlipX(Math.random() < 0.5).setAlpha(rnd(0.7, 1));
    });
  }

  update(dt) {
    if (!this.on && Math.abs(this.g.hero.x - (this.entrance?.x ?? -1e9)) < 1600) this.animBeam(dt);
    if (!this.on) return;
    const g = this.g, hero = g.hero;
    // фоны края могли догрузиться и показаться — на подъёме их не видно
    for (const set of Object.values(g.sets || {})) for (const l of set.layers) if (l.s.visible) l.s.setVisible(false);
    // вверх/вниз — едет путь: герой остаётся на месте, а всё остальное смещается
    const d = HERO_Y - g.hy;   // > 0 — шаг вверх
    g.hy = HERO_Y;
    if (d) {
      const nd = Phaser.Math.Clamp(this.progress + d, 0, HEIGHT) - this.progress;
      if (d < 0 && this.progress <= 0) { this.leave(this.entrance.x - 90); return; } // в самом низу — назад на обычную дорогу
      this.progress += nd;
      for (const e of g.enemies) e.y += nd;
      if (g.moveTarget) g.moveTarget.y += nd; // точка клика едет вместе с путём — герой «идёт» к ней, пока путь прокручивается
      for (const p of g.projectiles) { p.y += nd; if (p.sp) p.sp.y += nd; }
      for (const l of g.loot) { l.y += nd; l.sp?.setY(l.sp.y + nd); l.glow?.setY(l.glow.y + nd); }
    }
    this.placeMarks();
    for (const o of this.layers) if (o.tilePositionY !== undefined && o.f !== undefined) o.tilePositionY = -this.progress * o.f;
    // молнии: новый кадр и вспышка несколько раз в секунду
    this.boltT = (this.boltT || 0) - dt;
    if (this.boltT <= 0) { this.boltT = rnd(0.05, 0.12); for (const b of this.bolts) { if (b.glowI !== undefined) { b.setAlpha(b.glowI ? rnd(0.85, 1) : rnd(0.65, 0.95)); continue; } b.setFrame(rint(0, 5)).setFlipX(Math.random() < 0.5).setFlipY(Math.random() < 0.5).setAlpha(rnd(0.7, 1)); } }
    // враги не выходят за края дороги
    for (const e of g.enemies) if (e.hp > 0 && !e.rig.fly) e.x = Phaser.Math.Clamp(e.x, this.minX() + 20, this.maxX() - 20); // пешие — только по дороге
    // кто уехал вниз за край — исчезает
    for (const e of g.enemies) if (e.hp > 0 && !e.def.boss && e.y > VIEW_H + 120) { g.clearDoom(e); e.hp = 0; e.rig.destroy(); e.bar.destroy(); }
    g.enemies = g.enemies.filter((e) => e.hp > 0 || e.rig.dead);
    // дождь из врагов сверху
    const B = BIOMES[this.bi()];
    const alive = g.enemies.filter((e) => e.hp > 0).length;
    this.spawnT -= dt;
    if (this.spawnT <= 0 && this.progress < HEIGHT - 200) {
      this.spawnT = rnd(2.2, 3.6);
      // появляются вверху экрана: пешие — посередине дороги, летающие — где угодно сверху
      if (alive < 12) for (let i = 0; i < rint(2, 4); i++) {
        const type = pick(B.monsters), def = MONSTERS[type], fly = def.fly || def.swim || def.high;
        const W = g.cameras.main.width;
        g.spawnEnemy(type, fly ? this.cx + rnd(-W * 0.45, W * 0.45) : this.cx + rnd(-60, 60), -60 - i * 70);
      }
    }
    // вершина: босс
    if (this.progress >= HEIGHT - 200 && !this.bossOut && !H.s.bosses.includes(this.bi())) {
      this.bossOut = true;
      g.spawnEnemy(B.boss, this.cx, -80);
      bus.emit('toast', `${MONSTERS[B.boss].name} ждёт на вершине!`);
    }
    this.drawHud();
  }

  showHud(v) {
    if (!this.el) { this.el = document.createElement('div'); this.el.id = 'climb'; document.body.appendChild(this.el); }
    this.el.hidden = !v;
  }
  drawHud() {
    const k = Math.min(1, this.progress / HEIGHT);
    this.el.innerHTML = `<b>Высота: ${Math.round(k * 100)}%</b><i style="height:${Math.round(k * 100)}%"></i>`;
  }
}

function textures(g) {
  const mk = (key, w, h, draw) => { if (g.textures.exists(key)) return; const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h); g.textures.addCanvas(key, cv); };
  let seed = 3; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  // бездна по бокам: тёмно-синее небо, звёзды, туманности
  mk('cl_far', 1024, 1024, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#061232'); gr.addColorStop(0.5, '#0c2456'); gr.addColorStop(1, '#061232'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 600; i++) { c.fillStyle = `rgba(200,230,255,${0.3 + r() * 0.7})`; c.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); }
    c.filter = 'blur(34px)';
    for (let i = 0; i < 12; i++) { c.fillStyle = `rgba(${60 + r() * 60},${120 + r() * 80},255,0.2)`; c.beginPath(); c.ellipse(r() * w, r() * h, 60, 240, 0, 0, 7); c.fill(); }
    c.filter = 'none';
  });
  // поток энергии: светящиеся жгуты вверх
  mk('cl_stream', 300, 1024, (c, w, h) => {
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 18; i++) {
      const x = w * (0.1 + r() * 0.8), a = 0.15 + r() * 0.35, wd = 2 + r() * 10;
      c.strokeStyle = `rgba(${120 + r() * 80},${210 + r() * 45},255,${a})`; c.lineWidth = wd; c.filter = `blur(${wd * 0.6}px)`;
      c.beginPath(); c.moveTo(x, 0); for (let y = 0; y <= h; y += 64) c.lineTo(x + Math.sin((y / h) * Math.PI * 2 * (1 + (i % 3))) * 22, y); c.stroke();
    }
    c.filter = 'none';
  });
  // разряды молний: 6 кадров рваной вертикальной молнии с ярким ореолом
  if (!g.textures.exists('cl_bolt')) {
    const FW = 110, FH = 720, cv = document.createElement('canvas'); cv.width = FW * 6; cv.height = FH;
    const c = cv.getContext('2d');
    for (let f = 0; f < 6; f++) {
      const ox = f * FW + FW / 2;
      const path = []; let x = ox;
      for (let y = 0; y <= FH; y += 18 + r() * 22) { x = ox + (r() - 0.5) * 46; path.push([x, y]); }
      const stroke = (w, col, blur) => { c.save(); c.filter = blur ? `blur(${blur}px)` : 'none'; c.strokeStyle = col; c.lineWidth = w; c.lineJoin = 'round'; c.beginPath(); path.forEach(([px, py], i) => (i ? c.lineTo(px, py) : c.moveTo(px, py))); c.stroke(); c.restore(); };
      stroke(26, 'rgba(90,170,255,0.55)', 14); stroke(10, 'rgba(160,230,255,0.9)', 4); stroke(3, '#ffffff', 0);
      // ответвления
      for (let k = 0; k < 7; k++) {
        const [bx, by] = path[1 + Math.floor(r() * (path.length - 2))]; let px = bx, py = by;
        c.save(); c.strokeStyle = 'rgba(200,245,255,0.9)'; c.lineWidth = 2; c.shadowColor = '#7ad8ff'; c.shadowBlur = 10; c.beginPath(); c.moveTo(px, py);
        for (let s = 0; s < 4; s++) { px += (r() - 0.5) * 50; py += 10 + r() * 22; c.lineTo(Math.max(f * FW + 4, Math.min((f + 1) * FW - 4, px)), py); }
        c.stroke(); c.restore();
      }
    }
    const tex = g.textures.addCanvas('cl_bolt', cv);
    for (let f = 0; f < 6; f++) tex.add(f, 0, f * FW, 0, FW, FH);
  }
  // края дороги: стена кристаллов
  mk('cl_edge', 70, 512, (c, w, h) => {
    c.fillStyle = '#0e1e44'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) {
      const y = r() * h, len = 30 + r() * 50, th = 10 + r() * 20;
      const gr = c.createLinearGradient(0, y, len, y); gr.addColorStop(0, '#1a3a7a'); gr.addColorStop(1, '#c8f4ff');
      c.fillStyle = gr; c.beginPath(); c.moveTo(0, y - th / 2); c.lineTo(len, y - th * 0.1); c.lineTo(len * 0.9, y + th * 0.2); c.lineTo(0, y + th / 2); c.fill();
    }
    const gl = c.createLinearGradient(w - 8, 0, w, 0); gl.addColorStop(0, 'rgba(140,240,255,0)'); gl.addColorStop(1, 'rgba(160,245,255,0.9)'); c.fillStyle = gl; c.fillRect(w - 8, 0, 8, h);
  });
  // дорога: плиты светлого камня со светящимися швами
  mk('cl_road', 500, 512, (c, w, h) => {
    c.fillStyle = '#26385c'; c.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 64) for (let x = (y / 64) % 2 ? -60 : 0; x < w; x += 125) {
      const gr = c.createLinearGradient(x, y, x + 125, y + 64); gr.addColorStop(0, '#5a7ab0'); gr.addColorStop(1, '#3a5488');
      c.fillStyle = gr; c.fillRect(x + 3, y + 3, 119, 58);
    }
    c.globalCompositeOperation = 'lighter'; c.strokeStyle = 'rgba(140,240,255,0.55)'; c.lineWidth = 2;
    for (let y = 0; y <= h; y += 64) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
  });
}
