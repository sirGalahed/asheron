// Небесная флотилия: порывы ветра и разрывы облачной дороги, через которые ведут только мосты.
// Ветер сдвигает героя и врагов и наклоняет их навстречу порыву.
// В разрыв шагнуть нельзя: пройти можно только по мосту, и на мосту — только по горизонтали.
import Phaser from 'phaser';
import { LANE_TOP, LANE_BOT, VIEW_H, GROUND_TOP, SEG, VILLAGE_W, BIOMES, biomeOf, inVillage, villageX, bossX } from './world.js';
import { bus, rnd } from './state.js';

const GAP_W = 1000, BRIDGE_H = 92, WIND_PUSH = 120;

// Облачная дорога: текстуры земли, кромки и переднего края, собранные из растрового облака
export function whiteCloud(g) {
  if (!g.textures.exists('cloud_w') && g.textures.exists('ob_cloud')) {
    const src = g.textures.get('ob_cloud').getSourceImage(), cv = document.createElement('canvas');
    cv.width = src.width; cv.height = src.height; const c = cv.getContext('2d');
    c.filter = 'grayscale(1) brightness(1.9) contrast(0.8)'; c.drawImage(src, 0, 0);
    g.textures.addCanvas('cloud_w', cv);
  }
  return g.textures.exists('cloud_w') ? g.textures.get('cloud_w').getSourceImage() : null;
}
export function cloudRoadTextures(g) {
  if (g.textures.exists('cloud_ground')) return;
  const ok = g.textures.exists('cloud_a') && g.textures.exists('cloud_b');
  if (!ok) return;
  const CL = [g.textures.get('cloud_a').getSourceImage(), g.textures.get('cloud_b').getSourceImage()];
  let seed = 77; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const make = (key, w, h, draw) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h); g.textures.addCanvas(key, cv); };
  // облако-спрайт с переносом через край — текстура тянется без шва
  const stamp = (c, w, im, x, y, sw) => { const sh = sw * im.height / im.width; for (const dx of [-w, 0, w]) c.drawImage(im, x + dx - sw / 2, y - sh / 2, sw, sh); };
  // дорога, вымощенная крупными облаками: ряды со смещением, дальние ряды чуть меньше
  make('cloud_ground', 1024, 256, (c, w, h) => {
    c.fillStyle = '#d8dcec'; c.fillRect(0, 0, w, h);
    const rows = [[-10, 230], [45, 260], [105, 290], [170, 320], [240, 340]];
    rows.forEach(([y, sw], ri) => {
      const n = Math.ceil(w / (sw * 0.62));
      for (let i = 0; i < n; i++) stamp(c, w, CL[(i + ri) % 2], (i + (ri % 2) * 0.5) * (w / n) + (r() - 0.5) * 30, y + (r() - 0.5) * 12, sw * (0.9 + r() * 0.2));
    });
  });
  // кромка дороги: верхушки облаков
  make('cloud_lip', 1024, 110, (c, w, h) => {
    const n = 6; for (let i = 0; i < n; i++) stamp(c, w, CL[i % 2], (i + 0.3) * (w / n), h - 40, 300 + r() * 60);
  });
  // передний край экрана: крупные облака вместо травы
  make('cloud_front', 1024, 90, (c, w, h) => {
    const n = 4; for (let i = 0; i < n; i++) stamp(c, w, CL[(i + 1) % 2], (i + 0.5) * (w / n), h + 20, 380 + r() * 60);
  });
}

export class Sky {
  constructor(scene) {
    this.g = scene; this.gaps = []; this.t = 0;
    this.wind = null; this.windT = rnd(6, 10); this.told = false;
    this.streaks = scene.add.graphics().setScrollFactor(0).setDepth(5050);
    this.lines = Array.from({ length: 40 }, () => ({ x: Math.random(), y: Math.random(), l: rnd(40, 120), s: rnd(0.8, 1.4) }));
  }

  build() {
    const g = this.g;
    this.gaps.forEach((p) => { p.gfx.destroy(); p.imgs?.forEach((i) => i.destroy()); }); this.gaps = [];
    const busy = [];
    if (g.obs) { g.obs.bars.forEach((b) => busy.push(b.x)); g.obs.traps.forEach((t) => busy.push(t.x)); g.obs.items.forEach((n) => busy.push(n.x)); }
    (g.portals || []).forEach((p) => busy.push(p.x));
    BIOMES.forEach((B, bi) => {
      if (!B.gaps) return;
      let seed = bi * 7919 + 13;
      const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      let last = -1e9;
      for (let x = villageX(bi) + VILLAGE_W + 1500; x < bossX(bi) - 1500; x += 100) {
        if (x - last < 2100 || busy.some((q) => Math.abs(q - x) < GAP_W / 2 + 250)) continue;
        last = x;
        const by = Math.round(LANE_TOP + 40 + r() * (LANE_BOT - LANE_TOP - 80));
        const gap = { x0: x - GAP_W / 2, x1: x + GAP_W / 2, by, bi, gfx: g.add.graphics().setDepth(LANE_TOP - 12) };
        this.drawGap(gap, B);
        this.gaps.push(gap);
      }
    });
  }

  drawGap(p, B) {
    const gr = p.gfx, top = LANE_TOP - 22, bot = VIEW_H + 20;
    const sky = Phaser.Display.Color.HexStringToColor(B.sky[2]).color, deep = Phaser.Display.Color.HexStringToColor(B.sky[1]).color;
    // облачные края провала — растровые облака
    p.imgs = [];
    const cloud = this.g.textures.exists('cloud_a') ? 'cloud_a' : (whiteCloud(this.g), 'cloud_w');
    for (const side of [-1, 1]) {
      const ex = side < 0 ? p.x0 : p.x1;
      for (let y = GROUND_TOP - 20; y < bot; y += 40) {
        const im = this.g.add.image(ex + side * 30, y, cloud).setDepth(LANE_TOP - 11).setAlpha(0.95);
        im.setScale(150 / im.height * (0.9 + ((y / 40) % 3) * 0.12)); if (side > 0) im.setFlipX(true);
        p.imgs.push(im);
      }
    }
    // верхняя кромка провала — облака вдоль дальнего края дороги
    for (let x = p.x0 + 20, k = 0; x < p.x1; x += 90, k++) {
      const im = this.g.add.image(x, GROUND_TOP + 4, k % 2 ? 'cloud_a' : 'cloud_b').setDepth(LANE_TOP - 11).setOrigin(0.5, 0.7);
      if (this.g.textures.exists('cloud_a')) im.setScale(140 / im.width); p.imgs.push(im);
    }
    // мост из облаков и воздуха: белая облачная тропа во всю ширину провала, под ней — светящийся воздух
    const air = this.g.add.image((p.x0 + p.x1) / 2, p.by + 6, 'fx_glow').setTint(0xeaf4ff).setBlendMode('ADD').setAlpha(0.55)
      .setDisplaySize(p.x1 - p.x0 + 160, BRIDGE_H * 1.6).setDepth(p.by - BRIDGE_H / 2 - 1);
    p.imgs.push(air);
    let k = 0;
    for (let x = p.x0 - 60; x <= p.x1 + 60; x += 64, k++) {
      const key = k % 2 ? 'cloud_a' : 'cloud_b';
      const im = this.g.add.image(x, p.by + 26 + (k % 3) * 4, this.g.textures.exists(key) ? key : 'cloud_w').setOrigin(0.5, 1).setDepth(p.by - BRIDGE_H / 2);
      im.setScale(150 / im.width * (0.9 + (k % 4) * 0.06)); if (k % 3 === 0) im.setFlipX(true);
      p.imgs.push(im);
    }
  }

  gapAt(x) { for (const p of this.gaps) if (x > p.x0 - 2 && x < p.x1 + 2) return p; return null; }
  onBridge(p, y) { return Math.abs(y - p.by) < BRIDGE_H / 2 - 10; }

  // ход героя: в разрыв — только по мосту, на мосту — только по горизонтали
  constrain(ox, oy, nx, ny) {
    if (!this.gaps.length) return [nx, ny];
    const now = this.gapAt(ox), next = this.gapAt(nx);
    if (now) return [nx, Phaser.Math.Clamp(ny, now.by - BRIDGE_H / 2 + 12, now.by + BRIDGE_H / 2 - 12)];
    if (next && !this.onBridge(next, oy)) {
      if (!this.hintT || this.g.time.now > this.hintT) { this.hintT = this.g.time.now + 3000; bus.emit('toast', 'Под ногами только облака. Ищите мост.'); }
      return [ox, ny];
    }
    return [nx, ny];
  }
  // враги тоже не шагают в пустоту
  blockEnemy(e, nx) {
    if (!this.gaps.length || e.rig.fly) return nx;
    const now = this.gapAt(e.x), next = this.gapAt(nx);
    if (now) return nx;
    if (next && !this.onBridge(next, e.y)) return e.x;
    return nx;
  }

  windy() {
    const g = this.g, x = g.hero?.x ?? 0, bi = g.area ? g.area.bi : biomeOf(x);
    return !!BIOMES[bi]?.wind && !g.arena?.on && g.area?.kind !== 'cave' && (g.area || !inVillage(x));
  }
  // текущая сила ветра (−1…1), 0 — тихо
  force() { if (!this.wind) return 0; const w = this.wind, k = Math.sin(Math.min(1, w.t / w.dur) * Math.PI); return w.dir * k; }

  // провал — окно в задник: слои дороги и ближние слои параллакса в провале не рисуются
  updateMask() {
    const g = this.g, cam = g.cameras.main;
    if (!this.maskG) { this.maskG = g.make.graphics({}, false); this.mask = this.maskG.createGeometryMask(); this.mask.setInvertAlpha(true); }
    const set = g.sets?.[g.curKey];
    if (set !== this.maskedSet) {
      this.maskedSet?.layers.forEach((l) => l.s.clearMask?.());
      this.maskedSet = set;
      set?.layers.forEach((l) => { const k = l.key || ''; if (['cloud_ground', 'cloud_lip', 'cloud_front'].includes(k) || /^(near|nearg|lip|fg|front)_/.test(k)) l.s.setMask(this.mask); });
    }
    const m = this.maskG; m.clear(); m.fillStyle(0xffffff);
    const L = cam.scrollX, R = L + cam.width / cam.zoom;
    for (const p of this.gaps) {
      if (p.x1 < L - 50 || p.x0 > R + 50) continue;
      // у краёв провала маска чуть уже — облачные края закрывают срез
      m.fillRect(p.x0 + 14, GROUND_TOP - 10, p.x1 - p.x0 - 28, VIEW_H); // маска живёт в мировых координатах
    }
  }

  update(dt) {
    const g = this.g;
    this.t += dt;
    if (this.gaps.length) this.updateMask();
    const on = this.windy();
    if (on) {
      if (this.wind) { this.wind.t += dt; if (this.wind.t >= this.wind.dur) { this.wind = null; this.windT = rnd(7, 13); } }
      else if ((this.windT -= dt) <= 0) {
        this.wind = { t: 0, dur: rnd(2.6, 4), dir: Math.random() < 0.65 ? -1 : 1 };
        if (!this.told) { this.told = true; bus.emit('toast', 'Порыв ветра! Держитесь на ногах.'); }
      }
    } else this.wind = null;
    const f = this.force();
    // сдвиг и наклон героя и врагов навстречу ветру
    const hero = g.hero;
    if (hero) {
      hero.lean = -f * 0.16;
      if (f && !(g.heroDown > 0)) {
        let nx = hero.x + f * WIND_PUSH * dt;
        [nx] = this.constrain(hero.x, g.hy, nx, g.hy);
        hero.x = Phaser.Math.Clamp(nx, g.minX(), g.limitX());
      }
    }
    for (const e of g.enemies) {
      if (e.hp <= 0 || e.def.boss) continue;
      e.rig.lean = -f * 0.16;
      if (f && !e.net) e.x = this.blockEnemy(e, e.x + f * WIND_PUSH * 0.8 * dt);
    }
    this.drawStreaks(f);
  }

  drawStreaks(f) {
    const gr = this.streaks; gr.clear();
    if (!f) return;
    const W = this.g.cameras.main.width, a = Math.abs(f);
    gr.lineStyle(2, 0xffffff, 0.35 * a);
    for (const l of this.lines) {
      l.x += f * 0.012 * l.s; l.x = ((l.x % 1) + 1) % 1;
      const x = l.x * W, y = 60 + l.y * (VIEW_H - 120);
      gr.beginPath(); gr.moveTo(x, y); gr.lineTo(x - f * l.l, y + Math.sin(this.t * 3 + l.y * 9) * 3); gr.strokePath();
    }
  }
}
