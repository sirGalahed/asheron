// Подводный край: голубой фильтр, столбы пузырьков, свет от ряби на дне, водоросли с воздухом и запас воздуха.
// Деревня (пристань) — над водой: под воду уходим, как только кончается деревня.
import Phaser from 'phaser';
import { LANE_TOP, LANE_BOT, VIEW_H, BIOMES, SEG, VILLAGE_W, AREAS, villageX, biomeOf, inVillage } from './world.js';
import { H, bus, stats, rnd } from './state.js';
import { mk } from './tex.js';

const AIR_TIME = 45;
// залитые целиком дороги края приливов: подвалы и тупиковое подземелье
export const flooded = (A) => !!A && !!BIOMES[A.bi]?.tides && (A.kind === 'cave' || A.kind === 'down');      // секунд воздуха от полного запаса
const WEED_STEP = 3300;   // водоросли с воздухом вдоль дороги (редко)

export class Sea {
  constructor(scene) {
    const g = scene; this.g = g; this.k = 0; this.t = 0;
    textures(g);
    const W = g.cameras.main.width, Hh = VIEW_H;
    // фильтр: умножение на голубой + лёгкая голубая дымка сверху
    this.mul = g.add.rectangle(0, 0, W * 2, Hh * 2, 0x4aa8d8).setOrigin(0).setScrollFactor(0).setDepth(5040).setBlendMode(Phaser.BlendModes.MULTIPLY).setAlpha(0);
    this.haze = g.add.image(0, 0, 'sea_haze').setOrigin(0).setScrollFactor(0).setDepth(5041).setDisplaySize(W * 2, Hh).setAlpha(0);
    // лучи света сверху (поверхность не видна)
    this.rays = Array.from({ length: 5 }, (_, i) => g.add.image(0, -40, 'sea_ray').setOrigin(0.5, 0).setScrollFactor(0).setDepth(5042).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0).setData('i', i));
    // пятна света от ряби на дне — в мировых координатах, плывут по земле
    this.spots = Array.from({ length: 16 }, () => g.add.image(0, 0, 'sea_caustic').setBlendMode(Phaser.BlendModes.ADD).setDepth(LANE_TOP - 5).setAlpha(0));
    this.spots.forEach((s, i) => { s.u = Math.random(); s.v = Math.random(); s.ph = Math.random() * 6; s.sp = rnd(14, 30) * (i % 2 ? 1 : -1); });
    // пузырьки — одна графика, перерисовывается каждый кадр
    this.bub = g.add.graphics().setDepth(5043).setScrollFactor(1);
    this.cols = []; // столбы пузырьков: x в мире, таймер
    this.weeds = [];
    this.air = 1;
    this.airEl = null;
  }

  // водоросли с воздухом вдоль подводного края
  build() {
    const g = this.g;
    this.weeds.forEach((w) => { w.im.destroy(); w.glow.destroy(); });
    this.weeds = [];
    const spans = [];
    BIOMES.forEach((B, bi) => { if (B.underwater) spans.push([villageX(bi) + VILLAGE_W + 600, (bi + 1) * SEG - 600]); });
    // затопленные подвалы края приливов и гроты подводного края — тоже под водой
    AREAS.forEach((A) => { const B = BIOMES[A.bi]; if ((A.kind === 'cave' && B?.underwater) || flooded(A)) spans.push([A.x0 + 500, A.x0 + A.len - 400]); });
    spans.forEach(([a, b]) => {
      for (let x = a; x < b; x += WEED_STEP + rnd(-500, 500)) {
        const y = LANE_TOP + 8;
        const im = g.add.image(x, y + 6, 'sea_weed').setOrigin(0.5, 1).setDepth(y);
        const glow = g.add.image(x, y - 70, 'fx_glow').setTint(0x9af0ff).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.35).setScale(1.2).setDepth(y + 1);
        this.weeds.push({ x, y, im, glow, cd: 0 });
      }
    });
  }

  active() {
    const g = this.g, x = g.hero?.x ?? 0, bi = g.area ? g.area.bi : biomeOf(x), B = BIOMES[bi];
    if (g.arena?.on) return false;
    if (flooded(g.area)) return true; // подвал залит целиком: вода не уходит
    return !!B?.underwater && (g.area || !inVillage(x));
  }

  update(dt) {
    const g = this.g, cam = g.cameras.main, on = this.active();
    this.t += dt;
    this.k = Phaser.Math.Clamp(this.k + (on ? dt : -dt) * 1.2, 0, 1);
    const k = this.k;
    this.mul.setAlpha(k * 0.75); this.haze.setAlpha(k * 0.55);
    const gills = H.s?.cls === 'tidecaller'; // русалка дышит под водой
    this.showAir(k > 0.01 && !gills);
    if (k <= 0) { this.bub.clear(); this.spots.forEach((s) => s.setAlpha(0)); this.rays.forEach((r) => r.setAlpha(0)); this.weeds.forEach((w) => w.glow.setVisible(false)); return; }
    const W = cam.width / cam.zoom, L = cam.scrollX;
    // лучи: медленно качаются
    this.rays.forEach((r, i) => {
      const x = (i + 0.5) / this.rays.length * W + Math.sin(this.t * 0.3 + i * 1.7) * 60;
      r.setPosition(x, -60).setAngle(-14 + Math.sin(this.t * 0.2 + i) * 5).setAlpha(k * (0.38 + 0.12 * Math.sin(this.t * 0.5 + i * 2))).setScale(1.3 + (i % 3) * 0.35, 1.25);
    });
    // пятна ряби: дрейфуют по дороге, переливаются; ушедшие за край кадра переносятся на другую сторону
    this.spots.forEach((s) => {
      s.u += (s.sp * dt) / (W + 400);
      s.u = ((s.u % 1) + 1) % 1;
      const x = L - 200 + s.u * (W + 400), y = LANE_TOP + 10 + s.v * (LANE_BOT - LANE_TOP + 20);
      const pulse = 0.5 + 0.5 * Math.sin(this.t * 1.3 + s.ph);
      s.setPosition(x, y).setScale(1.4 + pulse * 0.5, (0.45 + pulse * 0.2)).setAngle(Math.sin(this.t * 0.4 + s.ph) * 20).setAlpha(k * (0.18 + 0.22 * pulse));
    });
    // столбы пузырьков: появляются в кадре и живут несколько секунд
    this.cols = this.cols.filter((c) => (c.t -= dt) > 0 && c.x > L - 300 && c.x < L + W + 300);
    while (this.cols.length < 7) this.cols.push({ x: L + rnd(-100, W + 100), y0: rnd(LANE_TOP - 40, LANE_BOT), t: rnd(4, 9), ph: Math.random() * 10, n: 6 + Math.floor(Math.random() * 6) });
    const b = this.bub; b.clear();
    for (const c of this.cols) {
      for (let i = 0; i < c.n; i++) {
        const q = ((this.t * 0.35 + i / c.n + c.ph) % 1);
        const y = c.y0 - q * (c.y0 + 40), x = c.x + Math.sin(q * 12 + i) * 8 * (0.5 + q);
        const r = 2 + (i % 3) + q * 3;
        b.lineStyle(1.5, 0xd8f8ff, k * 0.7 * (1 - q * 0.6)).strokeCircle(x, y, r);
        b.fillStyle(0xffffff, k * 0.5 * (1 - q)).fillCircle(x - r * 0.35, y - r * 0.35, Math.max(0.8, r * 0.25));
      }
    }
    // воздух
    if (on && gills) this.air = 1;
    else if (on) {
      this.air = Math.max(0, this.air - dt / AIR_TIME);
      const hx = g.hero.x, hy = g.hy;
      for (const w of this.weeds) {
        w.glow.setVisible(true).setAlpha(0.25 + 0.15 * Math.sin(this.t * 2 + w.x));
        w.cd = Math.max(0, w.cd - dt);
        if (Math.abs(hx - w.x) < 110 && hy < LANE_TOP + 140) {
          if (this.air < 0.98 && w.cd <= 0) { w.cd = 0.25; this.cols.push({ x: w.x, y0: w.y - 40, t: 2.5, ph: Math.random(), n: 10 }); }
          this.air = Math.min(1, this.air + dt * 0.3); // у водорослей воздух набирается медленно
        }
      }
      if (this.air <= 0) {
        const st = stats();
        H.s.hp -= st.maxHp * 0.06 * dt;
        this.hurtT = (this.hurtT || 0) - dt;
        if (this.hurtT <= 0) { this.hurtT = 1; g.floatText(g.hero.x, g.hy - 260, 'Нечем дышать!', '#9ae0ff', 22); g.hero.flash(0x60a0ff); }
      }
    } else this.air = Math.min(1, this.air + dt * 0.5);
    this.drawAir();
  }

  showAir(v) {
    if (!this.airEl) {
      this.airEl = document.createElement('div'); this.airEl.id = 'air';
      this.airEl.innerHTML = '<span>Воздух</span><b><i></i></b>';
      document.body.appendChild(this.airEl);
    }
    this.airEl.hidden = !v;
  }
  drawAir() {
    if (!this.airEl || this.airEl.hidden) return;
    const i = this.airEl.querySelector('i');
    i.style.width = `${Math.round(this.air * 100)}%`;
    this.airEl.classList.toggle('low', this.air < 0.25);
  }
}

// пристань: полоса моря за дорогой и дощатый настил вместо земли
export function pierTextures(g) {
  mk(g, 'pier_water', 512, 200, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#2a4a58'); gr.addColorStop(1, '#14303c');
    c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(220,240,245,0.35)'; c.lineWidth = 2;
    for (let i = 0; i < 26; i++) { const y = 8 + (i * 37) % (h - 10), x = (i * 113) % w; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 20, y - 5, x + 44, y); c.stroke(); }
  });
  mk(g, 'pier_planks', 256, 256, (c, w, h) => {
    for (let y = 0; y < h; y += 32) {
      const sh = 0.85 + ((y / 32) % 3) * 0.06;
      c.fillStyle = `rgb(${Math.round(110 * sh)},${Math.round(84 * sh)},${Math.round(60 * sh)})`; c.fillRect(0, y, w, 30);
      c.fillStyle = '#2a1c12'; c.fillRect(0, y + 30, w, 2);
      const off = ((y / 32) % 2) * 128; c.fillRect(off + 60, y, 2, 30); c.fillRect((off + 188) % w, y, 2, 30);
      c.fillStyle = 'rgba(0,0,0,0.12)'; for (let i = 0; i < 6; i++) c.fillRect((i * 47 + y) % w, y + 6 + (i % 3) * 7, 30, 1);
      c.fillStyle = '#4a4a4a'; c.fillRect(off + 54, y + 13, 3, 3); c.fillRect(off + 66, y + 13, 3, 3);
    }
  });
}

function textures(g) {
  // дымка: сверху светлее, к дну темнее
  mk(g, 'sea_haze', 64, 256, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, 'rgba(120,220,255,0.55)'); gr.addColorStop(0.5, 'rgba(20,110,160,0.25)'); gr.addColorStop(1, 'rgba(0,30,60,0.45)');
    c.fillStyle = gr; c.fillRect(0, 0, w, h);
  });
  // широкий рассеянный луч: мягкие края по ширине и затухание к низу
  mk(g, 'sea_ray', 512, 720, (c, w, h) => {
    c.filter = 'blur(28px)';
    for (const [k, a] of [[1, 0.35], [0.6, 0.35], [0.3, 0.3]]) {
      const gr = c.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, `rgba(200,245,255,${a})`); gr.addColorStop(0.55, `rgba(200,245,255,${a * 0.45})`); gr.addColorStop(1, 'rgba(200,245,255,0)');
      c.fillStyle = gr;
      const top = w * 0.18 * k, bot = w * 0.42 * k;
      c.beginPath(); c.moveTo(w / 2 - top, 0); c.lineTo(w / 2 + top, 0); c.lineTo(w / 2 + bot, h); c.lineTo(w / 2 - bot, h); c.closePath(); c.fill();
    }
    c.filter = 'none';
  });
  // блик ряби: рваная сетка светлых линий в мягком овале
  mk(g, 'sea_caustic', 160, 160, (c, w, h) => {
    c.save(); c.beginPath(); c.arc(w / 2, h / 2, w / 2, 0, 7); c.clip();
    const rg = c.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
    rg.addColorStop(0, 'rgba(210,255,255,0.35)'); rg.addColorStop(1, 'rgba(210,255,255,0)');
    c.fillStyle = rg; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(220,255,255,0.8)'; c.lineWidth = 3; c.lineJoin = 'round';
    let seed = 7; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 9; i++) { c.beginPath(); let x = r() * w, y = r() * h; c.moveTo(x, y); for (let j = 0; j < 4; j++) { x += (r() - 0.5) * 60; y += (r() - 0.5) * 60; c.quadraticCurveTo(x + (r() - 0.5) * 30, y + (r() - 0.5) * 30, x, y); } c.stroke(); }
    c.restore();
  });
  // водоросль с воздушными пузырями (замена, пока нет растрового спрайта)
  mk(g, 'sea_weed', 120, 220, (c, w, h) => {
    c.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      const x0 = w / 2 + (i - 2) * 12; c.strokeStyle = i % 2 ? '#2a8a6a' : '#3aa880'; c.lineWidth = 7;
      c.beginPath(); c.moveTo(x0, h); c.bezierCurveTo(x0 - 20, h * 0.6, x0 + 25, h * 0.35, x0 + (i - 2) * 6, 30 + i * 8); c.stroke();
    }
    for (let i = 0; i < 6; i++) { const x = w / 2 + Math.sin(i * 2.1) * 28, y = 40 + i * 24; c.fillStyle = 'rgba(190,250,255,0.75)'; c.beginPath(); c.arc(x, y, 9 - i * 0.6, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x - 3, y - 3, 2.5, 0, 7); c.fill(); }
  });
}
