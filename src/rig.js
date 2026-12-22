// Персонаж-«кукла»: части тела во вложенных контейнерах, снаряжение крепится к тем же костям
// и анимируется вместе с ними.
import { PART, LOOKS } from './tex.js';

// Текстура из Qwen крупнее процедурной, но с тем же положением сустава — масштабируем к размеру части.
export const fit = (o, part) => {
  const p = PART[part], src = o.texture.getSourceImage();
  o.setOrigin(p.px / p.w, p.py / p.h);
  const k = src.width && src.width !== p.w ? p.w / src.width : 1;
  o.setScale(k);
  return o;
};
const img = (scene, key, part) => fit(scene.add.image(0, 0, key), part);

export class Rig {
  constructor(scene, x, y, look, scale = 1) {
    this.scene = scene;
    this.look = look;
    this.L = LOOKS[look];
    this.root = scene.add.container(x, y);
    this.shadow = scene.add.image(0, 0, 'shadow').setScale(1.3 * scale, 1.2);
    this.root.add(this.shadow);
    this.body = scene.add.container(0, 0).setScale(scale);
    this.root.add(this.body);
    this.scale = scale;
    this.facing = 1;
    this.t = 0;
    this.walkPhase = 0;
    this.action = null; // {type, t, dur}
    this.dead = false;

    const k = look;
    const limb = (part, gearPart) => {
      const c = scene.add.container(0, 0);
      c.add(img(scene, `${k}_${part}`, part));
      if (gearPart) { c.gear = img(scene, `${k}_${part}`, part).setVisible(false); c.add(c.gear); }
      return c;
    };
    // ноги
    this.thighB = limb('thigh'); this.shinB = limb('shin', true); this.thighB.add(this.shinB); this.shinB.y = 48;
    this.thighF = limb('thigh'); this.shinF = limb('shin', true); this.thighF.add(this.shinF); this.shinF.y = 48;
    // руки
    this.uarmB = limb('uarm'); this.farmB = limb('farm', true); this.uarmB.add(this.farmB); this.farmB.y = 40;
    this.uarmF = limb('uarm'); this.farmF = limb('farm', true); this.uarmF.add(this.farmF); this.farmF.y = 40;
    // корпус и голова
    this.torso = scene.add.container(0, 0);
    this.torso.add(img(scene, `${k}_torso`, 'torso'));
    this.torso.gear = img(scene, `${k}_torso`, 'torso').setVisible(false); this.torso.add(this.torso.gear);
    this.head = scene.add.container(0, -76);
    this.head.add(img(scene, `${k}_head`, 'head'));
    this.head.gear = img(scene, `${k}_head`, 'head').setVisible(false); this.head.add(this.head.gear);
    this.torso.add(this.head);
    // оружие в передней руке, щит — в задней
    this.weapon = img(scene, '__DEFAULT', 'weapon').setVisible(false);
    this.weapon.y = 44; this.weapon.rotation = 1.35; this.farmF.add(this.weapon);
    this.shield = img(scene, '__DEFAULT', 'shield').setVisible(false);
    this.shield.y = 40; this.shield.x = 4; this.farmB.add(this.shield);

    const hipY = -100;
    this.hip = scene.add.container(0, hipY);
    // подол мантии/табарда висит на бёдрах поверх ног
    this.skirt = img(scene, '__DEFAULT', 'skirt').setVisible(false);
    this.hip.add([this.uarmB, this.thighB, this.torso, this.thighF, this.skirt, this.uarmF]);
    this.uarmB.setPosition(-4, -70); this.uarmF.setPosition(4, -70);
    this.thighB.setPosition(-5, 0); this.thighF.setPosition(5, 0);
    // задние конечности чуть темнее
    [this.thighB, this.shinB, this.uarmB, this.farmB].forEach((c) => c.list.forEach((o) => o.setTint?.(0xb8b0a8)));
    this.shield.setTint(0xffffff);
    this.body.add(this.hip);

    if (this.L.weapon) this.setWeapon(`g_${this.L.weapon}`);
  }

  get x() { return this.root.x; }
  set x(v) { this.root.x = v; }
  get y() { return this.root.y; }
  set y(v) { this.root.y = v; }

  setWeapon(key) { if (key && this.scene.textures.exists(key)) fit(this.weapon.setTexture(key).setVisible(true), 'weapon'); else this.weapon.setVisible(false); }
  setShield(key) { if (key && this.scene.textures.exists(key)) fit(this.shield.setTexture(key).setVisible(true), 'shield'); else this.shield.setVisible(false); }
  setGear(slot, key, skirtKey) {
    if (slot === 'chest') { if (skirtKey && this.scene.textures.exists(skirtKey)) fit(this.skirt.setTexture(skirtKey).setVisible(true), 'skirt'); else this.skirt.setVisible(false); }
    const part = { helm: 'head', chest: 'torso', gloves: 'farm', boots: 'shin' }[slot];
    const set = (c) => { if (key) fit(c.gear.setTexture(key).setVisible(true), part); else c.gear.setVisible(false); };
    if (slot === 'helm') { // шлем по размеру головы: уменьшаем вокруг центра головы
      set(this.head);
      if (key) { const g = this.head.gear, p = PART.head, HS = 0.8; g.setScale(g.scaleX * HS); g.y = (p.py - p.h * 0.45) * (HS - 1); }
    }
    if (slot === 'chest') set(this.torso);
    if (slot === 'gloves') { set(this.farmF); set(this.farmB); this.farmB.gear.setTint(0xb8b0a8); }
    if (slot === 'boots') { set(this.shinF); set(this.shinB); this.shinB.gear.setTint(0xb8b0a8); }
  }

  face(dir) { if (dir && dir !== this.facing && !this.dead) { this.facing = dir; this.body.scaleX = this.scale * dir; } }

  play(type, dur) { this.action = { type, t: 0, dur }; }

  flash(color = 0xff4040) {
    const all = this.allImages();
    all.forEach((o) => o.setTintFill?.(color));
    this.scene.time.delayedCall(70, () => this.restoreTint());
  }
  allImages() {
    const out = [];
    const walk = (c) => c.list.forEach((o) => (o.list ? walk(o) : out.push(o)));
    walk(this.body);
    return out;
  }
  restoreTint() {
    if (!this.body.scene) return;
    this.allImages().forEach((o) => o.clearTint?.());
    [this.thighB, this.shinB, this.uarmB, this.farmB].forEach((c) => c.list.forEach((o) => o !== this.shield && o.setTint?.(0xb8b0a8)));
    if (this.tintAll) this.allImages().forEach((o) => o.setTint(this.tintAll));
  }

  die() {
    this.dead = true;
    this.scene.tweens.add({ targets: this.body, angle: -84 * this.facing, y: -16, duration: 420, ease: 'Quad.in' });
    this.scene.tweens.add({ targets: this.root, alpha: 0, delay: 900, duration: 600, onComplete: () => this.destroy() });
  }
  destroy() { this.root.destroy(); }

  // moving: скорость по x (абсолютная), dt в секундах
  update(dt, moving) {
    if (this.dead) return;
    this.t += dt;
    if (this.frozen) return; // сбит ловушкой: положение задаёт твин
    const s = Math.min(1, moving / 160);
    if (moving > 5) this.walkPhase += dt * (6 + moving * 0.03);
    const p = this.walkPhase;
    const sw = Math.sin(p);
    // базовая поза: ходьба/дыхание
    let tf = -sw * 0.55 * s, tb = sw * 0.55 * s;
    let sf = Math.max(0, Math.sin(p - 1.2)) * 0.7 * s + 0.05, sb = Math.max(0, -Math.sin(p - 1.2)) * 0.7 * s + 0.05;
    let af = sw * 0.35 * s - 0.15, ab = -sw * 0.4 * s + 0.1;
    let ff = -0.5, fb = -0.6;
    let bob = Math.abs(Math.cos(p)) * 6 * s + Math.sin(this.t * 2.4) * 1.5 * (1 - s);
    let lean = 0.06 * s;

    let wr = 1.35;
    const a = this.action;
    if (a) {
      a.t += dt;
      const k = Math.min(1, a.t / a.dur);
      const ease = (x) => 1 - Math.pow(1 - x, 3);
      if (a.type === 'slash' || a.type === 'throw') {
        // замах за голову → удар вперёд
        if (k < 0.4) { const q = ease(k / 0.4); af = lerp(af, -3.7, q); ff = lerp(ff, -0.9, q); lean = lerp(lean, -0.12, q); wr = lerp(1.35, 2.9, q); }
        else { const q = ease((k - 0.4) / 0.6); af = lerp(-3.7, a.type === 'throw' ? -1.6 : -0.6, q); ff = lerp(-0.9, -0.15, q); lean = lerp(-0.12, 0.22, q); wr = lerp(2.9, 1.6, q); }
        if (k > 0.85) { const q = (k - 0.85) / 0.15; af = lerp(af, -0.15, q); ff = lerp(ff, -0.5, q); lean = lerp(lean, 0.06, q); wr = lerp(wr, 1.35, q); }
      } else if (a.type === 'spin') {
        af = -1.57; ab = 1.2; lean = 0;
        this.body.scaleX = this.scale * this.facing * Math.cos(k * Math.PI * 2 * a.turns);
      } else if (a.type === 'slam') {
        if (k < 0.45) { const q = ease(k / 0.45); af = ab = lerp(0, -3.1, q); bob += q * 10; }
        else { const q = ease((k - 0.45) / 0.55); af = ab = lerp(-3.1, -0.6, q); bob -= (1 - q) * 18; tf = tb = 0.3 * (1 - q); }
      } else if (a.type === 'cry') {
        const q = Math.sin(k * Math.PI); af = -2.6 * q; ab = -2.3 * q; ff = fb = -0.3; lean = -0.15 * q; wr = lerp(1.35, 2.9, q);
      } else if (a.type === 'stab') {
        const q = Math.sin(k * Math.PI); af = lerp(af, -1.6, q); ff = lerp(ff, 0, q); lean = 0.18 * q;
      } else if (a.type === 'cast') {
        const q = Math.sin(k * Math.PI); af = -1.9 * q; ff = -0.4; lean = -0.08 * q;
      }
      if (k >= 1) { this.action = null; this.body.scaleX = this.scale * this.facing; }
    }
    this.weapon.rotation = wr;
    this.thighF.rotation = tf; this.thighB.rotation = tb;
    this.skirt.rotation = (tf + tb) * 0.35; this.skirt.scaleX = this.skirt.scaleY * (1 + Math.min(0.25, Math.abs(tf - tb) * 0.25));
    this.shinF.rotation = sf; this.shinB.rotation = sb;
    this.uarmF.rotation = af; this.uarmB.rotation = ab;
    this.farmF.rotation = ff; this.farmB.rotation = fb;
    this.hip.y = -100 - bob * 0.6 - (this.fly ? (this.flyH || 60) - Math.sin(this.t * 3) * 10 : 0);
    if (!this.frozen) this.body.rotation = this.lean || 0; // наклон против ветра
    this.torso.rotation = lean;
    this.head.rotation = -lean * 0.5;
  }
}

const lerp = (a, b, t) => a + (b - a) * t;

// Цельный спрайт (монстры, жители): дыхание, шаг, выпад, взмах, падение.
// Арт нарисован лицом влево; flipDefault=true значит «смотрит влево».

// ---- процедурная ходьба: 8 кадров деформации цельного спрайта (ноги, таз, плечи) ----
const WALK_N = 8, WALK_PAD = 30;
export function walkFrames(scene, key) {
  const wk = `${key}__walk`;
  if (scene.textures.exists(wk)) return wk;
  const src = scene.textures.get(key).getSourceImage();
  const W = src.width, H = src.height, FW = W + WALK_PAD * 2, FH = H + WALK_PAD * 2;
  const c0 = document.createElement('canvas'); c0.width = W; c0.height = H;
  const g0 = c0.getContext('2d', { willReadFrequently: true }); g0.drawImage(src, 0, 0);
  const S = g0.getImageData(0, 0, W, H).data;
  const hip = Math.floor(H * 0.57), foot = Math.floor(H * 0.99);
  // середина тела на уровне бёдер
  let sx = 0, n = 0; for (let x = 0; x < W; x++) if (S[(hip * W + x) * 4 + 3] > 40) { sx += x; n++; }
  const midHip = n ? sx / n : W / 2;
  const out = document.createElement('canvas'); out.width = FW * WALK_N; out.height = FH;
  const go = out.getContext('2d'); const D = go.createImageData(FW * WALK_N, FH); const O = D.data;
  for (let i = 0; i < WALK_N; i++) {
    const ph = (2 * Math.PI * i) / WALK_N, sn = Math.sin(ph), cs = Math.cos(ph);
    const sway = 5 * sn, bob = 4 * Math.abs(sn) - 2;
    for (let py = 0; py < FH; py++) {
      const Y = py - WALK_PAD;
      const t = Math.min(1, Math.max(0, (Y - hip) / (foot - hip)));
      const up = Math.min(1, Math.max(0, (hip - Y) / hip));
      const counter = -6 * sn * Math.pow(up, 1.5);
      for (let px = 0; px < FW; px++) {
        const X = px - WALK_PAD;
        const side = X < midHip ? -1 : 1;
        const dx = 16 * sn * side * t;
        const lift = Math.max(0, cs * side) * 12 * t * t;
        const tilt = Y > hip * 0.7 ? 0.035 * sn * (X - midHip) * (1 - t) : 0;
        const fx = X - dx - sway * (1 - up) - counter, fy = Y + lift + bob * (1 - t) - tilt;
        const x0 = Math.floor(fx), y0 = Math.floor(fy);
        if (x0 < 0 || y0 < 0 || x0 >= W - 1 || y0 >= H - 1) continue;
        const ax = fx - x0, ay = fy - y0, o = (py * FW * WALK_N + i * FW + px) * 4;
        const i00 = (y0 * W + x0) * 4, i10 = i00 + 4, i01 = i00 + W * 4, i11 = i01 + 4;
        for (let ch = 0; ch < 4; ch++) {
          O[o + ch] = (S[i00 + ch] * (1 - ax) + S[i10 + ch] * ax) * (1 - ay) + (S[i01 + ch] * (1 - ax) + S[i11 + ch] * ax) * ay;
        }
      }
    }
  }
  go.putImageData(D, 0, 0);
  const tex = scene.textures.addCanvas(wk, out);
  for (let i = 0; i < WALK_N; i++) tex.add(i, 0, i * FW, 0, FW, FH);
  return wk;
}

export class Puppet {
  constructor(scene, x, y, key, height, opts = {}) {
    this.scene = scene;
    this.root = scene.add.container(x, y);
    const src = scene.textures.get(key).getSourceImage();
    this.k = height / src.height;
    this.shadow = scene.add.image(0, 0, 'shadow').setScale(Math.max(1, (src.width * this.k) / 90), 1.2);
    this.img = scene.add.image(0, 0, key).setOrigin(0.5, 1).setScale(this.k);
    this.body = scene.add.container(0, 0, [this.img]);
    this.root.add([this.shadow, this.body]);
    this.facesLeft = opts.facesLeft !== false;
    this.facing = -1; this.t = Math.random() * 6; this.walk = 0; this.action = null; this.dead = false;
    this.fly = !!opts.fly; this.tintAll = opts.tint || null;
    this.baseKey = key; this.walkKey = null;
    if (opts.walk) this.makeWalk();
    this.applyFlip();
  }
  makeWalk() { try { this.walkKey = walkFrames(this.scene, this.baseKey); } catch (e) { this.walkKey = null; } this.walkFrame = -1; }
  get x() { return this.root.x; } set x(v) { this.root.x = v; }
  get y() { return this.root.y; } set y(v) { this.root.y = v; }
  applyFlip() { this.img.scaleX = this.k * (this.facesLeft ? -this.facing : this.facing); }
  // смена облика (например, синий/жёлтый/оранжевый комплект героя)
  setKey(key, height) {
    const src = this.scene.textures.get(key).getSourceImage();
    this.k = height / src.height; this.img.setTexture(key); this.img.setScale(this.k); this.applyFlip();
    this.baseKey = key; if (this.walkKey) this.makeWalk();
    this.shadow.setScale(Math.max(1, (src.width * this.k) / 90), 1.2);
  }
  face(d) { if (d && d !== this.facing && !this.dead) { this.facing = d; this.applyFlip(); } }
  play(type, dur) { this.action = { type, t: 0, dur }; }
  flash(color = 0xffffff) { this.img.setTintFill(color); this.scene.time.delayedCall(70, () => this.restoreTint()); }
  restoreTint() { if (!this.img.scene) return; this.img.clearTint(); if (this.tintAll) this.img.setTint(this.tintAll); }
  die() {
    this.dead = true;
    this.scene.tweens.add({ targets: this.body, angle: 80 * -this.facing, y: -10, duration: 420, ease: 'Quad.in' });
    this.scene.tweens.add({ targets: this.root, alpha: 0, delay: 900, duration: 600, onComplete: () => this.destroy() });
  }
  destroy() { this.root.destroy(); }
  update(dt, moving) {
    if (this.dead) return;
    this.t += dt;
    if (this.frozen) { this.body.y = (this.jumpY || 0); return; } // сбит с ног: поворот задаёт твин
    const s = Math.min(1, moving / 140);
    if (moving > 5) this.walk += dt * (5 + moving * 0.03);
    let bob = Math.abs(Math.sin(this.walk)) * 8 * s;
    let rot = Math.sin(this.walk) * 0.05 * s;
    // кадры ходьбы: при движении — деформированные кадры, в покое — исходный спрайт
    if (this.walkKey) {
      const f = moving > 20 && !this.action ? Math.floor((((this.walk % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) / (2 * Math.PI) * WALK_N) % WALK_N : -1;
      if (f !== this.walkFrame) {
        this.walkFrame = f;
        if (f < 0) this.img.setTexture(this.baseKey).setOrigin(0.5, 1);
        else { const src = this.scene.textures.get(this.baseKey).getSourceImage(); this.img.setTexture(this.walkKey, f).setOrigin(0.5, 1 - WALK_PAD / (src.height + WALK_PAD * 2)); }
      }
      if (f >= 0) { bob *= 0.35; rot *= 0.3; }
    }
    let sx = 1, sy = 1 + Math.sin(this.t * 2.2) * 0.015 * (1 - s);
    let lunge = 0;
    const a = this.action;
    if (a) {
      a.t += dt; const k = Math.min(1, a.t / a.dur);
      if (a.type === 'cast' || a.type === 'cry') { const q = Math.sin(k * Math.PI); sy += 0.06 * q; sx -= 0.03 * q; }
      else if (a.type === 'spin') { const ph = k * (a.turns || 2) * Math.PI * 2; sx = Math.cos(ph); rot = 0; }
      else { // удар: замах назад, выпад вперёд
        if (k < 0.4) { const q = k / 0.4; rot = -0.12 * q; lunge = -10 * q; }
        else { const q = Math.sin(((k - 0.4) / 0.6) * Math.PI); rot = 0.2 * q; lunge = 26 * q; }
      }
      if (k >= 1) this.action = null;
    }
    const fy = this.fly ? -(this.flyH || 60) + Math.sin(this.t * (this.flyH > 60 ? 2 : 3)) * (this.flyH > 60 ? 16 : 10) : 0;
    this.body.y = -bob + fy + (this.jumpY || 0);
    this.body.x = lunge * this.facing;
    this.body.rotation = rot * this.facing + (this.lean || 0);
    this.img.scaleY = this.k * sy;
    this.img.scaleX = this.k * sx * (this.facesLeft ? -this.facing : this.facing);
    if (this.fly) this.shadow.setAlpha(0.6);
  }
}
