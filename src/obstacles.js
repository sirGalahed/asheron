// Ловушки и препятствия на дорогах: ловушки, расщелина с колонной, нажимная плита и стена,
// расщелина с верёвкой, книги на пьедесталах, павшие герои. Спрайты одни на все края.
import { LANE_TOP, LANE_BOT, SEG, VILLAGE_W, BIOMES, SECRETS, CAMP, AREAS, villageX, bossX, depthScale } from './world.js';
import { H, bus, stats, cls } from './state.js';
import { makeItem, rollRarity } from './items.js';
import { BOOKS1, BOOKS2 } from './books.js';
import { BOOKS3 } from './camp3.js';

const MID = Math.round((LANE_TOP + LANE_BOT) / 2);
const ART = () => window.ASH_ART || {};
// простая детерминированная случайность: одинаковая раскладка у всех игроков
const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const T_STYLE = { fontFamily: 'Georgia, serif', fontSize: '19px', color: '#f3dca0', stroke: '#1b130d', strokeThickness: 5, align: 'center' };

const TRAPS = ['spikes', 'boulder', 'blade', 'poison'];
const TRAP_H = Math.round((LANE_BOT - LANE_TOP) * 0.8), TRAP_L = 230;

export class Obstacles {
  constructor(scene) { this.g = scene; this.traps = []; this.bars = []; this.items = []; this.rocks = []; }

  flag(id) { return ((H.s.areas ||= {})[`ob_${id}`] || 0); }
  setFlag(id, v) { (H.s.areas ||= {})[`ob_${id}`] = v; }

  // занятые места на дороге края: деревня, тайники, переходы, босс
  busy(bi) {
    const g = this.g, out = [];
    SECRETS.forEach((s) => { if (s.biome === bi) out.push(villageX(bi) + VILLAGE_W + s.dx); });
    (g.portals || []).forEach((p) => { if (!p.A && p.x > villageX(bi) && p.x < villageX(bi) + SEG) out.push(p.x); });
    out.push(villageX(bi) + VILLAGE_W + 60, bossX(bi) - 1000);
    return out;
  }

  build() {
    const g = this.g;
    BIOMES.forEach((B, bi) => {
      const r = rng(1000 + bi * 97 + CAMP * 13);
      const taken = this.busy(bi).map((x) => ({ x, pad: 380 }));
      const free = (x, pad) => taken.every((t) => Math.abs(t.x - x) > Math.max(pad, t.pad));
      const place = (pad, lo = 3800, hi = 12200) => {
        for (let k = 0; k < 60; k++) { const x = Math.round(villageX(bi) + lo + r() * (hi - lo)); if (free(x, pad)) { taken.push({ x, pad }); return x; } }
        return null;
      };
      // главное препятствие края
      const kinds = ['column', 'plate', 'rope'];
      const major = kinds[(bi + CAMP) % 3];
      const mx = place(700, 4500, 10500);
      if (mx) this.makeBarrier(`${CAMP}_${bi}_${major}`, major, mx);
      // в 3-м и 5-м крае — второе препятствие
      if (bi >= 2) { const k2 = kinds[(bi + CAMP + 1) % 3], x2 = place(700, 5000, 11800); if (x2) this.makeBarrier(`${CAMP}_${bi}_${k2}2`, k2, x2); }
      { const x = place(420); if (x) this.makeTrap(x, Math.round(LANE_TOP + 35 + r() * (LANE_BOT - LANE_TOP - 70)), TRAPS[Math.floor(r() * TRAPS.length)]); }
      const bx = place(450); if (bx) this.makeBook(`${CAMP}_${bi}`, bx, (CAMP === 3 ? BOOKS3 : CAMP === 2 ? BOOKS2 : BOOKS1)[bi]);
      for (let i = 0; i < 2; i++) { const x = place(420); if (x) this.makeFallen(`${CAMP}_${bi}_${i}`, x, Math.round(LANE_TOP + 40 + r() * (LANE_BOT - LANE_TOP - 60)), Math.floor(r() * 3)); }
    });
    // по одной ловушке на каждой боковой дороге и в пещерах
    AREAS.forEach((A, i) => {
      const r = rng(5000 + i * 31 + CAMP * 7);
      const x = Math.round(A.x0 + 700 + r() * Math.max(200, A.len - 1600));
      this.makeTrap(x, Math.round(LANE_TOP + 35 + r() * (LANE_BOT - LANE_TOP - 70)), TRAPS[Math.floor(r() * TRAPS.length)]);
    });
  }

  sprite(x, y, key, h, depth) {
    const im = this.g.add.image(x, y, key).setOrigin(0.5, 1).setDepth(depth ?? y);
    if (ART()[key]) im.setScale(h / im.height);
    return im;
  }
  label(x, y, text) { return this.g.add.text(x, y, text, T_STYLE).setOrigin(0.5).setDepth(4000).setAlpha(0); }

  // ---- ловушки: квадратная пунктирная зона в треть дороги; шипы, валун, маятник, ядовитое облако ----
  makeTrap(x, y, kind = 'spikes') {
    const zone = this.g.add.graphics().setDepth(-14);
    y = MID; // зона перекрывает 80% дороги
    const t = { x, y, a: TRAP_H / 2, b: TRAP_L / 2, zone, kind, armed: true, spr: null, t: 0 };
    if (kind === 'blade') {
      // маятник висит наверху, поднят влево
      t.len = 470; t.pivot = { x, y: y - t.len - 20 };
      t.spr = this.g.add.image(t.pivot.x, t.pivot.y, 'ob_blade').setOrigin(0.5, 0.03).setDepth(y + 2).setAngle(135);
      if (ART().ob_blade) t.spr.setScale((t.len + 60) / t.spr.height);
    }
    this.drawZone(t);
    this.traps.push(t);
  }
  drawZone(t) {
    const z = t.zone; z.clear();
    z.lineStyle(3, t.kind === 'poison' ? 0x8ad040 : 0xd84a2a, 0.8);
    const a = t.a, b = t.b, x0 = t.x - b, y0 = t.y - a, L = b * 2, Hh = a * 2, d = 10;
    const dash = (xa, ya, xb, yb) => { const n = Math.hypot(xb - xa, yb - ya), k = Math.floor(n / d); for (let i = 0; i < k; i += 2) { const f0 = i / k, f1 = Math.min(1, (i + 1) / k); z.lineBetween(xa + (xb - xa) * f0, ya + (yb - ya) * f0, xa + (xb - xa) * f1, ya + (yb - ya) * f1); } };
    dash(x0, y0, x0 + L, y0); dash(x0 + L, y0, x0 + L, y0 + Hh); dash(x0 + L, y0 + Hh, x0, y0 + Hh); dash(x0, y0 + Hh, x0, y0);
  }
  hurt(frac, text, col = '#ff6040') {
    const g = this.g, s = H.s, st = stats(), dmg = Math.round(st.maxHp * frac);
    s.hp = Math.max(1, s.hp - dmg);
    g.floatText(g.hero.x, g.hy - 200, `${text} −${dmg}`, col, 26);
  }
  // ловушка сбивает и отбрасывает врага: урон, полёт по дуге, лежит и встаёт
  throwEnemy(e, dir, frac, dist) {
    const g = this.g;
    if (e.hp <= 0) return;
    const big = e.def.boss || e.def.champ;
    g.hitEnemy(e, Math.max(1, Math.round(e.maxHp * (big ? frac * 0.25 : frac))));
    if (big || e.hp <= 0) return;
    const r = e.rig, body = r.body || r.root, x0 = e.x, st = { q: 0 };
    e.stun = Math.max(e.stun || 0, 1.9); r.frozen = true; e.leap = null;
    g.tweens.killTweensOf(body);
    g.tweens.add({ targets: st, q: 1, duration: 520, ease: 'Quad.out', onUpdate: () => {
      if (e.hp <= 0) return;
      e.x = x0 + dir * dist * st.q;
      const y = -Math.sin(st.q * Math.PI) * 120; r.jumpY = y; body.y = y;
      body.angle = 85 * dir * Math.min(1, st.q * 1.4);
    }, onComplete: () => {
      r.jumpY = 0; body.y = 0;
      g.time.delayedCall(1100, () => { if (e.hp <= 0 || !body.scene) return; g.tweens.add({ targets: body, angle: 0, duration: 260, onComplete: () => { r.frozen = false; } }); });
    } });
  }
  springTrap(t) {
    const g = this.g;
    t.armed = false; t.zone.clear();
    if (t.kind === 'spikes') {
      t.t = 14;
      t.spr = this.sprite(t.x, t.y + t.a + 10, 'ob_spikes', 150, t.y + 2);
      const sx = t.spr.scaleX, sy = t.spr.scaleY; t.spr.setScale(sx * 0.2, sy * 0.2);
      g.tweens.add({ targets: t.spr, scaleX: sx, scaleY: sy, duration: 120, ease: 'Back.easeOut' });
      this.hurt(0.5, 'Шипы!'); g.invuln = 0; g.knockDown(-g.hero.facing || -1); g.cameras.main.shake(160, 0.0025);
    }
    // валун и маятник бьют всегда: герой застывает на месте до удара
    if (t.kind === 'boulder' || t.kind === 'blade') this.pin = { x: g.hero.x, y: g.hy, t: 3.5 };
    if (t.kind === 'boulder') {
      t.t = 12;
      // валун падает из-за верхнего края экрана и катится влево за край
      const cam = g.cameras.main, R = 95;
      const b = g.add.image(t.x + 160, cam.scrollY - 220, 'ob_boulder').setOrigin(0.5, 0.5).setDepth(t.y + 3);
      if (ART().ob_boulder) b.setScale((R * 2) / b.height);
      const o = { spr: b, t, hit: false, R };
      this.rocks.push(o);
      g.tweens.add({ targets: b, y: t.y - R + 10, duration: 520, ease: 'Quad.in', onComplete: () => {
        g.cameras.main.shake(220, 0.0025);
        g.tweens.add({ targets: b, y: t.y - R - 30, duration: 140, yoyo: true, ease: 'Quad.out' });
        const dist = b.x - (cam.scrollX - 300);
        g.tweens.add({ targets: b, x: cam.scrollX - 300, angle: -360 * dist / (Math.PI * R * 2), duration: dist / 0.9, ease: 'Linear', onComplete: () => { b.destroy(); this.rocks = this.rocks.filter((q) => q !== o); } });
      } });
    }
    if (t.kind === 'blade') {
      t.t = 7;
      // маятник с шипами: удар по дуге, как клюшкой, отбрасывает вправо
      t.swing = true;
      g.tweens.add({ targets: t.spr, angle: -80, duration: 760, ease: 'Sine.in', onComplete: () => {
        g.tweens.add({ targets: t.spr, angle: 135, duration: 1900, delay: 300, ease: 'Sine.inOut', onComplete: () => { t.swing = false; } });
      } });
      t.hitDone = false;
    }
    if (t.kind === 'poison') {
      t.t = 10;
      const puffs = [];
      for (let i = 0; i < 7; i++) {
        const p = g.add.image(t.x + (Math.random() - 0.5) * 110, t.y - 40 - Math.random() * 90, ART().ob_cloud ? 'ob_cloud' : 'fx_glow').setDepth(t.y + 4).setAlpha(0);
        if (ART().ob_cloud) p.setScale((120 + Math.random() * 80) / p.height); else p.setTint(0x7ad040).setScale(2 + Math.random() * 1.5).setBlendMode('ADD');
        puffs.push(p);
        g.tweens.add({ targets: p, alpha: ART().ob_cloud ? 0.85 : 0.55, y: p.y - 30, duration: 500, delay: i * 60, yoyo: true, hold: 2200, onComplete: () => p.destroy() });
      }
      g.poison = { t: 5, dps: stats().maxHp * 0.06 };
      g.floatText(g.hero.x, g.hy - 200, 'Отравление!', '#8ad040', 26);
    }
  }

  // ---- барьеры поперёк дороги ----
  makeBarrier(id, kind, x) {
    const g = this.g, w = kind === 'plate' ? 200 : kind === 'rope' ? 460 : 230;
    const b = { id, kind, x, x0: x - w / 2, x1: x + w / 2, py: MID, open: !!this.flag(id) };
    if (kind !== 'plate') {
      const big = kind === 'rope' ? 2 : 1; // расщелина под верёвкой — вдвое крупнее
      b.chasm = this.sprite(x, LANE_BOT + 34 + 116 * (big - 1), 'ob_chasm', (LANE_BOT - LANE_TOP + 70) * big, -15).setFlipX(true);
      if (!ART().ob_chasm) b.chasm.setDisplaySize((w + 30), (LANE_BOT - LANE_TOP + 90) * big);
      if (big > 1) { b.x0 = x - b.chasm.displayWidth * 0.36; b.x1 = x + b.chasm.displayWidth * 0.36; }
    }
    if (kind === 'column') {
      // колонна стоит вплотную к расщелине слева, вытянута вверх; падает вправо поперёк пропасти
      b.col = g.add.image(0, b.py, 'ob_col').setOrigin(0.5, 1).setDepth(b.py - 1);
      if (ART().ob_col) b.col.setScale(330 / b.col.height);
      b.colW = b.col.displayWidth * 0.45; b.colX = b.x0 - b.col.displayWidth * 0.3; b.col.setX(b.colX);
      if (b.open) this.layColumn(b);
    }
    if (kind === 'rope') {
      b.open = true;
      b.posts = [this.sprite(b.x0 - 150, b.py + 6, 'ob_post', 370, b.py - 4), this.sprite(b.x1 + 30, b.py + 6, 'ob_post', 370, b.py - 4)];
      b.rope = g.add.graphics().setDepth(b.py + 2);
      const top = b.py - 335;
      b.rope.lineStyle(5, 0x6a4a28, 1);
      const pts = []; for (let i = 0; i <= 24; i++) { const k = i / 24; pts.push({ x: b.x0 - 150 + k * (b.x1 - b.x0 + 180), y: top + Math.sin(k * Math.PI) * 30 }); }
      b.rope.strokePoints(pts);
      b.ropeTop = top;
    }
    if (kind === 'plate') {
      // большая плита слева; огромная решётка из двух звеньев по диагонали перекрывает всю дорогу
      const px = x - 720;
      b.plate = g.add.image(px, MID, 'ob_plate').setOrigin(0.5).setDepth(-14);
      b.plate.setScale(390 / b.plate.width);
      b.plateAt = { x: px, y: MID };
      const H = 420, k = H / 262, SW = 147 * k, DROP = 75 * k, top0 = LANE_TOP - 30;
      b.lift = H - 70;
      b.grid = [0, 1].map((i) => {
        const low = top0 + DROP * (i + 1); // нижний (правый) край звена
        const im = g.add.image(x + (i - 0.5) * (SW - 6), low + 6, 'ob_portc').setOrigin(0.5, 1).setFlipX(true).setDepth(low);
        if (ART().ob_portc) im.setScale(k); else im.setDisplaySize(SW, H);
        im.baseY = low + 6; im.baseD = low;
        return im;
      });
      b.chains = g.add.graphics().setDepth(LANE_TOP - 6);
      this.placeGrid(b, b.open ? 1 : 0);
    }
    this.bars.push(b);
  }
  // q: 0 — опущена, 1 — поднята; цепи тянутся от верхних углов звеньев за край экрана
  placeGrid(b, q) {
    const G = this.g.cameras.main;
    b.chains.clear();
    for (const im of b.grid) {
      im.y = im.baseY - (im.baseY - G.scrollY + 80) * q;
      im.setDepth(q > 0.6 ? LANE_TOP - 8 : im.baseD);
      const w = im.displayWidth, h = im.displayHeight, sk = 75 * (h / 262);
      for (const s of [-1, 1]) {
        const cx = im.x + s * w * 0.4, cy = im.y - h + (s > 0 ? sk : 0) * 0.92 + 6;
        const top = Math.min(G.scrollY - 40, cy - 500);
        for (let y = cy, n = 0; y > top; y -= 13, n++) {
          if (n % 2) { b.chains.fillStyle(0x2a2522, 1); b.chains.fillRect(cx - 2, y - 8, 4, 12); }
          else { b.chains.lineStyle(3, 0x5c534c, 1); b.chains.strokeEllipse(cx, y - 2, 9, 14); }
        }
      }
    }
  }
  layColumn(b) { b.col.setAngle(90).setY(b.py + b.colW * 0.55); }
  openBarrier(b, silent) {
    const g = this.g;
    b.open = true; this.setFlag(b.id, 1);
    if (b.kind === 'column') {
      if (silent) return this.layColumn(b);
      // поворот на 90° вправо вокруг основания, оседает на свою ширину и подпрыгивает от удара
      g.tweens.add({ targets: b.col, angle: 90, duration: 760, ease: 'Quad.in', onComplete: () => {
        g.cameras.main.shake(260, 0.0025);
        g.tweens.add({ targets: b.col, y: b.py + b.colW * 0.55, duration: 160, ease: 'Quad.in', onComplete: () => {
          g.tweens.add({ targets: b.col, y: b.py + b.colW * 0.55 - 22, duration: 130, yoyo: true, ease: 'Quad.out', onComplete: () => b.col.setY(b.py + b.colW * 0.55) });
        } });
      } });
      g.floatText(b.x, b.py - 220, 'Колонна рухнула через пропасть', '#ffd88a', 22);
    }
    if (b.kind === 'plate') {
      if (silent) return this.placeGrid(b, 1);
      b.plate.setTint(0xffc070);
      const st = { q: 0 };
      g.cameras.main.shake(300, 0.0025);
      g.tweens.add({ targets: st, q: 1, duration: 2400, ease: 'Sine.inOut', onUpdate: () => this.placeGrid(b, st.q) });
      g.floatText(b.x, b.py - 300, 'Решётка поднимается на цепях', '#ffd88a', 22);
    }
  }

  makeBook(id, x, book) {
    if (!book) return;
    const im = this.sprite(x, LANE_TOP + 4, 'ob_book', 190, LANE_TOP + 2);
    const glow = this.g.add.image(x, LANE_TOP - 120, 'fx_glow').setTint(0xffd080).setBlendMode('ADD').setScale(1.4).setAlpha(0.35).setDepth(LANE_TOP + 3);
    this.items.push({ kind: 'book', book, x, ay: LANE_TOP + 25, name: book.title, im, glow, label: this.label(x, LANE_TOP - 230, `Книга: ${book.title}`) });
  }

  makeFallen(id, x, y, v) {
    const looted = !!this.flag(`fh${id}`);
    const im = this.sprite(x, y + 18, `ob_fallen_${v}`, 92, y - 6);
    if (Math.random() < 0.5) im.setFlipX(true);
    if (looted) im.setTint(0x8a8078);
    const o = { kind: 'fallen', id, x, ay: y, name: 'Павший герой', im, off: looted, label: this.label(x, y - 130, '') };
    this.items.push(o);
  }

  // спрятать/показать всё, что нарисовано препятствиями (на подъёме Столпа их видно быть не должно)
  setShown(v) {
    const vis = (o) => { if (o && typeof o.setVisible === 'function' && o.scene) o.setVisible(v); };
    for (const list of [this.traps, this.bars, this.items]) for (const o of list) for (const val of Object.values(o)) { if (Array.isArray(val)) val.forEach(vis); else vis(val); }
  }

  // после смены сложности или нового круга: состояние берём из сохранения
  resync() {
    for (const b of this.bars) {
      if (b.kind === 'rope') continue;
      b.open = !!this.flag(b.id);
      if (b.kind === 'column') { if (b.open) this.layColumn(b); else b.col.setAngle(0).setY(b.py); }
      if (b.kind === 'plate') { this.placeGrid(b, b.open ? 1 : 0); if (!b.open) b.plate.clearTint(); }
    }
    for (const n of this.items) if (n.kind === 'fallen') { n.off = !!this.flag(`fh${n.id}`); if (n.off) n.im.setTint(0x8a8078); else n.im.clearTint(); }
  }

  interact(n) {
    const g = this.g;
    if (n.kind === 'obstacle') { this.openBarrier(n.ob); return; }
    if (n.kind === 'book') return bus.emit('dialog', { name: n.book.title, lines: n.book.lines, page: true });
    if (n.kind === 'fallen') {
      n.off = true; n.label.setAlpha(0); n.im.setTint(0x8a8078); this.setFlag(`fh${n.id}`, 1);
      if (Math.random() < 0.8) {
        const lvl = g.zoneLevel(n.x);
        g.dropLoot(n.x, n.ay, 'item', makeItem(lvl, Math.max(1, rollRarity(0.15)), null, cls()));
        g.floatText(n.x, n.ay - 120, 'Снаряжение павшего', '#d8c8a0', 20);
      } else g.floatText(n.x, n.ay - 120, 'Здесь уже побывали мародёры', '#a89878', 20);
    }
  }

  // ограничение движения героя: пропасти, стены, верёвка. Возвращает [x, y]
  constrain(ox, nx, ny) {
    if (this.off) return [nx, ny];
    if (this.pin) return [this.pin.x, this.pin.y];
    const g = this.g;
    this.hang = false;
    if (g.area) return [nx, ny];
    for (const b of this.bars) {
      if (nx < b.x0 - 200 || nx > b.x1 + 200) continue;
      // герой уже по другую сторону (пришёл телепортом) — путь открыт
      if (!b.open && ox > b.x1 + 5) this.openBarrier(b, true);
      const inside = (x) => x > b.x0 && x < b.x1;
      if (!b.open) {
        if (ox <= b.x0 && nx > b.x0 - 24) { nx = b.x0 - 24; this.hint(b); }
        continue;
      }
      // по колонне, по проходу в стене и на верёвке — только по горизонтали
      if (inside(nx) || (inside(ox) && inside(nx))) {
        if (!inside(ox) && Math.abs(ny - b.py) > 8) {
          // подходим к краю и выравниваемся по мостику
          nx = ox <= b.x0 ? Math.min(nx, b.x0) : Math.max(nx, b.x1);
          ny += Math.sign(b.py - ny) * Math.min(Math.abs(b.py - ny), 9);
        } else ny = b.py;
        if (b.kind === 'rope' && inside(nx)) this.hang = true;
      }
    }
    return [nx, ny];
  }
  hint(b) {
    if (this.hintT > 0) return; this.hintT = 3;
    const t = b.kind === 'column' ? 'Пропасть. Подойдите к колонне у края.' : 'Стена перекрывает путь. Где-то рядом должна быть нажимная плита.';
    bus.emit('toast', t);
  }

  update(dt) {
    const g = this.g;
    if (this.off) return;
    if (this.pin) {
      this.pin.t -= dt;
      if (this.pin.t <= 0) this.pin = null;
      else { g.hero.x = this.pin.x; g.hy = this.pin.y; g.moveTarget = null; }
    }
    const hx = g.hero.x, hy = g.hy;
    this.hintT = Math.max(0, (this.hintT || 0) - dt);
    for (const t of this.traps) {
      if (Math.abs(hx - t.x) > 900) continue;
      if (t.kind === 'blade' && t.swing && !t.hitDone && Math.abs(t.spr.angle) < 14) {
        t.hitDone = true; this.pin = null; this.hurt(0.3, 'Маятник!');
        for (const e of g.enemies) if (Math.abs(e.x - t.x) < t.b + 80 && Math.abs(e.y - t.y) < t.a + 50) this.throwEnemy(e, 1, 0.3, 300);
        g.hero.x += 130; g.cameras.main.shake(140, 0.0025);
      }
      if (!t.armed) {
        t.t -= dt;
        if (t.t <= 0 && !t.swing) { t.armed = true; if (t.kind === 'spikes') { t.spr?.destroy(); t.spr = null; } this.drawZone(t); }
        continue;
      }
      if (Math.abs(hx - t.x) < t.b && Math.abs(hy - t.y) < t.a && g.jumpY === 0 && !(g.heroDown > 0) && !g.dashing) this.springTrap(t);
    }
    for (const o of this.rocks) {
      if (o.spr.y > o.t.y - o.R * 1.6) for (const e of g.enemies) {
        if (e.hp > 0 && !(o.hitE ||= new Set()).has(e) && Math.abs(e.x - o.spr.x) < o.R * 0.9 && Math.abs(e.y - o.t.y) < o.t.a + 60) { o.hitE.add(e); this.throwEnemy(e, -1, 0.5, 340); }
      }
      if (o.hit) continue;
      if (o.spr.x - hx < o.R * 0.8 && o.spr.y > o.t.y - o.R * 1.6) {
        o.hit = true; this.pin = null; this.hurt(0.5, 'Валун!'); g.invuln = 0; g.knockDown(-1); g.cameras.main.shake(200, 0.0025);
      }
    }
    if (g.poison) {
      g.poison.t -= dt; H.s.hp = Math.max(1, H.s.hp - g.poison.dps * dt);
      g.hero.root?.list?.forEach?.((c) => c.setTint?.(0x9adf70));
      if (g.poison.t <= 0) { g.poison = null; g.hero.root?.list?.forEach?.((c) => c.clearTint?.()); }
    }
    if (g.area) return;
    for (const b of this.bars) {
      if (b.kind === 'plate' && !b.open && Math.abs(hx - b.plateAt.x) / 190 + Math.abs(hy - b.plateAt.y) / 80 < 1) this.openBarrier(b);
      // колонна падает сама, когда герой подходит к расщелине
      if (b.kind === 'column' && !b.open && hx > b.colX - 230 && hx < b.colX + 20) this.openBarrier(b);
    }
  }
}

// заготовки на случай, если растровых спрайтов нет
export function obstacleTextures(scene, mk) {
  mk(scene, 'ob_spikes', 120, 90, (c) => { c.fillStyle = '#4a4038'; c.fillRect(10, 60, 100, 26); c.fillStyle = '#9a9088'; for (let i = 0; i < 7; i++) { c.beginPath(); c.moveTo(18 + i * 14, 62); c.lineTo(25 + i * 14, 8 + (i % 2) * 14); c.lineTo(32 + i * 14, 62); c.fill(); } });
  mk(scene, 'ob_plate', 110, 50, (c) => { c.fillStyle = '#5a5248'; c.beginPath(); c.ellipse(55, 25, 50, 20, 0, 0, 7); c.fill(); c.strokeStyle = '#ff9a40'; c.lineWidth = 3; c.beginPath(); c.ellipse(55, 25, 24, 9, 0, 0, 7); c.stroke(); });
  mk(scene, 'ob_book', 110, 190, (c) => { c.fillStyle = '#6a6258'; c.fillRect(35, 70, 40, 110); c.fillRect(20, 170, 70, 18); c.fillStyle = '#d8c8a0'; c.fillRect(15, 52, 80, 24); });
  for (let v = 0; v < 3; v++) mk(scene, `ob_fallen_${v}`, 160, 70, (c) => { c.fillStyle = ['#6a6a70', '#5a4a6a', '#6a5a3a'][v]; c.beginPath(); c.ellipse(80, 45, 66, 18, 0, 0, 7); c.fill(); c.fillStyle = '#d8d0c0'; c.beginPath(); c.arc(22, 38, 12, 0, 7); c.fill(); });
  mk(scene, 'ob_col', 90, 330, (c) => { c.fillStyle = '#8a8478'; c.fillRect(25, 20, 40, 290); c.fillStyle = '#6a6458'; c.fillRect(12, 300, 66, 28); c.fillRect(15, 8, 60, 18); });
  mk(scene, 'ob_col_down', 360, 70, (c) => { c.fillStyle = '#8a8478'; c.fillRect(10, 20, 340, 40); c.fillStyle = '#6a6458'; c.fillRect(0, 14, 24, 52); });
  mk(scene, 'ob_chasm', 240, 260, (c) => { c.fillStyle = '#050304'; c.beginPath(); c.moveTo(40, 0); c.lineTo(200, 0); c.lineTo(230, 260); c.lineTo(10, 260); c.fill(); c.strokeStyle = '#3a2a1a'; c.lineWidth = 8; c.stroke(); });
  mk(scene, 'ob_post', 40, 260, (c) => { c.fillStyle = '#5a3a1a'; c.fillRect(14, 0, 12, 260); });
  mk(scene, 'ob_portc', 147, 262, (c) => { c.strokeStyle = '#4a3a2e'; c.lineWidth = 8; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(8 + i * 26, 75 - i * 15 + 10); c.lineTo(8 + i * 26, 255 - i * 15); c.stroke(); } for (let j = 0; j < 7; j++) { c.beginPath(); c.moveTo(4, 90 + j * 25); c.lineTo(143, 15 + j * 25); c.stroke(); } });
}
