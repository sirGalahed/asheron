// Ловушки и препятствия на дорогах: ловушки, расщелина с колонной, нажимная плита и стена,
// расщелина с верёвкой, книги на пьедесталах, павшие герои. Спрайты одни на все края.
import { LANE_TOP, LANE_BOT, SEG, VILLAGE_W, BIOMES, SECRETS, CAMP, villageX, bossX, depthScale } from './world.js';
import { H, bus, stats, cls } from './state.js';
import { makeItem, rollRarity } from './items.js';
import { BOOKS1, BOOKS2 } from './books.js';

const MID = Math.round((LANE_TOP + LANE_BOT) / 2);
const ART = () => window.ASH_ART || {};
// простая детерминированная случайность: одинаковая раскладка у всех игроков
const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const T_STYLE = { fontFamily: 'Georgia, serif', fontSize: '19px', color: '#f3dca0', stroke: '#1b130d', strokeThickness: 5, align: 'center' };

export class Obstacles {
  constructor(scene) { this.g = scene; this.traps = []; this.bars = []; this.items = []; }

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
      for (let i = 0; i < 3; i++) { const x = place(420); if (x) this.makeTrap(x, Math.round(LANE_TOP + 25 + r() * (LANE_BOT - LANE_TOP - 45))); }
      const bx = place(450); if (bx) this.makeBook(`${CAMP}_${bi}`, bx, (CAMP === 2 ? BOOKS2 : BOOKS1)[bi]);
      for (let i = 0; i < 2; i++) { const x = place(420); if (x) this.makeFallen(`${CAMP}_${bi}_${i}`, x, Math.round(LANE_TOP + 40 + r() * (LANE_BOT - LANE_TOP - 60)), Math.floor(r() * 3)); }
    });
  }

  sprite(x, y, key, h, depth) {
    const im = this.g.add.image(x, y, key).setOrigin(0.5, 1).setDepth(depth ?? y);
    if (ART()[key]) im.setScale(h / im.height);
    return im;
  }
  label(x, y, text) { return this.g.add.text(x, y, text, T_STYLE).setOrigin(0.5).setDepth(4000).setAlpha(0); }

  // ---- ловушка: пунктирная зона, срабатывает под ногами ----
  makeTrap(x, y) {
    const zone = this.g.add.graphics().setDepth(-14);
    const t = { x, y, rx: 74, ry: 26, zone, armed: true, spr: null, t: 0 };
    this.drawZone(t);
    this.traps.push(t);
  }
  drawZone(t) {
    const z = t.zone; z.clear();
    z.lineStyle(3, 0xd84a2a, 0.75);
    const n = 28;
    for (let i = 0; i < n; i += 2) {
      const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
      z.lineBetween(t.x + Math.cos(a0) * t.rx, t.y + Math.sin(a0) * t.ry, t.x + Math.cos(a1) * t.rx, t.y + Math.sin(a1) * t.ry);
    }
  }
  springTrap(t) {
    const g = this.g, s = H.s, st = stats();
    t.armed = false; t.t = 14; t.zone.clear();
    t.spr = this.sprite(t.x, t.y + 22, 'ob_spikes', 130, t.y + 2);
    t.spr.setScale(t.spr.scaleX * 0.2, t.spr.scaleY * 0.2);
    g.tweens.add({ targets: t.spr, scaleX: t.spr.scaleX * 5, scaleY: t.spr.scaleY * 5, duration: 120, ease: 'Back.easeOut' });
    const dmg = Math.round(st.maxHp * 0.5);
    s.hp = Math.max(1, s.hp - dmg);
    g.floatText(g.hero.x, g.hy - 200, `Ловушка! −${dmg}`, '#ff6040', 26);
    g.invuln = 0; g.knockDown(-g.hero.facing || -1);
    g.cameras.main.shake(160, 0.008);
  }

  // ---- барьеры поперёк дороги ----
  makeBarrier(id, kind, x) {
    const g = this.g, w = kind === 'plate' ? 150 : 230;
    const b = { id, kind, x, x0: x - w / 2, x1: x + w / 2, py: MID, open: !!this.flag(id) };
    if (kind !== 'plate') {
      b.chasm = this.sprite(x, LANE_BOT + 34, 'ob_chasm', LANE_BOT - LANE_TOP + 70, -15);
      if (!ART().ob_chasm) b.chasm.setDisplaySize(w + 30, LANE_BOT - LANE_TOP + 90);
    }
    if (kind === 'column') {
      b.colUp = this.sprite(b.x0 - 170, LANE_TOP - 6, 'ob_col', 330, LANE_TOP - 8);
      b.colDown = this.sprite(x, b.py + 34, 'ob_col_down', 120, b.py - 2);
      if (ART().ob_col_down) b.colDown.setDisplaySize(w + 120, (w + 120) * b.colDown.height / b.colDown.width);
      b.colUp.setVisible(!b.open); b.colDown.setVisible(b.open);
      b.npc = { kind: 'obstacle', ob: b, x: b.x0 - 170, ay: LANE_TOP + 25, name: 'Уронить колонну', label: this.label(b.x0 - 170, LANE_TOP - 360, 'Уронить колонну'), off: b.open };
      this.items.push(b.npc);
    }
    if (kind === 'rope') {
      b.open = true;
      b.posts = [this.sprite(b.x0 - 14, b.py + 6, 'ob_post', 370, b.py - 4), this.sprite(b.x1 + 14, b.py + 6, 'ob_post', 370, b.py - 4)];
      b.rope = g.add.graphics().setDepth(b.py + 2);
      const top = b.py - 335;
      b.rope.lineStyle(5, 0x6a4a28, 1);
      const pts = []; for (let i = 0; i <= 20; i++) { const k = i / 20; pts.push({ x: b.x0 - 14 + k * (b.x1 - b.x0 + 28), y: top + Math.sin(k * Math.PI) * 16 }); }
      b.rope.strokePoints(pts);
      b.ropeTop = top;
    }
    if (kind === 'plate') {
      const px = b.x0 - 380;
      b.plate = this.sprite(px, b.py + 26, 'ob_plate', 64, -14);
      b.plateAt = { x: px, y: b.py };
      b.wall = this.sprite(x, LANE_BOT + 40, b.open ? 'ob_wall_open' : 'ob_wall', 380, b.open ? b.py - 3 : LANE_BOT + 30);
    }
    this.bars.push(b);
  }
  openBarrier(b, silent) {
    const g = this.g;
    b.open = true; this.setFlag(b.id, 1);
    if (b.kind === 'column') {
      b.npc.off = true; b.npc.label.setAlpha(0);
      if (silent) { b.colUp.setVisible(false); b.colDown.setVisible(true); return; }
      g.tweens.add({ targets: b.colUp, angle: 80, alpha: 0, duration: 520, ease: 'Quad.in', onComplete: () => b.colUp.setVisible(false) });
      b.colDown.setVisible(true).setAlpha(0);
      g.tweens.add({ targets: b.colDown, alpha: 1, delay: 380, duration: 200, onComplete: () => g.cameras.main.shake(200, 0.01) });
      g.floatText(b.x, b.py - 200, 'Колонна рухнула через пропасть', '#ffd88a', 22);
    }
    if (b.kind === 'plate') {
      b.wall.setTexture('ob_wall_open').setDepth(b.py - 3);
      if (ART().ob_wall_open) b.wall.setScale(380 / b.wall.height);
      if (!silent) { g.cameras.main.shake(260, 0.006); g.floatText(b.x, b.py - 260, 'Часть стены отъехала в сторону', '#ffd88a', 22); }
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
    const o = { kind: 'fallen', id, x, ay: y, name: 'Павший герой', im, off: looted, label: this.label(x, y - 130, 'Павший герой') };
    this.items.push(o);
  }

  // после смены сложности или нового круга: состояние берём из сохранения
  resync() {
    for (const b of this.bars) {
      if (b.kind === 'rope') continue;
      b.open = !!this.flag(b.id);
      if (b.kind === 'column') { b.colUp.setVisible(!b.open).setAngle(0).setAlpha(1); b.colDown.setVisible(b.open).setAlpha(1); b.npc.off = b.open; }
      if (b.kind === 'plate') { b.wall.setTexture(b.open ? 'ob_wall_open' : 'ob_wall').setDepth(b.open ? b.py - 3 : LANE_BOT + 30); if (ART().ob_wall) b.wall.setScale(380 / b.wall.height); }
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
    const t = b.kind === 'column' ? 'Пропасть. Колонну слева можно уронить через неё.' : 'Стена перекрывает путь. Где-то рядом должна быть нажимная плита.';
    bus.emit('toast', t);
  }

  update(dt) {
    const g = this.g, hx = g.hero.x, hy = g.hy;
    this.hintT = Math.max(0, (this.hintT || 0) - dt);
    if (g.area) return;
    for (const t of this.traps) {
      if (!t.armed) {
        t.t -= dt;
        if (t.t <= 0) { t.armed = true; t.spr?.destroy(); t.spr = null; this.drawZone(t); }
        continue;
      }
      if (Math.abs(hx - t.x) > t.rx) continue;
      const k = ((hx - t.x) / t.rx) ** 2 + ((hy - t.y) / t.ry) ** 2;
      if (k < 1 && g.jumpY === 0 && !(g.heroDown > 0) && !g.dashing) this.springTrap(t);
    }
    for (const b of this.bars) {
      if (b.kind === 'plate' && !b.open && Math.abs(hx - b.plateAt.x) < 60 && Math.abs(hy - b.plateAt.y) < 34) this.openBarrier(b);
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
  mk(scene, 'ob_wall', 240, 380, (c) => { c.fillStyle = '#5a5248'; c.beginPath(); c.moveTo(60, 0); c.lineTo(200, 40); c.lineTo(200, 380); c.lineTo(40, 340); c.fill(); });
  mk(scene, 'ob_wall_open', 240, 380, (c) => { c.fillStyle = '#5a5248'; c.beginPath(); c.moveTo(60, 0); c.lineTo(200, 40); c.lineTo(200, 160); c.lineTo(40, 120); c.fill(); c.fillRect(40, 300, 160, 70); });
}
