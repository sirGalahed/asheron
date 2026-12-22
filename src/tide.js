// Приливы в кварталах Ашерона: вода то заливает нижнюю половину дороги, то уходит.
// Перед большой водой трижды бьёт колокол. В воде герой и сухопутные враги медленнее,
// на малой воде на мостовой остаются монеты.
import Phaser from 'phaser';
import { LANE_TOP, LANE_BOT, BIOMES, biomeOf, inVillage } from './world.js';
import { H, bus, rnd } from './state.js';
import { flooded } from './sea.js';

const LOW = 22, RISE = 5, HIGH = 20, FALL = 5, CYCLE = LOW + RISE + HIGH + FALL;
const MID = Math.round((LANE_TOP + LANE_BOT) / 2);
const TOP_HIGH = LANE_TOP + Math.round((LANE_BOT - LANE_TOP) * 0.18); // большая вода заливает почти всю дорогу

export class Tide {
  constructor(scene) {
    this.g = scene; this.t = 0; this.level = 0; this.bells = 0; this.k = 0;
    this.gfx = scene.add.graphics().setDepth(4400);
    this.el = null;
  }
  active() {
    const g = this.g, x = g.hero?.x ?? 0, bi = g.area ? g.area.bi : biomeOf(x);
    return !!BIOMES[bi]?.tides && !g.arena?.on && !flooded(g.area) && (g.area || !inVillage(x));
  }
  // уровень 0 — малая вода, 1 — большая
  phase() {
    const t = this.t % CYCLE;
    if (t < LOW) return { lvl: 0, name: 'Малая вода', left: LOW - t, next: 'большая вода' };
    if (t < LOW + RISE) return { lvl: (t - LOW) / RISE, name: 'Вода прибывает', left: LOW + RISE - t, next: '' };
    if (t < LOW + RISE + HIGH) return { lvl: 1, name: 'Большая вода', left: LOW + RISE + HIGH - t, next: 'малая вода' };
    return { lvl: 1 - (t - LOW - RISE - HIGH) / FALL, name: 'Вода уходит', left: CYCLE - t, next: '' };
  }
  // уровень воды по y: ниже этой линии — вода
  waterY() { return LANE_BOT + 40 - (LANE_BOT + 40 - TOP_HIGH) * this.level; }
  inWater(y) { return this.k > 0.5 && this.level > 0.05 && y > this.waterY(); }

  update(dt) {
    const g = this.g, on = this.active();
    this.k = Phaser.Math.Clamp(this.k + (on ? dt : -dt) * 2, 0, 1);
    this.gfx.clear();
    this.showHud(on);
    if (!on) return;
    const prevT = this.t % CYCLE;
    this.t += dt;
    const ph = this.phase(), t = this.t % CYCLE;
    this.level = ph.lvl;
    // три удара колокола за 3 секунды до прилива
    if (prevT < LOW - 3 && t >= LOW - 3) { this.bells = 3; this.bellT = 0; bus.emit('toast', 'Колокол бьёт трижды — идёт большая вода!'); }
    if (this.bells > 0) { this.bellT -= dt; if (this.bellT <= 0) { this.bells--; this.bellT = 1; g.cameras.main.shake(90, 0.0015); g.sfxBell?.(); } }
    // малая вода оставляет монеты на мостовой
    if (prevT > t) this.coinsDone = false;
    if (!this.coinsDone && t > 2 && t < LOW) {
      this.coinsDone = true;
      for (let i = 0; i < 3; i++) g.dropLoot?.(g.hero.x + rnd(-500, 900), rnd(MID + 10, LANE_BOT - 10), 'gold', 6 + Math.round((H.s.level || 1) * rnd(1, 3)));
    }
    this.draw();
    this.drawHud(ph);
  }

  draw() {
    if (this.level <= 0.01) return;
    const g = this.g, cam = g.cameras.main, L = cam.scrollX - 20, W = cam.width / cam.zoom + 40;
    const y0 = this.waterY(), y1 = LANE_BOT + 60, k = this.k, t = this.t;
    const gr = this.gfx;
    gr.fillStyle(0x1e4a5c, 0.42 * k).fillRect(L, y0, W, y1 - y0);
    gr.fillStyle(0x0c2a36, 0.25 * k).fillRect(L, y0 + (y1 - y0) * 0.5, W, (y1 - y0) * 0.5);
    // гребень волны
    gr.lineStyle(3, 0xd8f0f4, 0.6 * k);
    gr.beginPath();
    for (let x = 0; x <= W; x += 16) { const yy = y0 + Math.sin((x + L) * 0.03 + t * 2.4) * 4; if (x === 0) gr.moveTo(L + x, yy); else gr.lineTo(L + x, yy); }
    gr.strokePath();
    // блики
    gr.fillStyle(0xe8fbff, 0.25 * k);
    for (let i = 0; i < 14; i++) { const x = L + ((i * 173 + t * 30) % W), y = y0 + 12 + ((i * 47) % Math.max(10, y1 - y0 - 20)); gr.fillRect(x, y, 22, 2); }
  }

  showHud(v) {
    if (!this.el) { this.el = document.createElement('div'); this.el.id = 'tide'; document.body.appendChild(this.el); }
    this.el.hidden = !v;
  }
  drawHud(ph) {
    if (!this.el || this.el.hidden) return;
    const s = Math.ceil(ph.left);
    this.el.innerHTML = `<b>${ph.name}</b>${ph.next ? `<small>${ph.next} через ${s} с</small>` : ''}<i style="width:${Math.round(ph.lvl * 100)}%"></i>`;
  }
}
