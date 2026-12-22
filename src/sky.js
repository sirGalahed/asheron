// Небесная флотилия: порывы ветра и разрывы облачной дороги, через которые ведут только мосты.
// Ветер сдвигает героя и врагов и наклоняет их навстречу порыву.
// В разрыв шагнуть нельзя: пройти можно только по мосту, и на мосту — только по горизонтали.
import Phaser from 'phaser';
import { LANE_TOP, LANE_BOT, VIEW_H, SEG, VILLAGE_W, BIOMES, biomeOf, inVillage, villageX, bossX } from './world.js';
import { bus, rnd } from './state.js';

const GAP_W = 300, BRIDGE_H = 84, WIND_PUSH = 120;

export class Sky {
  constructor(scene) {
    this.g = scene; this.gaps = []; this.t = 0;
    this.wind = null; this.windT = rnd(6, 10); this.told = false;
    this.streaks = scene.add.graphics().setScrollFactor(0).setDepth(5050);
    this.lines = Array.from({ length: 40 }, () => ({ x: Math.random(), y: Math.random(), l: rnd(40, 120), s: rnd(0.8, 1.4) }));
  }

  build() {
    const g = this.g;
    this.gaps.forEach((p) => p.gfx.destroy()); this.gaps = [];
    const busy = [];
    if (g.obs) { g.obs.bars.forEach((b) => busy.push(b.x)); g.obs.traps.forEach((t) => busy.push(t.x)); g.obs.items.forEach((n) => busy.push(n.x)); }
    (g.portals || []).forEach((p) => busy.push(p.x));
    BIOMES.forEach((B, bi) => {
      if (!B.gaps) return;
      let seed = bi * 7919 + 13;
      const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      let last = -1e9;
      for (let x = villageX(bi) + VILLAGE_W + 1200; x < bossX(bi) - 1200; x += 100) {
        if (x - last < 1700 || busy.some((q) => Math.abs(q - x) < 450)) continue;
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
    // провал: небо далеко внизу
    gr.fillGradientStyle(sky, sky, deep, deep, 1).fillRect(p.x0, top, p.x1 - p.x0, bot - top);
    // облачные края провала
    for (const side of [-1, 1]) {
      const ex = side < 0 ? p.x0 : p.x1;
      for (let y = top; y < bot; y += 26) {
        gr.fillStyle(0xffffff, 0.95).fillCircle(ex - side * 6, y + Math.sin(y * 0.13) * 6, 24 + (y % 3) * 6);
        gr.fillStyle(0xe8d8e0, 0.9).fillCircle(ex - side * 22, y + 12, 18);
      }
    }
    // далёкие облака внизу провала
    gr.fillStyle(0xffffff, 0.35);
    for (let i = 0; i < 6; i++) gr.fillEllipse(p.x0 + 40 + i * 45, LANE_BOT + 20 + (i % 3) * 20, 70, 22);
    // мост: доски поперёк и канаты
    const y0 = p.by - BRIDGE_H / 2, y1 = p.by + BRIDGE_H / 2, L = p.x0 - 30, R = p.x1 + 30;
    gr.fillStyle(0x3a2616, 1).fillRect(L, y0 + 8, R - L, BRIDGE_H - 16);
    for (let x = L; x < R; x += 22) { gr.fillStyle((x / 22) % 2 ? 0x8a6038 : 0x7a5230, 1).fillRect(x + 1, y0 + 10, 19, BRIDGE_H - 20); gr.fillStyle(0x2a1a0e, 1).fillRect(x + 1, y0 + 10, 19, 3); }
    gr.lineStyle(4, 0xb08a5a, 1);
    for (const yy of [y0 + 6, y1 - 6]) { gr.beginPath(); gr.moveTo(L, yy); for (let x = L; x <= R; x += 20) gr.lineTo(x, yy + Math.sin(((x - L) / (R - L)) * Math.PI) * 10); gr.strokePath(); }
    for (const x of [L, R]) { gr.fillStyle(0x4a3018, 1).fillRect(x - 6, y0 - 26, 12, BRIDGE_H + 30); gr.fillStyle(0x6a4a28, 1).fillRect(x - 8, y0 - 30, 16, 8); }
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

  update(dt) {
    const g = this.g;
    this.t += dt;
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
