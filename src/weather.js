import { bus } from './state.js';
// Редкая погода: раз в несколько минут в крае может начаться дождь, метель, пепелопад, песчаная буря…
// Рисуется поверх мира (без прокрутки), в подземельях её нет.
const KINDS = {
  rain:   { title: 'дождь', name: 'Начинается дождь', n: 170, col: 0x9ab4d0, a: 0.55, vx: -120, vy: 1300, len: 26, w: 2, veil: [0x20304a, 0.22] },
  storm:  { title: 'гроза', name: 'Гроза над Пределом', n: 200, col: 0xb8a0ff, a: 0.6, vx: -260, vy: 1500, len: 30, w: 2, veil: [0x140a24, 0.32], flash: 0xd8c8ff },
  snow:   { title: 'метель', name: 'Метель на перевале', n: 220, col: 0xffffff, a: 0.85, vx: -340, vy: 160, size: [2, 5], wob: 40, veil: [0xc8d8f0, 0.18] },
  ash:    { title: 'пеплопад', name: 'С неба падает пепел', n: 170, col: 0x9a8a80, a: 0.8, vx: -60, vy: 90, size: [2, 4], wob: 30, veil: [0x401810, 0.2], ember: 0.18 },
  embers: { title: 'огненный дождь', name: 'Пепельный дождь из углей', n: 120, col: 0xff8a30, a: 0.9, vx: 40, vy: -70, size: [2, 3], wob: 50, veil: [0x3a0a00, 0.18], add: true },
  leaves: { title: 'листопад', name: 'Ветер срывает рыжую листву', n: 60, col: 0xc0642a, a: 0.9, vx: -260, vy: 120, size: [4, 7], wob: 60, veil: [0x302010, 0.08] },
  fog:    { title: 'туман', name: 'С болот ползёт туман', n: 0, veil: [0xa8b8a0, 0.32] },
  sand:   { title: 'песчаная буря', name: 'Поднимается песчаная буря', n: 240, col: 0xe0b070, a: 0.6, vx: -900, vy: 40, len: 18, w: 2, wob: 30, veil: [0xc08a40, 0.38] },
  glass:  { title: 'стеклянная буря', name: 'Ветер несёт стеклянную пыль', n: 150, col: 0xd8f4ff, a: 0.9, vx: -520, vy: 30, size: [1, 3], wob: 20, veil: [0x80b0d0, 0.12], add: true },
  eclipse:{ title: 'затмение', name: 'Солнце меркнет: затмение', n: 80, col: 0xffc060, a: 0.7, vx: 0, vy: -40, size: [1, 3], wob: 30, veil: [0x100808, 0.45], add: true },
};
const BY_BIOME = {
  forest: ['rain', 'leaves'], swamp: ['fog', 'rain'], mountains: ['snow'], ash: ['ash', 'embers'], edge: ['storm'],
  oasis: ['rain', 'sand'], canyon: ['sand'], buried: ['sand'], glass: ['glass', 'sand'], sunnecro: ['eclipse', 'sand'],
};

export class Weather {
  constructor(scene) {
    this.s = scene; this.cur = null; this.k = 0; this.t = 0;
    this.next = 120 + Math.random() * 180; // первая — не раньше двух минут
    this.veil = scene.add.rectangle(0, 0, 4000, 2000, 0, 0).setOrigin(0).setScrollFactor(0).setDepth(4990);
    this.g = scene.add.graphics().setScrollFactor(0).setDepth(4991);
    this.ga = scene.add.graphics().setScrollFactor(0).setDepth(4992).setBlendMode('ADD');
    this.p = [];
    this.flashT = 4;
  }
  start(kind) {
    const K = KINDS[kind]; if (!K) return;
    this.cur = kind; this.K = K; this.t = 40 + Math.random() * 40; this.k = 0;
    const W = this.s.scale.width, H = this.s.scale.height;
    this.p = Array.from({ length: K.n }, () => ({ x: Math.random() * W, y: Math.random() * H, r: K.size ? K.size[0] + Math.random() * (K.size[1] - K.size[0]) : 0, ph: Math.random() * 7, sp: 0.7 + Math.random() * 0.6, e: K.ember && Math.random() < K.ember }));
    this.veil.setFillStyle(K.veil[0], 0);
    bus.emit('toast', `Надвигается ${K.title}`);
  }
  stop() { this.cur = null; this.p = []; this.g.clear(); this.ga.clear(); this.veil.setAlpha(0); }
  // biomeId — текущий край; inside — в подземелье
  update(dt, biomeId, inside) {
    if (inside) { if (this.cur) this.stop(); this.next = Math.max(this.next, 30); return; }
    if (!this.cur) {
      this.next -= dt;
      if (this.next <= 0) {
        this.next = 150 + Math.random() * 240;
        const pool = BY_BIOME[biomeId];
        if (pool && Math.random() < 0.35) this.start(pool[Math.floor(Math.random() * pool.length)]);
      }
      return;
    }
    const K = this.K, W = this.s.scale.width, H = this.s.scale.height;
    this.t -= dt;
    // плавное начало и конец
    this.k = this.t > 3 ? Math.min(1, this.k + dt / 4) : Math.max(0, this.t / 3);
    if (this.t <= 0) { this.stop(); return; }
    this.veil.setSize(W, H).setFillStyle(K.veil[0], K.veil[1] * this.k).setAlpha(1);
    const g = K.add ? this.ga : this.g; this.g.clear(); this.ga.clear();
    const show = Math.round(this.p.length * this.k), tm = this.s.time.now / 1000;
    for (let i = 0; i < show; i++) {
      const q = this.p[i];
      q.x += K.vx * q.sp * dt + (K.wob ? Math.sin(tm * 2 + q.ph) * K.wob * dt : 0);
      q.y += K.vy * q.sp * dt;
      if (q.y > H + 30) { q.y = -20; q.x = Math.random() * (W + 300); }
      if (q.y < -30) { q.y = H + 20; q.x = Math.random() * W; }
      if (q.x < -40) q.x += W + 80; if (q.x > W + 40) q.x -= W + 80;
      const col = q.e ? 0xff7a20 : K.col;
      if (K.len) { g.lineStyle(K.w, col, K.a); const l = K.len * q.sp, n = Math.hypot(K.vx, K.vy); g.lineBetween(q.x, q.y, q.x - (K.vx / n) * l, q.y - (K.vy / n) * l); }
      else { g.fillStyle(col, K.a); g.fillCircle(q.x, q.y, q.r); }
    }
    if (K.flash) {
      this.flashT -= dt;
      if (this.flashT <= 0) {
        this.flashT = 3 + Math.random() * 6;
        const f = this.s.add.rectangle(0, 0, W, H, K.flash, 0.5 * this.k).setOrigin(0).setScrollFactor(0).setDepth(4993).setBlendMode('ADD');
        this.s.tweens.add({ targets: f, alpha: 0, duration: 380, onComplete: () => f.destroy() });
      }
    }
  }
}
