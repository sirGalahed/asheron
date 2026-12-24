// Игровая сцена: широкая дорога (псевдо-3D), пять краёв, деревни, бой, лут, тайны.
import Phaser from 'phaser';
import { VIEW_H, GROUND_TOP, LANE_TOP, LANE_BOT, SEG, VILLAGE_W, BIOMES, MONSTERS, VILLAGE_NPCS, WORLD_LEN, ELDER, RUMORS, SECRETS, ENDING, CAMP, villageX, villageLayout, biomeOf, inVillage, bossX, depthScale, AREAS, areaAt, diffName, MAX_DIFF, LINKS, EXIT, BOSS_AT, wallX, roadLevel, CLIMB } from './world.js';
import { CLASSES } from './classes.js';
import { Weather } from './weather.js';
import { Obstacles } from './obstacles.js';
import { Arena } from './arena.js';
import { Sea, pierTextures } from './sea.js';
import { Tide } from './tide.js';
import { Sky, cloudRoadTextures } from './sky.js';
import { Climb } from './climb.js';
import { RARITY, makeItem, UNIQUES, rollRarity, EPOCH_BY_ID, SLOTS, classSlots, setLootBiome, setLootDiff } from './items.js';
import { buildTextures } from './tex.js';
import { Rig, Puppet } from './rig.js';
import { castSkill } from './skills.js';
import { heroVoice, bossRoar } from './audio.js';
import { BOSS_SPECIAL2 } from './camp2.js';
import { BOSS_SPECIAL3, MON_FALLBACK3 } from './camp3.js';
import { fgTexture, FG_H } from './tex.js';
import { Stacks, RES_CAP } from './buffs.js';
import { sfx, castSound, setMusic } from './audio.js';
import { NET, sendState } from './net.js';
import { pickAllowed, num, H, bus, stats, skillStats, skillDefOf, xpNeed, addToBag, save, rnd, rint, pick, refreshShop, cls, equipped } from './state.js';
import { logError } from './guard.js';

export const G = { paused: false, scene: null };
const ell = (a, x, y) => Math.hypot(a.x - x, (a.y - y) * 2.2);
const clampY = (y) => (CLIMB.on ? Phaser.Math.Clamp(y, CLIMB.top, CLIMB.bot) : Phaser.Math.Clamp(y, LANE_TOP, LANE_BOT));
const ART = () => window.ASH_ART || {};

// дальние приёмы боссов краёв: снаряд (бросок/с неба) или удар из-под земли, цвет круга
const BOSS_SPECIAL = {
  grosh: [{ p: 'keg', c: 0xff8a2a, throw: true, sc: 0.45 }, { p: 'roots', c: 0x6ac040, sc: 0.75 }],
  hydra: [{ p: 'acid', c: 0xc8e040, throw: true, sc: 0.4 }, { p: 'geyser', c: 0x40a8ff, sc: 0.9 }],
  giant: [{ p: 'boulder', c: 0xd0d0d8, throw: true, sc: 0.6 }, { p: 'icicle', c: 0x80e0ff, sc: 0.85 }],
  emberlord: [{ p: 'lava', c: 0xff4a1a, throw: true, sc: 0.5 }, { p: 'pillar', c: 0xffd040, sc: 0.95 }],
  guardian: [{ p: 'spear', c: 0xb070ff, throw: true, sky: true, sc: 0.7 }, { p: 'bones', c: 0xf0e8d0, sc: 0.8 }],
  ...BOSS_SPECIAL2,
  ...BOSS_SPECIAL3,
};
export class GameScene extends Phaser.Scene {
  constructor() { super('game'); }

  preload() {
    // арт из Qwen (если собран) подменяет процедурные текстуры по ключу
    const art = ART();
    // в памяти — большие фоны только текущего края; остальные грузятся при переходе (ensureBiome)
    const bi0 = biomeOf(H.s.x || 0);
    this.deferArt = new Set();
    BIOMES.forEach((B, i) => { if (i !== bi0) this.biomeKeys(i).forEach((k) => this.deferArt.add(k)); });
    Object.keys(art).forEach((k) => { if (this.deferArt.has(k)) return; if ((!k.startsWith('it_') || /^it_[a-z]+$/.test(k)) && !k.startsWith('ico_') && !k.startsWith('ui_')) this.load.image(k, art[k]); });
    // фон подземелья — отдельным файлом
    this.load.image(`dng_${bi0}`, this.dngUrl(bi0));
    this.load.on('progress', (p) => window.__loadProg?.(p));
    this.load.on('loaderror', (f) => { (this.dngBad ||= {})[f.key] = 1; });
  }

  // ---- «В группу!»: кто сейчас играет в этой кампании ----
  groupTargets() {
    const pre = CAMP > 1 ? `c${CAMP}:` : '', out = [];
    for (const [, p] of NET.peers) {
      const st = p.st; if (!st || typeof st.k !== 'string' || typeof st.x !== 'number') continue;
      if (pre ? !st.k.startsWith(pre) : /^c\d:/.test(st.k) || st.k.startsWith('arena')) continue;
      const id = st.k.slice(pre.length), A = id === 'm' ? null : AREAS.find((a) => a.id === id);
      if (id !== 'm' && !A) continue;
      out.push({ n: String(st.n || 'Странник').slice(0, 24), id, A, x: st.x, y: st.y, where: A ? A.name : BIOMES[biomeOf(st.x)]?.name || '' });
    }
    return out;
  }
  joinGroup(t) {
    if (!t) return;
    this.usePortal({ to: { x: t.x + 70, y: t.y, A: t.A } });
    bus.emit('toast', `Вы рядом с игроком ${t.n}.`);
  }

  // ---- память: тяжёлые картинки держим только для текущего края ----
  dngUrl(i) { return CAMP > 1 ? `img/c${CAMP}/dng_${i}.jpg` : `img/dng_${i}.jpg`; }
  biomeKeys(i) { const A = ART(); return [`bg_${i}`, `vbg_${i}`, `near_${i}`, `ravine_${i}`].filter((k) => A[k]).concat(`dng_${i}`); }
  biomeReady(i) { return this.biomeKeys(i).every((k) => this.textures.exists(k) || this.dngBad?.[k]); }
  ensureBiome(i, cb) {
    if (this.biomeReady(i)) return cb();
    (this.biomeWait ||= []).push({ i, cb });
    const A = ART();
    this.biomeKeys(i).forEach((k) => {
      if (this.textures.exists(k) || this.loadingKeys?.has(k)) return;
      (this.loadingKeys ||= new Set()).add(k); this.deferArt.delete(k);
      this.load.image(k, k.startsWith('dng_') ? this.dngUrl(i) : A[k]);
    });
    // ждём конца загрузки, даже если загрузчик уже занят чем-то другим (фон арены)
    if (!this.biomeHook) {
      this.biomeHook = true;
      this.load.once('complete', () => {
        this.biomeHook = false;
        this.loadingKeys.clear();
        const w = this.biomeWait; this.biomeWait = [];
        w.forEach((q) => (this.biomeReady(q.i) ? q.cb() : this.ensureBiome(q.i, q.cb)));
      });
      if (!this.load.isLoading()) this.load.start();
    }
  }
  // выгрузить задники и большие фоны всех краёв, кроме текущего
  unloadOtherBiomes() {
    const keep = +String(this.curKey).split('_')[0];
    Object.keys(this.sets).forEach((key) => {
      const b = +key.split('_')[0]; if (b === keep) return;
      const set = this.sets[key];
      set.layers.forEach((l) => { const tk = l.fg ? l.s.texture.key : null; l.s.destroy(); if (tk && this.textures.exists(tk)) this.textures.remove(tk); });
      delete this.sets[key];
    });
    BIOMES.forEach((B, i) => { if (i === keep) return; this.biomeKeys(i).forEach((k) => { if (this.textures.exists(k) && !this.loadingKeys?.has(k)) { this.textures.remove(k); this.deferArt.add(k); } }); });
  }

  create() {
    G.scene = this;
    setLootDiff(H.s.diff || 0);
    buildTextures(this);
    const W = this.scale.width;
    this.laneTop = LANE_TOP; this.laneBot = LANE_BOT;

    // ---- задники всех краёв (видим только текущий); боковые пути строятся по запросу ----
    this.sets = {};
    this.vignette = this.add.image(0, 0, 'vignette').setOrigin(0).setScrollFactor(0).setDepth(4990).setDisplaySize(W, VIEW_H).setVisible(false);
    this.sun = this.add.image(W * 0.72, 300, 'sun').setScrollFactor(0).setDepth(-99.5).setScale(1.4).setAlpha(0.7);
    this.weather = new Weather(this);
    // сохранение внутри бокового пути — возвращаемся ко входу на дороге
    if ((H.s.seg || 9000) !== SEG) { // сохранение со старой длиной дорог: ставим героя в деревню того же края
      const ob = Math.floor((H.s.x || 0) / (H.s.seg || 9000));
      if (H.s.x < (H.s.seg || 9000) * BIOMES.length) H.s.x = villageX(Math.min(BIOMES.length - 1, ob)) + Math.min(VILLAGE_W - 200, Math.max(300, H.s.x % (H.s.seg || 9000)));
      H.s.tpBack = null; H.s.seg = SEG;
    }
    if ((H.s.wv || 1) < 3) { // планировка дорог и деревень изменилась: героя — в деревню его края
      const A1 = areaAt(H.s.x), ob = A1 ? A1.bi : Math.min(BIOMES.length - 1, Math.floor(H.s.x / SEG));
      if (A1 || inVillage(H.s.x)) H.s.x = villageX(ob) + 420;
      H.s.tpBack = null; H.s.wv = 3;
    }
    const A0 = areaAt(H.s.x); if (A0) { H.s.x = A0.entry + 80; H.s.y = LANE_TOP + 60; }
    this.cur = -1; this.curKey = null; this.area = null; this.showBiome(biomeOf(H.s.x), true);

    // ---- деревни ----
    this.npcs = []; this.lights = [];
    BIOMES.forEach((B, vi) => this.buildVillage(vi));
    this.buildBiomeDecor();
    this.portals = []; this.buildPortals();
    this.arena = new Arena(this);
    this.obs = new Obstacles(this);
    this.time.delayedCall(50, () => this.placeBackPortal());

    // ---- герой ----
    const s = H.s;
    this.hy = clampY(s.y || 600);
    this.makeHero(s.x, this.hy);
    this.jumpY = 0; this.jumpV = 0;
    this.cds = {}; this.castLock = 0; this.buff = null; this.shieldFx = null; this.guard = null;
    this.potionCd = { hp: 0, mana: 0 };
    this.moveTarget = null; this.pendingNpc = null; this.invuln = 0;
    this.enemies = []; this.projectiles = []; this.zones = []; this.loot = []; this.minions = []; this.corpses = []; this.caches = [];
    this.resetSpawns();
    this.ambush = 10; this.saveT = 0; this.hudT = 0;
    this.refreshCaches();
    this.obs.build();
    if (BIOMES.some((B) => B.underwater || B.tides)) { this.sea = new Sea(this); this.sea.build(); }
    if (BIOMES.some((B) => B.tides)) this.tide = new Tide(this);
    if (BIOMES.some((B) => B.wind || B.gaps)) { this.sky = new Sky(this); this.sky.build(); }
    if (BIOMES.some((B) => B.vertical)) this.climb = new Climb(this);

    const cam = this.cameras.main;
    this.setBounds(null);
    cam.startFollow(this.hero.root, true, 0.12, 0);
    cam.setFollowOffset(-60, 0);
    cam.scrollY = 0;

    // ---- ввод ----
    this.keys = this.input.keyboard.addKeys('LEFT,RIGHT,UP,DOWN,A,D,W,S,E,ENTER,SPACE,T');
    this.input.on('pointerdown', (p) => {
      if (G.paused) return;
      const wx = p.worldX, wy = p.worldY;
      const npc = this.npcs.find((n) => Math.abs(n.x - wx) < 80 && wy < LANE_TOP + 30 && wy > LANE_TOP - 300)
        || this.caches.find((c) => Math.abs(c.x - wx) < 70 && Math.abs(c.y - 40 - wy) < 90)
        || this.portals.find((p) => Math.abs(p.x - wx) < 110 && wy > p.ay - 240 && wy < p.ay + 60)
        || this.obs.items.find((p) => !p.off && Math.abs(p.x - wx) < 100 && wy > p.ay - 240 && wy < p.ay + 60);
      if (npc) {
        this.pendingNpc = npc;
        const ty = npc.ay ?? (npc.y ? npc.y : LANE_TOP);
        this.moveTarget = { x: npc.x - (npc.ay ? 0 : 60 * Math.sign(npc.x - this.hero.x || 1)), y: ty };
        if (this.isNear(npc)) { this.moveTarget = null; this.interact(npc); }
        return;
      }
      this.pendingNpc = null;
      this.moveTarget = { x: wx, y: clampY(wy) };
    });
    this.scale.on('resize', (sz) => this.onResize(sz.width));
    bus.on('gear', () => this.applyGear());
    const vi = biomeOf(s.x);
    if (s.shopAt !== vi) refreshShop(vi);
    bus.emit('ready');
  }

  // герой: цельный спрайт класса (как у торговцев), иначе кукла
  heroRig(x, y, cls) {
    const k = `herosp_${cls}`;
    return this.textures.exists(k) ? new Puppet(this, x, y, k, 262, { facesLeft: false, walk: true }) : new Rig(this, x, y, cls, 1.12);
  }
  makeHero(x, y) {
    this.hero = this.heroRig(x, y, H.s.cls);
    this.applyGear();
  }

  onResize(W) {
    Object.values(this.sets).forEach((set) => set.layers.forEach((l) => (l.s.width = W)));
    this.sun.x = W * 0.72;
    this.vignette.setDisplaySize(W, VIEW_H);
  }

  // Набор слоёв задника. kind: main — дорога края; up — гребень; down — ущелье; cave — пещера
  buildSet(i, kind) {
    const W = this.scale.width, layers = [];
    const add = (key, y, h, f, oy = 1, d = 0, tint) => { const s = this.add.tileSprite(0, y, W, h, key).setOrigin(0, oy).setScrollFactor(0).setDepth(-100 + d); if (tint) s.setTint(tint); s.layerKey = key; layers.push({ s, f, key }); return s; };
    const bg = (dy = 0, tint, key = `bg_${i}`, hh = 0) => {
      if (this.textures.exists(key)) {
        const src = this.textures.get(key).getSourceImage();
        const h = hh || GROUND_TOP + 60, sc = h / src.height;
        const s = add(key, dy, h, 0.12, 0, 0, tint); s.tileScaleX = s.tileScaleY = sc;
        if (dy > 0) add(`sky_${i}`, 0, dy + 4, 0, 0, -0.5, tint).tileScaleY = (dy + 4) / 512;
      } else {
        const sky = add(`sky_${i}`, 0, VIEW_H, 0, 0, 0, tint); sky.tileScaleY = VIEW_H / 512;
        add(`far_${i}`, 520 + dy, 360, 0.08, 1, 2, tint); add(`mid_${i}`, 530 + dy, 360, 0.22, 1, 4, tint);
      }
    };
    const near = (tint) => {
      if (this.textures.exists(`near_${i}`)) {
        const src = this.textures.get(`near_${i}`).getSourceImage();
        const h = 430, s = add(`near_${i}`, GROUND_TOP + 95, h, 0.55, 1, 6, tint); s.tileScaleX = s.tileScaleY = h / src.height;
      } else add(`near_${i}`, GROUND_TOP + 90, 520, 0.55, 1, 6, tint);
    };
    const ground = (tint) => { const gr = add(`ground_${i}`, GROUND_TOP - 6, VIEW_H - GROUND_TOP + 6, 1, 0, 8, tint); gr.tileScaleY = (VIEW_H - GROUND_TOP + 6) / 256; };
    let dark = false;
    if (kind === 'side') { bg(0, 0xe8e0d8); add(`nearg_${i}`, GROUND_TOP + 24, 160, 0.55, 1, 5, 0xd8d0c8); near(0xd8d4cc); add(`lip_${i}`, GROUND_TOP + 6, 90, 0.55, 1, 7); ground(0xd8d0c4); }
    // деревня со своим задником (например, пристань над водой у подводного края)
    if (kind === 'village') {
      bg(0, undefined, `vbg_${i}`);
      if (BIOMES[i].underwater) { // пристань: за дорогой — море, под ногами — доски
        pierTextures(this);
        add('pier_water', GROUND_TOP + 30, 150, 0.6, 1, 5);
        const pl = add('pier_planks', GROUND_TOP - 6, VIEW_H - GROUND_TOP + 6, 1, 0, 8); pl.tileScaleY = (VIEW_H - GROUND_TOP + 6) / 256;
      } else { add(`nearg_${i}`, GROUND_TOP + 24, 160, 0.55, 1, 5); add(`lip_${i}`, GROUND_TOP + 6, 90, 0.55, 1, 7); ground(); }
    }
    // облачная дорога: земля, кромка и передний край — из облаков
    const cloudy = !!BIOMES[i]?.gaps;
    if (cloudy) cloudRoadTextures(this);
    if (kind === 'main' && cloudy && this.textures.exists('cloud_ground')) {
      bg(0, undefined, `bg_${i}`, VIEW_H); near(); // задник во всю высоту: в провалах дороги видна земля далеко внизу
      add('cloud_lip', GROUND_TOP + 18, 110, 1, 1, 7);
      const gr = add('cloud_ground', GROUND_TOP - 6, VIEW_H - GROUND_TOP + 6, 1, 0, 8); gr.tileScaleY = (VIEW_H - GROUND_TOP + 6) / 256;
    } else if (kind === 'main') { bg(); add(`nearg_${i}`, GROUND_TOP + 24, 160, 0.55, 1, 5); near(); add(`lip_${i}`, GROUND_TOP + 6, 90, 0.55, 1, 7); ground(); }
    if (kind === 'up') {
      bg(0, 0xf4f0ff, `bg_${i}`, GROUND_TOP + 150); // во всю высоту: без чужой полосы неба сверху const m = add('mist', GROUND_TOP - 40, 140, 0.3, 1, 3); m.setAlpha(0.7);
      add(`nearg_${i}`, GROUND_TOP + 24, 200, 0.55, 1, 5, 0xe8e8f0); add(`lip_${i}`, GROUND_TOP + 6, 90, 0.55, 1, 7); ground(0xe8e4dc);
    }
    if (kind === 'down') {
      bg(0, 0x8088a0); add(`nearg_${i}`, GROUND_TOP + 24, 200, 0.55, 1, 5, 0x9098a8); near(0x9aa0b0); add(`lip_${i}`, GROUND_TOP + 6, 90, 0.55, 1, 7, 0xa0a0a8);
      add(`ravine_${i}`, 0, 380, 0.7, 0, 7.5); ground(0xb4b0aa);
    }
    if (kind === 'cave') {
      if (this.textures.exists(`dng_${i}`)) { const bg = add(`dng_${i}`, 0, VIEW_H, 0.25, 0, 0); const sh = this.textures.get(`dng_${i}`).getSourceImage().height; bg.tileScaleX = bg.tileScaleY = VIEW_H / sh; }
      else add(`cave_${i}`, 0, VIEW_H, 0.25, 0, 0);
      ground(0x8a8a96); dark = true;
      // растровый фон подземелья уже со сводом — рисованный свод только для запасного фона
      if (!this.textures.exists(`dng_${i}`)) add('cave_top', 0, 150, 1.15, 0, 7.6);
    }
    const frKey = kind === 'cave' ? 'front_4' : BIOMES[i]?.gaps && this.textures.exists('cloud_front') ? 'cloud_front' : `front_${i}`;
    const fr = this.add.tileSprite(0, VIEW_H, W, 90, kind === 'cave' ? 'front_4' : BIOMES[i]?.gaps && this.textures.exists('cloud_front') ? 'cloud_front' : `front_${i}`).setOrigin(0, 1).setScrollFactor(0).setDepth(5000).setAlpha(0.9);
    if (kind === 'cave') fr.setTint(0x403838);
    layers.push({ s: fr, f: 1.3, key: frKey });
    // силуэты переднего плана: руины, телеги, лодки, мосты — по краю
    const fk = `fg_${i}_${kind || 'main'}`; fgTexture(this, fk, BIOMES[i], kind);
    const fg = this.add.tileSprite(0, VIEW_H + 18, W, FG_H, fk).setOrigin(0, 1).setScrollFactor(0).setDepth(5002).setAlpha(0.96);
    layers.push({ s: fg, f: 1.55, fg: true, key: fk });
    layers.forEach((l) => { l.a = l.s.alpha; l.s.setVisible(false); }); // l.a — своя прозрачность слоя
    return { layers, dark };
  }
  setKeyAt(x) { const A = areaAt(x); if (A) return `${A.bi}_${A.kind}`; const bi = biomeOf(x); return inVillage(x) && ART()[`vbg_${bi}`] ? `${bi}_village` : String(bi); }
  showSet(key, instant) {
    if (key === this.curKey) { this.wantSet = key; return; }
    // фоны края ещё не в памяти — подгружаем и показываем, как только готовы
    const nb = +key.split('_')[0];
    if (!this.biomeReady(nb)) {
      this.wantSet = key;
      if (this.waitSet !== key) { this.waitSet = key; this.ensureBiome(nb, () => { this.waitSet = null; if (this.wantSet === key) this.showSet(key, instant); }); }
      return;
    }
    this.wantSet = key;
    const prev = this.sets[this.curKey];
    this.curKey = key;
    if (!this.sets[key]) { const [bi, kind] = key.split('_'); this.sets[key] = this.buildSet(+bi, kind || 'main'); }
    const next = this.sets[key];
    this.sun.setVisible(!next.dark); this.vignette.setVisible(next.dark);
    // прежние затухания больше не действуют: иначе, вернувшись в зону, герой терял весь фон
    this.setFade?.forEach((tw) => tw.remove()); this.setFade = null;
    Object.entries(this.sets).forEach(([k, set]) => { if (k !== key && set !== prev) set.layers.forEach((l) => l.s.setVisible(false)); });
    next.layers.forEach((l) => l.s.setVisible(true).setAlpha(instant ? l.a : 0));
    const tidy = () => this.time.delayedCall(300, () => { if (this.curKey === key) this.unloadOtherBiomes(); });
    if (instant || !prev) { prev?.layers.forEach((l) => l.s.setVisible(false)); tidy(); return; }
    this.setFade = [
      ...next.layers.map((l) => this.tweens.add({ targets: l.s, alpha: l.a, duration: 900 })),
      this.tweens.add({ targets: prev.layers.map((l) => l.s), alpha: 0, duration: 900, onComplete: () => { this.setFade = null; if (this.curKey !== key) return; prev.layers.forEach((l) => l.s.active && l.s.setVisible(false)); tidy(); } }),
    ];
  }
  // страховка: у текущей зоны фон всегда на месте — что бы его ни спрятало
  healSet() {
    const key = this.curKey; if (key == null || this.climb?.on || this.arena?.on) return;
    let set = this.sets[key];
    if (set && set.layers.some((l) => !l.s.active || !l.s.scene)) { set.layers.forEach((l) => l.s.active && l.s.destroy()); delete this.sets[key]; set = null; }
    if (!set) {
      const [bi, kind] = key.split('_');
      if (!this.biomeReady(+bi)) { this.ensureBiome(+bi, () => {}); return; }
      set = this.sets[key] = this.buildSet(+bi, kind || 'main');
    }
    if (this.setFade) return;
    set.layers.forEach((l) => { if (!l.s.visible) l.s.setVisible(true); if (!l.fg && l.s.alpha < 0.05) l.s.setAlpha(l.a); });
  }
  showBiome(i, instant) {
    const key = this.setKeyAt(this.hero ? this.hero.x : H.s.x);
    const changed = i !== this.cur;
    this.cur = i;
    this.showSet(key, instant);
    if (changed && !instant) { const B = BIOMES[i]; bus.emit('toast', inVillage(this.hero.x) ? B.village : B.name); }
  }

  buildVillage(vi) {
    const x0 = villageX(vi), by = LANE_TOP - 18;
    // свой облик у каждой деревни: арт b_<дом>_<край>, иначе процедурный дом в стиле края
    const put = (kind, x, y, sc = 1) => {
      const key = this.textures.exists(`b_${kind}_${vi}`) ? `b_${kind}_${vi}` : `b_${kind}`;
      const o = this.add.image(x, y, key).setOrigin(0.5, 1).setDepth(y - 200);
      const src = o.texture.getSourceImage();
      o.setScale(sc * (ART()[key] ? 330 / src.height : 1));
      return o;
    };
    if (vi === 0) {
      // городская стена Ашерона и запертые ворота
      if (this.textures.exists('b_citywall')) {
        const ws = this.add.image(0, 0, 'b_citywall'); const sh = 470 / ws.texture.getSourceImage().height; ws.destroy();
        for (let k = 0; k < 4; k++) { const w = this.add.image(x0 + 40 - k * 330, LANE_BOT - 6, 'b_citywall').setOrigin(0.5, 1).setScale(sh * 1.15).setDepth(LANE_BOT + 40).setFlipX(k % 2 === 1); }
      }
      this.gateImg = put('gate', x0 + 170, LANE_BOT - 4, 1).setDepth(LANE_BOT + 41); if (ART().b_gate) this.gateImg.setScale(620 / this.gateImg.texture.getSourceImage().height);
    }
    // дома в полтора раза крупнее, у каждой деревни своя расстановка
    const VL = villageLayout(vi), HOUSE = { elder: 'elder', merchant: 'shop', smith: 'smith', inn: 'inn' };
    Object.entries(HOUSE).forEach(([n, kind]) => { const l = VL[n]; const o = put(kind, x0 + l.dx, by + l.dy, 1.42 * l.sc); o.setFlipX(l.flip).setDepth(by + l.dy - 200); });
    const wp = put('waypoint', x0 + VL.waypoint.dx, by + 6, ART()[`b_waypoint_${vi}`] ? 0.8 : ART().b_waypoint ? 0.75 : 1);
    if (vi > 0 && !ART()[`b_waypoint_${vi}`]) wp.setTint([0xffffff, 0xc8f0c0, 0xd8e8ff, 0xffc0a0, 0xd8c0ff][vi]);
    if (!ART()[`b_shop_${vi}`]) { const st = put('stall', x0 + VL.merchant.dx + 150, by + 16, 0.9); if (vi > 0) st.setTint([0, 0xb0c090, 0xc0d0f0, 0xd09070, 0xb0a0d0][vi]); }
    if (!ART()[`b_smith_${vi}`]) put('anvil', x0 + VL.smith.dx + 120, by + 22, 0.9);
    const lamp = [0xffb060, 0xc8f07a, 0xffc890, 0xff6a20, 0xa080ff][vi];
    [430, ...['elder', 'merchant', 'smith', 'inn'].map((n) => VL[n].dx + 300), VL.waypoint.dx + 140].forEach((dx) => {
      const x = x0 + dx;
      this.add.rectangle(x, by + 4, 6, 110, vi === 4 ? 0x1a1424 : 0x2a1a10).setOrigin(0.5, 1).setDepth(by - 199);
      this.add.rectangle(x, by - 106, 18, 20, lamp).setStrokeStyle(3, 0x1b130d).setDepth(by - 199);
      this.lights.push(this.add.image(x, by - 100, 'fx_glow').setScale(2.6).setTint(lamp).setAlpha(0.35).setBlendMode('ADD').setDepth(by - 198));
    });
    // статуя Судии: выбор сложности
    {
      const sx = x0 + VILLAGE_W + 200, key = this.textures.exists(`b_statue_${vi}`) ? `b_statue_${vi}` : 'b_statue';
      const im = this.add.image(sx, by + 2, key).setOrigin(0.5, 1).setDepth(by - 190);
      im.setScale(ART()[key] ? 360 / im.texture.getSourceImage().height : 1);
      const o = { kind: 'statue', vi, name: 'Статуя Судии', x: sx, y: LANE_TOP - 4 };
      o.label = this.add.text(sx, o.y - 300, o.name, { fontFamily: 'Georgia, serif', fontSize: '20px', color: '#f3dca0', stroke: '#1b130d', strokeThickness: 5 }).setOrigin(0.5).setDepth(4000).setAlpha(0);
      this.npcs.push(o);
    }
    VILLAGE_NPCS.forEach((n) => {
      const o = { kind: n.kind, vi, name: n.name[vi], x: x0 + VL[n.kind].dx + (n.kind === 'waypoint' ? 0 : 90), y: LANE_TOP - 4 };
      if (n.kind !== 'waypoint') {
        const ak = `npc_${n.kind}_${vi}`;
        if (this.textures.exists(ak)) o.rig = new Puppet(this, o.x, o.y, ak, 215);
        else o.rig = new Rig(this, o.x, o.y, `${n.kind}_b${vi}`, 1.02);
        o.rig.face(-1); o.rig.root.setDepth(o.y);
      }
      o.label = this.add.text(o.x, o.y - 290, o.name, { fontFamily: 'Georgia, serif', fontSize: '20px', color: '#f3dca0', stroke: '#1b130d', strokeThickness: 5 }).setOrigin(0.5).setDepth(4000).setAlpha(0);
      this.npcs.push(o);
    });
  }

  buildBiomeDecor() {
    BIOMES.forEach((B, i) => {
      const start = villageX(i) + VILLAGE_W;
      for (let x = start + 800; x < bossX(i) - 400; x += 1500 + ((x / 7) % 600)) {
        if (B.id === 'forest') this.add.image(x, LANE_TOP - 14, 'b_barrow').setOrigin(0.5, 1).setDepth(LANE_TOP - 300).setScale(0.9);
      }
      const br = this.add.image(bossX(i) - 1000, LANE_TOP + 10, 'b_bridge').setOrigin(0.5, 1).setDepth(LANE_TOP - 300);
      if (ART().b_bridge) br.setScale(560 / br.width);
    });
  }

  // Ключи текстур снаряжения: по ним одеваем и своего героя, и чужих в мультиплеере
  gearKeys(e) {
    const ar = (it) => Math.min(4, it.rarity);
    const g = { w: e.weapon ? `g_${e.weapon.kind}_${ar(e.weapon)}` : null, s: e.shield ? `g_shield_${ar(e.shield)}` : null };
    ['helm', 'chest', 'gloves', 'boots'].forEach((sl) => {
      const it = e[sl];
      if (!it) { g[sl] = null; return; }
      const styled = it.style && it.style !== 'armor' && it.style !== 'helm';
      g[sl] = styled ? `g_${it.style}_${it.rarity}` : `g_${sl}_${ar(it)}`;
      if (sl === 'chest' && styled) g.sk = `g_${it.style}skirt_${it.rarity}`;
    });
    return g;
  }
  dressRig(r, g) {
    if (!r.setGear) return; // спрайт без куклы
    const ok = (k) => (typeof k === 'string' && /^g_[a-z]+_[0-5]$/.test(k) && this.textures.exists(k) ? k : null);
    r.setWeapon(ok(g.w)); r.setShield(ok(g.s));
    ['helm', 'chest', 'gloves', 'boots'].forEach((sl) => r.setGear(sl, ok(g[sl]), sl === 'chest' ? ok(g.sk) : null));
  }
  // облик героя по качеству экипировки: всё не ниже редкого — синий, уникального — жёлтый, эпохального — оранжевый
  heroTier() {
    const C = CLASSES[H.s.cls], need = classSlots(C);
    const minR = Math.min(...need.map((sl) => (H.s.equip[sl] ? H.s.equip[sl].rarity : -1)));
    return minR >= 5 ? 'orange' : minR >= 4 ? 'yellow' : minR >= 3 ? 'purple' : minR >= 2 ? 'blue' : '';
  }
  heroKey() { const t = this.heroTier(), k = `herosp_${H.s.cls}${t ? `_${t}` : ''}`; return this.textures.exists(k) ? k : `herosp_${H.s.cls}`; }
  applyGear() {
    const r = this.hero;
    if (r instanceof Puppet) { const k = this.heroKey(); if ((r.baseKey || r.img.texture.key) !== k && this.textures.exists(k)) { r.setKey(k, 262); this.ringFx?.(r.x, r.y - 120, 0xffe08a, 200); } }
    this.myGear = this.gearKeys(H.s.equip);
    this.dressRig(r, this.myGear);
    this.refreshProcs();
    const st = stats();
    H.s.hp = Math.min(H.s.hp, st.maxHp); H.s.mana = Math.min(H.s.mana, st.maxMana);
  }




  // Портрет героя для окна снаряжения: та же кукла с той же одеждой, снятая в текстуру
  heroPortrait(cb) {
    const pk = this.heroKey?.() || `herosp_${H.s.cls}`;
    if (ART()[pk]) { cb(ART()[pk]); return; }
    try {
      const r = new Rig(this, 0, 0, H.s.cls, 1.12);
      this.dressRig(r, this.gearKeys(H.s.equip));
      r.face(1); r.update(0.016, 0); r.shadow.setAlpha(0.6);
      const rt = this.make.renderTexture({ width: 240, height: 330 }, false);
      rt.draw(r.root, 116, 318);
      rt.snapshot((img) => { cb(img.src); rt.destroy(); r.destroy(); });
    } catch (e) { cb(null); }
  }

  // ---------- мультиплеер: отправка своего состояния и отрисовка чужих героев ----------
  landKey() { if (this.arena?.on) return `arena:${Math.random()}`; return (CAMP > 1 ? `c${CAMP}:` : '') + (this.area ? this.area.id : 'm'); }
  netTick(dt) {
    const s = H.s, hero = this.hero;
    if (!hero) return;
    this.netT = (this.netT || 0) + dt;
    const moving = Math.hypot(hero.x - (this.lastNX ?? hero.x), this.hy - (this.lastNY ?? this.hy)) / Math.max(dt, 0.001);
    this.lastNX = hero.x; this.lastNY = this.hy;
    if (NET.mode !== 'off' && this.netT > 0.2) {
      this.netT = 0;
      sendState({ n: s.name || 'Странник', c: s.cls, l: s.level, k: this.landKey(), b: biomeOf(hero.x), x: Math.round(hero.x), y: Math.round(this.hy), f: hero.facing, g: this.myGear, d: s.diff || 0, a: this.lastCast || 0 });
    }
    // имя над своим героем
    if (!this.myLabel) this.myLabel = this.add.text(0, 0, '', { fontFamily: 'Georgia, serif', fontSize: '18px', color: '#f3dca0', stroke: '#1b130d', strokeThickness: 5 }).setOrigin(0.5).setDepth(4000);
    this.myLabel.setText(s.name || '').setPosition(hero.x, this.hy - 300 * depthScale(this.hy) + this.jumpY).setVisible(!!s.name);
    // чужие герои: только на той же земле и неподалёку
    this.ghosts ||= new Map();
    const key = this.landKey(), alive = new Set();
    for (const [id, p] of NET.peers) {
      const st = p.st;
      if (!st || st.k !== key || typeof st.x !== 'number' || Math.abs(st.x - hero.x) > 2600 || !CLASSES[st.c]) continue;
      alive.add(id);
      let gh = this.ghosts.get(id);
      if (!gh || gh.cls !== st.c) {
        gh?.rig.destroy(); gh?.label.destroy();
        const rig = this.heroRig(st.x, clampY(st.y), st.c);
        const label = this.add.text(st.x, st.y - 300, '', { fontFamily: 'Georgia, serif', fontSize: '18px', color: '#bfe0ff', stroke: '#0e0a14', strokeThickness: 5 }).setOrigin(0.5).setDepth(4000);
        gh = { rig, label, cls: st.c, x: st.x, y: clampY(st.y), gk: '', ca: 0 };
        this.ghosts.set(id, gh);
      }
      const gk = JSON.stringify(st.g || {});
      if (gk !== gh.gk) { gh.gk = gk; try { this.dressRig(gh.rig, st.g || {}); } catch (e) { /* чужие данные */ } }
      const ox = gh.x, oy = gh.y;
      gh.x += (st.x - gh.x) * Math.min(1, dt * 8); gh.y += (clampY(st.y) - gh.y) * Math.min(1, dt * 8);
      const v = Math.hypot(gh.x - ox, gh.y - oy) / Math.max(dt, 0.001);
      gh.rig.x = gh.x; gh.rig.y = gh.y; gh.rig.root.setDepth(gh.y).setScale(depthScale(gh.y)).setAlpha(0.92);
      gh.rig.face(st.f === -1 ? -1 : 1);
      if (st.a && st.a !== gh.ca) { gh.ca = st.a; gh.rig.play(pick(['slash', 'cast', 'stab']), 0.45); }
      gh.rig.update(dt, v > 20 ? v : 0);
      gh.label.setText(`${String(st.n || 'Странник').slice(0, 24)} · ${st.l | 0}`).setPosition(gh.x, gh.y - 300 * depthScale(gh.y));
    }
    for (const [id, gh] of this.ghosts) if (!alive.has(id)) { gh.rig.destroy(); gh.label.destroy(); this.ghosts.delete(id); }
  }


  // ---------- портал в деревню (как свиток в Diablo) ----------
  townPortal() {
    if (G.paused || this.recall || this.warping || this.arena?.on) return;
    const s = H.s, hero = this.hero;
    if (inVillage(hero.x) && !this.area) { bus.emit('toast', 'Вы уже в деревне.'); return; }
    const bi = biomeOf(hero.x);
    const vi = Math.max(...s.visited.filter((v) => v <= bi));
    this.recall = { t: 1.2, vi, x: hero.x, y: this.hy, climb: this.climb?.on ? this.climb.progress : null };
    this.recallFx = this.add.image(hero.x, this.hy - 100, 'fx_glow').setTint(0x9ac8ff).setBlendMode('ADD').setScale(2, 4).setAlpha(0.2).setDepth(this.hy + 2);
    this.floatText(hero.x, this.hy - 280, 'Портал…', '#bfe0ff', 22);
  }
  updateRecall(dt, moved) {
    const R = this.recall; if (!R) return;
    if (moved) { this.recall = null; this.recallFx?.destroy(); bus.emit('toast', 'Портал прерван.'); return; }
    R.t -= dt; this.recallFx?.setAlpha(0.2 + (1.2 - R.t) * 0.6).setPosition(this.hero.x, this.hy - 100);
    if (R.t > 0) return;
    this.recall = null; this.recallFx?.destroy();
    H.s.tpBack = { x: Math.round(R.x), y: Math.round(R.y), a: this.area ? this.area.id : null, climb: R.climb };
    this.usePortal({ to: { x: villageX(R.vi) + villageLayout(R.vi).waypoint.dx, y: LANE_TOP + 130, A: null } }); // к путевому камню, чуть ниже него
    this.time.delayedCall(400, () => this.placeBackPortal());
  }
  placeBackPortal() {
    this.backPortal?.img.destroy(); this.backPortal?.label.destroy(); this.backGlow?.destroy();
    this.portals = this.portals.filter((p) => p !== this.backPortal); this.backPortal = null;
    const tp = H.s.tpBack; if (!tp || this.area || !inVillage(this.hero.x)) return;
    const vb = biomeOf(this.hero.x), x = villageX(vb) + villageLayout(vb).waypoint.dx - 240, iy = LANE_TOP + 150; // портал назад — рядом с путевым камнем, на дороге
    const img = this.add.image(x, iy, 'p_portal').setOrigin(0.5, 1).setDepth(iy - 220).setTint(0xc8e0ff);
    const label = this.add.text(x, iy - 290, 'Портал назад', { fontFamily: 'Georgia, serif', fontSize: '19px', color: '#bfe0ff', stroke: '#1b130d', strokeThickness: 5 }).setOrigin(0.5).setDepth(4000).setAlpha(0);
    const A = tp.a ? AREAS.find((a) => a.id === tp.a) : null;
    const p = { kind: 'portal', x, iy, ay: iy, key: 'p_portal', img, label, name: 'Портал назад', dir: 'any', to: { x: tp.x, y: tp.y, A, climb: tp.climb ?? null }, back: true };
    this.backGlow = this.add.image(x, iy - 80, 'fx_glow').setTint(0x9ac8ff).setBlendMode('ADD').setScale(2.4, 4).setAlpha(0.4).setDepth(iy - 1);
    this.portals.push(p); this.backPortal = p;
  }

  // ---------- боковые пути ----------
  setBounds(A) {
    this.area = A;
    const cam = this.cameras.main;
    if (A) cam.setBounds(A.x0, 0, A.len, VIEW_H); else cam.setBounds(0, 0, WORLD_LEN, VIEW_H);
  }
  // врата из двух частей: ближняя башня — перед героем, арка, створка и дальняя башня — за ним
  addGate(bi, img) {
    const front = this.textures.exists('p_gate_front') ? this.add.image(img.x, img.y, 'p_gate_front').setOrigin(0.5, 1).setScale(img.scaleX, img.scaleY).setFlipX(img.flipX).setDepth(LANE_BOT + 40) : null;
    const g = { bi, img, front }; this.gates.push(g); this.setGate(g, H.s.bosses.includes(bi));
  }
  setGate(g, open) {
    g.img.setTexture(open ? 'p_gate_open' : 'p_gate_closed').setDepth(open ? LANE_TOP - 30 : LANE_BOT + 40);
    g.front?.setVisible(open);
  }
  buildPortals() {
    this.gates = [];
    const P = (o) => {
      const img = this.add.image(o.x, o.iy, o.key).setOrigin(0.5, o.decal ? 0.5 : 1).setDepth(o.decal ? -20 : o.iy - 220).setScale(o.sc || 1);
      if (o.tint) img.setTint(o.tint);
      if (o.flip) img.setFlipX(true);
      const label = this.add.text(o.x, o.decal ? o.iy - 62 : o.iy - (o.lh || 250), o.name, { fontFamily: 'Georgia, serif', fontSize: '19px', color: o.col || '#f3dca0', stroke: '#1b130d', strokeThickness: 5, align: 'center' }).setOrigin(0.5).setDepth(4000).setAlpha(0);
      const p = { kind: 'portal', ...o, img, label };
      this.portals.push(p); return p;
    };
    const roadName = (road) => (road === 'm' ? 'основная дорога' : AREAS.find((a) => a.id === road).name);
    const areaOf = (road) => (road === 'm' ? null : AREAS.find((a) => a.id === road));
    const UP_Y = LANE_TOP - 2, LOW_Y = 650;
    // маркер перехода с дороги from в точке x на дорогу to
    const marker = (from, x, to, tx) => {
      const A = areaOf(to), F = areaOf(from), dest = { x: tx, y: LANE_TOP + 60, A };
      const caveTint = [0xb08a70, 0x90a080, 0xc0d0e8, 0xa07060, 0x8070a0];
      if (A?.kind === 'cave') return P({ x, iy: UP_Y, ay: LANE_TOP + 20, key: this.textures.exists(`p_dungeon_${A.bi}`) ? `p_dungeon_${A.bi}` : 'p_cave', sc: this.textures.exists(`p_dungeon_${A.bi}`) ? 0.95 : 1.3, lh: 360, name: `Пещера: ${A.name}  ▲`, dir: 'up', to: dest, tint: caveTint[A.bi] });
      if (F?.kind === 'cave') return P({ x, iy: UP_Y, ay: LANE_TOP + 20, key: this.textures.exists(`p_dungeon_${F.bi}`) ? `p_dungeon_${F.bi}` : 'p_cave', sc: this.textures.exists(`p_dungeon_${F.bi}`) ? 0.95 : 1.3, lh: 360, name: `Выход: ${roadName(to)}  ▲`, dir: 'up', to: dest, tint: 0xfff0c8 });
      const d = roadLevel(to) - roadLevel(from);
      if (d > 0) return P({ x, iy: UP_Y, ay: LANE_TOP + 20, key: 'p_up', name: `Наверх: ${roadName(to)}  ▲`, dir: 'up', to: dest, lh: 250 });
      if (d < 0) return P({ x, iy: LOW_Y, ay: LOW_Y, key: 'p_down', decal: true, name: `Вниз: ${roadName(to)}  ▼`, dir: 'down', to: { ...dest, y: LANE_BOT - 40 } });
      return P({ x, iy: UP_Y, ay: LANE_TOP + 20, key: 'p_fork', name: `Развилка: ${roadName(to)}  ▲`, dir: 'up', to: dest, lh: 230 });
    };
    LINKS.forEach((L) => { marker(L.a.road, L.a.x, L.b.road, L.b.x); marker(L.b.road, L.b.x, L.a.road, L.a.x); });
    AREAS.forEach((A) => {
      const end = A.x0 + A.len - 220;
      if (A.end === 'exit') {
        const nv = BIOMES[A.bi + 1];
        const gk = this.textures.exists('p_gate_open') ? (H.s.bosses.includes(A.bi) ? 'p_gate_open' : 'p_gate_closed') : 'p_fork';
        const gp = P({ x: end, iy: LANE_BOT + 34, ay: LANE_BOT - 40, key: gk, sc: gk === 'p_fork' ? 1 : 1.0, flip: gk !== 'p_fork', name: `${nv ? `Ворота к деревне ${nv.village}` : 'Ворота к краю дороги'}  ▲`, dir: 'up', to: { x: bossX(A.bi) + 330, y: LANE_TOP + 60, A: null }, lh: 520, col: '#ffe08a' }); // по нижнему краю дороги
        if (gk !== 'p_fork') this.addGate(A.bi, gp.img);
      } else if (A.end === 'dead') {
        const entry = LINKS.find((L) => L.b.road === A.id && L.a.road === 'm');
        P({ x: end, iy: LANE_TOP + 40, ay: LANE_TOP + 40, key: 'p_portal', name: 'Портал ко входу', dir: 'any', to: { x: (entry?.a.x ?? A.entry) + 90, y: LANE_TOP + 60, A: null }, col: '#bfe0ff', lh: 290 });
        const ch = P({ x: end - 260, iy: LANE_TOP + 34, ay: LANE_TOP + 40, key: 'p_chest', sc: 0.85, name: 'Сундук', dir: 'any', col: '#ffd23a', lh: 210 });
        ch.kind = 'chest'; ch.A = A;
        if (!((H.s.areas?.[A.id] || 0) & 1)) ch.label.setText('Сундук (заперт)');
        if ((H.s.areas?.[A.id] || 0) & 2) { const c = ch; this.textures.exists('p_chest_open') ? c.img.setTexture('p_chest_open') : c.img.setAlpha(0.45); ch.off = true; }
      }
    });
    // пограничные ворота на основной дороге: закрыты, пока жив хозяин края
    BIOMES.forEach((B, bi) => {
      if (EXIT[bi] !== 'm' || bi >= BIOMES.length - 1 || !this.textures.exists('p_gate_open')) return;
      const open = H.s.bosses.includes(bi);
      // изометрические врата поперёк дороги (слева-сверху направо-вниз), чуть шире дороги
      const img = this.add.image(bossX(bi) + 470, LANE_BOT + 34, open ? 'p_gate_open' : 'p_gate_closed').setOrigin(0.5, 1).setScale(1.3).setFlipX(true);
      this.addGate(bi, img);
    });
    // завалы на основной дороге, если выход из края на другой дороге
    this.walls = [];
    BIOMES.forEach((B, bi) => {
      if (EXIT[bi] === 'm') return;
      const x = wallX(bi);
      const img = this.add.image(x, LANE_BOT - 20, 'p_wall').setOrigin(0.5, 1).setScale(1.7).setDepth(LANE_BOT + 30);
      const label = this.add.text(x, LANE_TOP - 140, 'Завал. Путь дальше — по другой дороге края', { fontFamily: 'Georgia, serif', fontSize: '19px', color: '#ffb080', stroke: '#1b130d', strokeThickness: 5, align: 'center', wordWrap: { width: 300 } }).setOrigin(0.5).setDepth(4000).setAlpha(0);
      this.walls.push({ x, img, label });
    });
    this.portalGlow = this.portals.filter((p) => p.key === 'p_portal').map((p) => this.add.image(p.x, p.iy - 80, 'fx_glow').setTint(0x9ac8ff).setBlendMode('ADD').setScale(2.4, 4).setAlpha(0.4).setDepth(p.iy - 1));
  }
  usePortal(p) {
    if (p.climb) { this.moveTarget = null; this.climb?.start(); return; }
    if (this.warping) return;
    if (p.back) { H.s.tpBack = null; this.time.delayedCall(320, () => this.placeBackPortal()); }
    this.warping = true;
    const cam = this.cameras.main;
    cam.fadeOut(260, 0, 0, 0);
    // портал назад на Столп: снова подъём, на той же высоте
    if (p.to.climb != null && this.climb) {
      this.time.delayedCall(280, () => { this.goTo(this.climb.entrance.x - 90, 600); this.climb.enter(); this.climb.progress = p.to.climb; cam.fadeIn(320, 0, 0, 0); this.warping = false; });
      return;
    }
    this.time.delayedCall(280, () => {
      this.goTo(p.to.x, p.to.y, p.to.A);
      cam.fadeIn(320, 0, 0, 0);
      this.warping = false;
    });
  }
  goTo(x, y, A) {
    if (this.climb?.on) this.climb.leave(x); // телепорт, смерть или новый круг — подъём закончен
    // за деревней Столпа обычной дороги нет: возвращение с боковых путей — к вратам подъёма
    if (this.climb?.entrance && !A && x < WORLD_LEN && biomeOf(x) === this.climb.bi() && x > this.climb.villageEnd()) x = this.climb.entrance.x - 90;
    // всё, что лежит на земле, герой забирает с собой
    this.loot.forEach((l) => {
      if (l.kind === 'gold') H.s.gold += l.v;
      else if (l.kind === 'pot') H.s.potions[l.v] = Math.min(10, H.s.potions[l.v] + 1);
      else if (!pickAllowed(l.v.rarity) || !addToBag(l.v)) { l.sp.destroy(); l.glow?.destroy(); return; }
      l.sp.destroy(); l.glow?.destroy();
    });
    this.loot = [];
    bus.emit('bag');
    this.clearField();
    this.setBounds(A || null);
    this.hero.x = x; this.hy = Phaser.Math.Clamp(y, LANE_TOP, LANE_BOT); this.hero.root.y = this.hy;
    H.s.x = x; H.s.y = this.hy;
    this.minions.forEach((m) => { m.x = x - 80; });
    this.moveTarget = null; this.pendingNpc = null;
    this.cameras.main.centerOn(x, VIEW_H / 2);
    this.cur = biomeOf(x); this.showSet(this.setKeyAt(x), true);
    this.resetSpawns();
    if (!this.arena?.on) bus.emit('toast', A ? A.name : (inVillage(x) ? BIOMES[this.cur].village : BIOMES[this.cur].name));
    this.placeBackPortal();
    save();
  }
  openChest(c) {
    const s = H.s, C = cls(), A = c.A;
    if (c.off || ((s.areas?.[A.id] || 0) & 2)) { this.floatText(c.x, c.ay - 120, 'Сундук пуст', '#a89878', 20); return; }
    if (!((s.areas?.[A.id] || 0) & 1)) { this.floatText(c.x, c.ay - 120, 'Заперт. Сначала одолейте вожака', '#ff9a6a', 20); return; }
    s.areas ||= {}; s.areas[A.id] = (s.areas[A.id] || 0) | 2;
    c.off = true; this.textures.exists('p_chest_open') ? c.img.setTexture('p_chest_open') : c.img.setAlpha(0.45); c.label.setText('Пустой сундук');
    const lvl = this.zoneLevel(c.x);
    this.dropLoot(c.x - 30, c.ay, 'item', makeItem(lvl + 1, Math.max(2, rollRarity(0.2)), null, C));
    if (Math.random() < 0.5) this.dropLoot(c.x + 10, c.ay, 'item', makeItem(lvl, rollRarity(0.1), null, C));
    this.dropLoot(c.x + 40, c.ay, 'gold', 60 + lvl * 14);
    this.dropLoot(c.x + 70, c.ay, 'pot', Math.random() < 0.5 ? 'hp' : 'mana');
    sfx.gold(); this.ringFx(c.x, c.ay, 0xffd23a, 160);
    save();
  }

  // ---------- эпохальные вещи: автоматические атаки и эффекты ----------
  refreshProcs() {
    const old = Object.fromEntries((this.procs || []).map((p) => [p.E.id, p.t]));
    this.procs = equipped().filter((it) => it.epoch && EPOCH_BY_ID[it.epoch]).map((it) => { const E = EPOCH_BY_ID[it.epoch]; return { E, t: old[E.id] ?? E.cd * 0.5 }; });
  }
  updateProcs(dt, speed) {
    if (!this.procs?.length) return;
    const st = stats();
    for (const p of this.procs) {
      p.t -= dt;
      if (p.t > 0) continue;
      const tr = p.E.trig;
      if (tr === 'every' || (tr === 'move' && speed > 60) || (tr === 'low' && H.s.hp < st.maxHp * 0.3)) { if (this.fireProc(p.E)) p.t = p.E.cd; else p.t = 0.5; }
    }
  }
  procEvent(kind, ctx) {
    if (!this.procs?.length) return;
    for (const p of this.procs) if (p.E.trig === kind && p.t <= 0 && this.fireProc(p.E, ctx)) p.t = p.E.cd;
  }
  fireProc(E, ctx) {
    const hero = this.hero, hx = hero.x, hy = this.hy, st = stats();
    const near = (r) => this.nearest(r);
    switch (E.id) {
      case 'e_thunder': { const t = near(650); if (!t) return false; this.boltFx(t.x, t.y); this.chainLightning({ x: t.x, y: -20 }, t, 2, { mult: 1.3 }, '#cfe8ff'); return true; }
      case 'e_reaper': { const e = ctx; if (!e) return false; this.explosion(e.x, e.y, 190, this.roll(0.9).d / 0.7, 0xe6dfc8, e); this.sparks(e.x, e.y - 80, 0xe6dfc8, e.y); return true; }
      case 'e_maw': this.explosion(hx, hy, 250, this.roll(1.2).d / 0.7, 0xff6a20); this.ringFx(hx, hy, 0xff6a20, 260); return true;
      case 'e_heart': {
        this.healHero(st.maxHp * 0.4); this.ringFx(hx, hy, 0xfff0a0, 320); this.floatText(hx, hy - 280, 'Сердце Вечного Города', '#fff0a0', 24);
        this.enemies.forEach((e) => { if (e.hp > 0 && ell(e, hx, hy) < 320) this.hitEnemy(e, this.roll(0.6).d, { knock: 70 * (Math.sign(e.x - hx) || 1), stun: 0.8 }); });
        return true;
      }
      case 'e_frost': {
        if (!near(340)) return false;
        this.ringFx(hx, hy, 0x9fe0ff, 340);
        this.enemies.forEach((e) => { if (e.hp > 0 && ell(e, hx, hy) < 340) this.hitEnemy(e, this.roll(0.7).d, { slow: 0.5, freeze: 1 }); });
        return true;
      }
      case 'e_stars': {
        let best = null, bn = 0;
        for (const e of this.enemies) { if (e.hp <= 0 || Math.abs(e.x - hx) > 700) continue; const n = this.enemies.filter((o) => o.hp > 0 && ell(o, e.x, e.y) < 200).length; if (n > bn) { bn = n; best = e; } }
        if (!best) return false; this.meteor(best.x, best.y, { mult: 1.8, radius: 170 }); return true;
      }
      case 'e_blades': {
        const ts = this.enemies.filter((e) => e.hp > 0 && ell(e, hx, hy) < 700).sort((a, b) => ell(a, hx, hy) - ell(b, hx, hy)).slice(0, 2);
        if (!ts.length) return false;
        ts.forEach((t, i) => this.time.delayedCall(i * 90, () => this.shoot({ tex: 'fx_bolt', tint: 0xc8a8ff, scale: 1.3 }, { mult: 0.65, speed: 1100, range: 760, pierce: 1 }, hx, hy, t.x, t.y)));
        return true;
      }
      case 'e_eagle': {
        const ts = this.enemies.filter((e) => e.hp > 0 && ell(e, hx, hy) < 800).sort((a, b) => ell(a, hx, hy) - ell(b, hx, hy)).slice(0, 3);
        if (!ts.length) return false;
        for (let i = 0; i < 3; i++) { const t = ts[i % ts.length]; this.time.delayedCall(i * 70, () => this.shoot({ tex: 'fx_arrow', tint: 0xffe08a }, { mult: 0.7, speed: 1300, range: 900 }, hx, hy, t.x, t.y)); }
        return true;
      }
      case 'e_abyss': this.addZone(hx - hero.facing * 40, hy, 150, 2.5, this.roll(0.45).d, 0x8a40ff); return true;
      case 'e_aegis': {
        if (this.guard) return false;
        this.guard = { v: st.maxHp * 0.25, t: 8 };
        this.shieldFx = this.add.image(hx, hy - 110, 'fx_glow').setTint(0xffd27a).setBlendMode('ADD').setScale(4.6, 5.8).setAlpha(0.45);
        this.floatText(hx, hy - 280, 'Эгида', '#ffd27a', 22); return true;
      }
    }
    return false;
  }

  // ---------- взаимодействие ----------
  isNear(n) {
    if (n.ay !== undefined) return !n.off && Math.abs(n.x - this.hero.x) < 110 && Math.abs(n.ay - this.hy) < 80;
    return Math.abs(n.x - this.hero.x) < 120 && (n.kind === 'cache' ? Math.abs(n.y - this.hy) < 90 : this.hy < LANE_TOP + 70);
  }
  nearNpc() { return [...this.npcs, ...this.caches, ...(this.portals || []), ...(this.obs?.items || [])].find((n) => this.isNear(n)); }
  tryInteract() { if (G.paused) return false; const n = this.nearNpc(); if (n) { this.interact(n); return true; } return false; }

  interact(n) {
    this.hero.face(Math.sign(n.x - this.hero.x) || 1);
    n.rig?.face(Math.sign(this.hero.x - n.x) || -1);
    const s = H.s;
    if (n.kind === 'cache') return this.openCache(n);
    if (n.kind === 'obstacle' || n.kind === 'book' || n.kind === 'fallen') return this.obs.interact(n);
    if (n.kind === 'portal') return this.usePortal(n);
    if (n.kind === 'chest') return this.openChest(n);
    if (n.kind === 'merchant') { if (s.shopAt !== n.vi) refreshShop(n.vi); return bus.emit('shop', n); }
    if (n.kind === 'smith') return bus.emit('smith', n);
    if (n.kind === 'waypoint') return bus.emit('waypoint', n);
    if (n.kind === 'statue') return bus.emit('statue', n);
    if (n.kind === 'elder') {
      const lines = [...ELDER[n.vi]];
      if (CAMP === 1 && n.vi === 0 && s.ended) lines.push('Свет над вратами горит. Это ты сделал? Тогда, может, и тебе пора домой.');
      return bus.emit('dialog', { name: n.name, lines });
    }
    if (n.kind === 'inn') {
      const st = stats(); s.hp = st.maxHp; s.mana = st.maxMana;
      this.floatText(this.hero.x, this.hy - 260, 'Отдых', '#9fe0ff');
      return bus.emit('dialog', { name: n.name, lines: ['Вы отдыхаете у очага. Здоровье и мана восстановлены.', this.rumor(n.vi)] });
    }
  }

  // Слух: обычно болтовня, иногда — ключ к тайнику (если ещё не найден)
  rumor(vi) {
    const s = H.s;
    const sec = SECRETS.find((x) => x.biome === vi && !s.secrets[x.id]);
    const visits = (s.rumorSeen[vi] = (s.rumorSeen[vi] || 0) + 1);
    if (sec && (visits >= 3 || Math.random() < 0.3)) {
      s.secrets[sec.id] = 'known';
      this.refreshCaches();
      bus.emit('toast', `Тайна: ${BIOMES[vi].name}. Ищите тайник в пути.`);
      return sec.rumor;
    }
    const pool = RUMORS[vi];
    return pool[(visits * 7 + rint(0, pool.length - 1)) % pool.length];
  }

  refreshCaches() {
    this.caches.forEach((c) => { c.img.destroy(); c.glow.destroy(); c.label.destroy(); });
    this.caches = [];
    SECRETS.forEach((sec) => {
      if (H.s.secrets[sec.id] !== 'known') return;
      const x = villageX(sec.biome) + VILLAGE_W + sec.dx, y = LANE_TOP + 30;
      const glow = this.add.image(x, y, 'fx_glow').setTint(0xffd23a).setBlendMode('ADD').setScale(2.2, 1).setAlpha(0.5).setDepth(y - 1);
      const img = this.add.image(x, y, 'b_cache').setOrigin(0.5, 1).setDepth(y).setScale(1.1);
      if (ART().b_cache) img.setScale(120 / img.height);
      const label = this.add.text(x, y - 110, 'Тайник', { fontFamily: 'Georgia, serif', fontSize: '20px', color: '#ffd23a', stroke: '#1b130d', strokeThickness: 5 }).setOrigin(0.5).setDepth(4000).setAlpha(0);
      this.caches.push({ kind: 'cache', sec, x, y, img, glow, label, name: 'Тайник' });
    });
  }

  openCache(c) {
    const s = H.s;
    s.secrets[c.sec.id] = 'found';
    s.pages.push(c.sec.id);
    const C = cls();
    const pool = UNIQUES.filter((u) => (!u.cls || u.cls === C.id) && (!u.biome || u.biome === BIOMES[biomeOf(c.x)].id) && (u.slot !== 'shield' || C.shield));
    setLootBiome(BIOMES[biomeOf(c.x)].id);
    const it = makeItem(s.level + 1, 4, pick(pool).slot, C);
    this.dropLoot(c.x, c.y, 'item', it);
    this.dropLoot(c.x + 30, c.y, 'gold', 40 + s.level * 12);
    this.refreshCaches();
    bus.emit('dialog', { name: 'Тайник', lines: [CAMP === 3 ? `Под слоем ила — окованный ящик. Внутри: ${it.name} и страница вахтенного журнала.` : CAMP === 2 ? `Под слоем песка — кувшин. Внутри: ${it.name} и глиняная табличка.` : `Под слоем земли — сундук. Внутри: ${it.name} и пожелтевший лист.`, c.sec.page], page: true });
    save();
  }

  travel(vi) {
    if (this.climb?.on) this.climb.leave(villageX(vi) + 2000); // смерть или камень на подъёме: обычная механика
    const x = villageX(vi) + 2000;
    this.clearField();
    this.hero.x = x; this.hy = LANE_TOP + 60; this.hero.root.y = this.hy;
    H.s.x = x;
    this.setBounds(null);
    this.cameras.main.centerOn(x, VIEW_H / 2);
    this.showBiome(vi, true);
    this.placeBackPortal?.();
    if (H.s.shopAt !== vi) refreshShop(vi);
    this.resetSpawns();
    save();
  }

  clearField() {
    this.enemies.forEach((e) => { this.clearDoom(e); e.rig.destroy(); e.bar.destroy(); });
    this.minions.forEach((m) => { m.rig.destroy(); m.decoy?.smoke.destroy(); if (m.charm) m.charm.e.bar.destroy(); });
    this.projectiles.forEach((p) => p.sp.destroy());
    if (this.flood) { this.flood.t = 0; this.updateFlood(0); }
    if (this.storm) { this.storm.t = 0; this.updateStorm(0); }
    if (this.mount) { this.mount.t = 0; this.updateMount(0); }
    this.zones.forEach((z) => { z.g.destroy(); z.cloud?.destroy(); z.flames?.forEach((f) => f.destroy()); });
    this.corpses.forEach((c) => c.g?.destroy());
    this.enemies = []; this.projectiles = []; this.zones = []; this.minions = []; this.corpses = [];
    this.bossSpawned = {}; bus.emit('boss', null);
  }

  // ---------- спавн ----------
  resetSpawns() {
    this.spawns = []; this.bossSpawned = this.bossSpawned || {};
    const A = this.area;
    if (A) {
      const B = BIOMES[A.bi];
      for (let x = A.x0 + 700; x < A.x0 + A.len - 700; x += 520 + Math.random() * 200) {
        const n = 3 + Math.floor(Math.random() * 3);
        this.spawns.push({ x, bi: A.bi, elite: Math.random() < 0.35, group: Array.from({ length: n }, () => pick(B.monsters)) });
      }
      if (!H.s.areas?.[A.id] && A.end !== 'exit') this.spawns.push({ x: A.x0 + A.len - 650, bi: A.bi, champ: true, group: [B.monsters[A.kind === 'cave' ? 3 : 2]] });
      return;
    }
    BIOMES.forEach((B, bi) => {
      const a = villageX(bi) + VILLAGE_W + 700, b = bossX(bi) - 500;
      for (let x = a; x < b; x += 560 + Math.random() * 260) {
        const prog = (x - a) / (b - a);
        const pool = prog < 0.25 ? B.monsters.slice(0, 2) : prog < 0.6 ? B.monsters.slice(0, 3) : B.monsters;
        const n = 2 + Math.floor(prog * 3 + Math.random() * 2);
        this.spawns.push({ x, bi, group: Array.from({ length: n }, () => pick(pool)) });
      }
    });
  }
  zoneLevel(x) {
    const A = areaAt(x); if (A) return this.zoneLevel(A.entry) + 2;
    const D = (H.s.diff || 0) * 24;
    const bi = biomeOf(x), a = villageX(bi) + VILLAGE_W, b = bossX(bi);
    const prog = Phaser.Math.Clamp((x - a) / (b - a), 0, 1);
    return 1 + bi * 6 + Math.floor(prog * 6) + D;
  }

  spawnEnemy(type, x, y, opt = {}) {
    let def = MONSTERS[type];
    if (opt.champ) def = { ...def, name: `${def.name} — вожак`, scale: def.scale * 1.35, xp: def.xp * 8, champ: true, dmg: def.dmg * 1.5 };
    else if (opt.elite) def = { ...def, xp: Math.round(def.xp * 1.5), elite: true };
    if (this.area) x = Phaser.Math.Clamp(x, this.area.x0 + 120, this.area.x0 + this.area.len - 120);
    const lvl = def.boss ? 7 + biomeOf(x) * 6 + (H.s.diff || 0) * 24 : this.zoneLevel(x);
    y = clampY(y ?? rnd(LANE_TOP, LANE_BOT));
    let ak = `mon_${type}`;
    if (!this.textures.exists(ak) && this.textures.exists(MON_FALLBACK3[type] || '')) ak = MON_FALLBACK3[type];
    const h = 200 * def.scale;
    const rig = this.textures.exists(ak) ? new Puppet(this, x, y, ak, h, { fly: def.fly || def.swim }) : new Rig(this, x, y, def.look, def.scale);
    // плавающие и высоко летающие держатся в толще воды или воздуха и не опускаются на дорогу
    if (def.fly || def.swim) { rig.fly = true; rig.flyH = def.swim ? 120 : def.high ? 150 : 60; }
    // стрелки в воде и в небе держатся высоко и на расстоянии: ближним боем их не достать
    const aloft = !!(def.ranged && (def.swim || def.high));
    if (aloft) rig.flyH = 230;
    if (def.tint && !this.textures.exists(ak)) { rig.tintAll = def.tint; rig.restoreTint(); }
    rig.face(-1);
    // сложность: с «Кошмара» враги намного крепче и злее, каждая следующая — ещё сильнее
    // сила и здоровье: ×2 за каждый следующий край; первый край новой сложности — ×4 к последнему краю прошлой
    const df = H.s.diff || 0, bi = biomeOf(x), mul = Math.pow(2, bi) * Math.pow(64, df); // ×2 за край; новая сложность = ×4 к Пределу прошлой (2^4·4 = 64)
    const inZone = Math.max(0, lvl - (1 + bi * 6 + df * 24)); // небольшой рост внутри края
    const hpK = mul * (1 + 0.04 * inZone), dK = mul * (1 + 0.025 * inZone);
    const e = {
      type, def, rig, lvl, x, y,
      hp: Math.round(def.hp * hpK * (def.champ ? 6 : def.elite ? 1.6 : 1)), maxHp: Math.round(def.hp * hpK * (def.champ ? 6 : def.elite ? 1.6 : 1)), dmg: def.dmg * dK * (def.boss ? 3.6 : def.champ ? 1.3 : 1),
      cd: rnd(0.3, def.atkCd), stun: 0, slow: 0, slowT: 0, dots: [], vuln: 0, vulnT: 0, weak: 0, weakT: 0, attacking: 0,
      spacing: rnd(-10, 40), laneOff: rnd(-40, 40), bar: this.add.graphics().setDepth(4500), aloft,
    };
    // враг падает на дорогу сверху из-за края экрана
    if (opt.drop) { e.drop = { t: -rnd(0, 0.5), dur: 0.75, h: y - this.cameras.main.scrollY + 260 }; rig.y = y - e.drop.h; }
    if (def.champ) { rig.tintAll = 0xffd890; rig.restoreTint(); }
    this.enemies.push(e);
    if (def.boss || def.champ) bus.emit('boss', e);
    if (def.boss) bossRoar(type, 1);
    return e;
  }

  // ---------- Зовущая прилив: морские призывы, прилив, шторм ----------
  spawnSea(ss, i) {
    const H0 = this.hero, near = this.nearest(ss.range);
    const KEYS = { crab: ['sum_crab', 130, null, true], elemental: ['sum_elemental', 220, 0x8fd8ff, false], tentacle: ['sum_tentacle', 230, null, false], turtle: ['sum_turtle', 190, null, false] };
    const [k0, h, tint, left] = KEYS[ss.sea];
    const key = this.textures.exists(k0) ? k0 : ss.sea === 'elemental' ? 'mon_wisp' : ss.sea === 'tentacle' ? 'mon_moray' : 'mon_crab';
    let x = H0.x + H0.facing * (80 + i * 60), y = clampY(this.hy + (i % 2 ? 40 : -40));
    if (ss.sea === 'elemental') { x = H0.x - H0.facing * 120; y = clampY(this.hy - 30); }
    if (ss.sea === 'turtle') { x = H0.x + H0.facing * 140; y = this.hy; }
    if (ss.still && near) { x = near.x + (i - 1) * 110 + (Math.random() - 0.5) * 50; y = clampY(near.y + (i % 2 ? 50 : -30)); }
    const rig = new Puppet(this, x, y, key, h, { facesLeft: key === k0 ? left : true });
    if (tint && !this.textures.exists(k0)) { rig.tintAll = tint; rig.restoreTint(); }
    rig.face(H0.facing);
    const st = stats();
    const m = { rig, x, y, hp: ss.hp + st.maxHp * 0.15, maxHp: ss.hp + st.maxHp * 0.15, mult: ss.mult, cd: 0.3, minion: true, sea: ss.sea, life: ss.life, ranged: ss.ranged, still: ss.still, taunt: ss.taunt, thorns: ss.thorns || 0, slow: ss.slow || 0 };
    this.minions.push(m);
    this.ringFx(x, y, 0x7ad8ff, 70, 0.6);
    if (ss.still) { rig.root.setScale(0.2); this.tweens.add({ targets: rig.root, scale: depthScale(y), duration: 260, ease: 'Back.out' }); }
  }
  dismissSea(m) {
    this.minions = this.minions.filter((o) => o !== m);
    this.ringFx(m.x, m.y, 0x7ad8ff, 60, 0.5);
    this.tweens.add({ targets: m.rig.root, alpha: 0, y: m.rig.root.y + 30, duration: 400, onComplete: () => m.rig.destroy?.() });
  }
  // морской конёк: русалка верхом, быстрее; с тараном сбивает врагов на пути
  startMount(ss) {
    const k = this.textures.exists('sum_seahorse') ? 'sum_seahorse' : 'mon_seahorse';
    const img = this.add.image(this.hero.x, this.hy + 10, k).setOrigin(0.5, 1);
    img.setScale(300 / img.height);
    this.mount = { t: ss.dur, speed: ss.speed, ram: ss.ram, mult: ss.mult, img, hit: new Map() };
    this.ringFx(this.hero.x, this.hy, 0x6ad8c8, 120);
    this.floatText(this.hero.x, this.hy - 280, 'Морской конёк!', '#9ff0e0', 22);
  }
  updateMount(dt) {
    const M = this.mount; if (!M) return;
    M.t -= dt;
    const f = this.hero.facing || 1, bob = Math.sin(this.time.now / 180) * 6;
    M.img.setPosition(this.hero.x + f * 22, this.hy + 14 + bob).setFlipX(f > 0).setDepth(this.hy + 0.5).setScale(300 / M.img.height * depthScale(this.hy));
    if (M.ram) for (const e of this.enemies) {
      if (e.hp <= 0 || Math.abs(e.x - this.hero.x) > 90 || Math.abs(e.y - this.hy) > 50) continue;
      const last = M.hit.get(e) || 0; if (this.time.now - last < 700) continue;
      M.hit.set(e, this.time.now); this.hitEnemy(e, this.roll(M.mult).d, { knock: 40 * f });
    }
    if (M.t <= 0) { M.img.destroy(); this.hero.root.y = this.hy; this.mount = null; }
  }
  startFlood(ss) {
    const W = this.scale.width;
    const band = this.add.rectangle(0, 0, W, VIEW_H, 0x1a5a9a, 0.38).setOrigin(0, 0).setScrollFactor(0).setDepth(4400).setBlendMode('MULTIPLY');
    const glow = this.add.rectangle(0, 0, W, VIEW_H, 0x3a9ae8, 0.16).setOrigin(0, 0).setScrollFactor(0).setDepth(4401);
    const line = this.add.graphics().setScrollFactor(0).setDepth(4402);
    const top = [LANE_BOT - 0.28 * (LANE_BOT - LANE_TOP), (LANE_TOP + LANE_BOT) / 2, LANE_TOP - 30, -20][ss.lvl ?? 1]; // уровень воды — от «Глубины»
    band.y = glow.y = VIEW_H; this.tweens.add({ targets: [band, glow], y: top, duration: 700, ease: 'Quad.out' });
    this.flood = { t: ss.dur, top, mult: ss.mult, slow: ss.slow, band, glow, line, tick: 0 };
    this.floatText(this.hero.x, this.hy - 270, 'Прилив!', '#8fd8ff', 26);
  }
  updateFlood(dt) {
    const F = this.flood; if (!F) return;
    F.t -= dt; F.tick -= dt;
    const W = this.scale.width, y0 = F.band.y, ph = this.time.now / 400;
    F.line.clear().lineStyle(4, 0xcff0ff, 0.7).beginPath();
    for (let x = 0; x <= W; x += 24) { const yy = y0 + Math.sin(x / 70 + ph) * 5; x ? F.line.lineTo(x, yy) : F.line.moveTo(x, yy); }
    F.line.strokePath();
    const hit = F.tick <= 0; if (hit) F.tick = 0.5;
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      const r = (e.rig.img || e.rig.root).getBounds(), off = this.cameras.main.scrollY;
      const under = Phaser.Math.Clamp((r.bottom - off - y0) / Math.max(1, r.height), 0, 1); // какая доля спрайта под водой
      if (under <= 0) continue;
      // замедление — для всех врагов, тем сильнее, чем глубже они в воде
      const sl = F.slow * under;
      e.slow = e.slowT > 0 && e.slow !== e.floodSlow ? Math.max(e.slow || 0, sl) : sl; e.floodSlow = e.slow; e.slowT = Math.max(e.slowT || 0, 0.3);
      // тонет только тот, кто скрыт водой с головой
      if (hit && under >= 0.99 && !e.def.swim && !e.def.aquatic) { this.hitEnemy(e, Math.max(1, Math.round(this.roll(F.mult).d * 0.5)), { quiet: true }); if (Math.random() < 0.3) this.floatText(e.x, e.y - 200, 'буль', '#8fd8ff', 16); }
    }
    if (F.t <= 0) { this.tweens.add({ targets: [F.band, F.glow], y: VIEW_H, duration: 600, onComplete: () => { F.band.destroy(); F.glow.destroy(); F.line.destroy(); } }); this.flood = null; }
  }
  startStorm(ss) {
    const W = this.scale.width;
    const g = this.add.graphics().setScrollFactor(0).setDepth(4500);
    const dark = this.add.rectangle(0, 0, W, VIEW_H, 0x203040, 0.25).setOrigin(0, 0).setScrollFactor(0).setDepth(4499);
    this.storm = { t: ss.dur, range: ss.range, mult: ss.mult, push: ss.push, g, dark, tick: 0, drops: Array.from({ length: 140 }, () => [Math.random() * W, Math.random() * VIEW_H, 0.6 + Math.random() * 0.6]) };
    this.floatText(this.hero.x, this.hy - 270, 'Шторм!', '#cfe4f4', 26);
  }
  updateStorm(dt) {
    const S = this.storm; if (!S) return;
    S.t -= dt; S.tick -= dt;
    const W = this.scale.width, g = S.g; g.clear().lineStyle(2, 0xcfe4ff, 0.55);
    for (const d of S.drops) { d[0] -= 520 * dt * d[2]; d[1] += 900 * dt * d[2]; if (d[1] > VIEW_H) { d[1] = -20; d[0] = Math.random() * (W + 200); } if (d[0] < -40) d[0] += W + 80; g.lineBetween(d[0], d[1], d[0] - 14, d[1] + 26); }
    g.lineStyle(3, 0xffffff, 0.25);
    for (let i = 0; i < 6; i++) { const yy = (this.time.now / 3 + i * 137) % VIEW_H; const xx = (W - (this.time.now / 1.2 + i * 311) % (W + 400)); g.lineBetween(xx, yy, xx + 160, yy - 6); }
    const hit = S.tick <= 0; if (hit) S.tick = 0.5;
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      const dx = e.x - this.hero.x; if (Math.abs(dx) > S.range || Math.abs(e.y - this.hy) > 260) continue;
      if (!e.def.boss) e.x += Math.sign(dx || 1) * S.push * dt;
      if (e.rig.lean !== undefined) e.rig.lean = Math.sign(dx || 1) * 0.12;
      if (hit) this.hitEnemy(e, Math.max(1, Math.round(this.roll(S.mult).d * 0.5)), { quiet: true });
    }
    if (S.t <= 0) { S.g.destroy(); S.dark.destroy(); for (const e of this.enemies) if (e.rig) e.rig.lean = 0; this.storm = null; }
  }

  // ---------- Оракул: рок, нить судьбы, обращение, иллюзия, падение ----------
  setDoom(e, ss) {
    e.doom = { t: ss.time, max: ss.time, bossPct: ss.bossPct, charmed: false };
    if (ss.weak) { e.weak = Math.max(e.weak || 0, ss.weak); e.weakT = ss.time + 0.5; }
    e.doom.txt = this.add.text(e.x, e.y - 260, '', { fontFamily: 'Georgia, serif', fontSize: '40px', fontStyle: 'bold', color: '#e8c8ff', stroke: '#2a1040', strokeThickness: 7 }).setOrigin(0.5).setDepth(4300);
    e.doom.ring = this.add.image(e.x, e.y - 260, 'fx_glow').setTint(0xa070ff).setBlendMode('ADD').setScale(1.4).setAlpha(0.6).setDepth(4299);
  }
  updateDoom(e, dt) {
    const D = e.doom; if (!D) return;
    D.t -= dt;
    const y = e.y - 230 * e.def.scale * depthScale(e.y) - 40 - (e.rig.fly ? e.rig.flyH || 60 : 0);
    const n = Math.max(1, Math.ceil(D.t));
    if (D.txt.text !== String(n)) { D.txt.setText(String(n)).setScale(1.5); this.tweens.add({ targets: D.txt, scale: 1, duration: 260 }); }
    D.txt.setPosition(e.x, y); D.ring.setPosition(e.x, y).setAlpha(0.45 + 0.25 * Math.sin(D.t * 9));
    if (D.t > 0) return;
    this.clearDoom(e);
    this.ringFx(e.x, e.y, 0xa070ff, 130, 0.8);
    const big = e.def.boss || e.def.champ || e.def.arena;
    if (big) this.hitEnemy(e, Math.max(1, e.maxHp * D.bossPct), { crit: true });
    else { e.doomed = true; this.floatText(e.x, e.y - 220, 'Рок исполнен', '#d8b0ff', 24); this.hitEnemy(e, e.hp + 1, { quiet: true }); }
  }
  clearDoom(e) { if (!e.doom) return; e.doom.txt.destroy(); e.doom.ring.destroy(); e.doom = null; }
  // враг падает: лежит dur секунд, получает больше урона
  topple(e, dur) {
    if (e.hp <= 0 || e.def.boss) { e.stun = Math.max(e.stun, dur * 0.4); return; }
    e.stun = Math.max(e.stun, dur); e.vuln = Math.max(e.vuln || 0, 0.15); e.vulnT = Math.max(e.vulnT || 0, dur);
    const r = e.rig.root; if (!r || e.fallen) return;
    e.fallen = true; const ang = (e.rig.facing || 1) * -80;
    this.tweens.add({ targets: r, angle: ang, duration: 220, ease: 'Quad.in', onComplete: () => this.time.delayedCall(Math.max(100, dur * 1000 - 450), () => this.tweens.add({ targets: r, angle: 0, duration: 230, onComplete: () => { e.fallen = false; } })) });
    this.floatText(e.x, e.y - 160, 'Падает!', '#fff0c0', 20);
  }
  charmEnemy(e, ss) {
    this.clearDoom(e); e.bar.clear();
    this.enemies = this.enemies.filter((o) => o !== e);
    e.rig.tintAll = 0xff9ad8; e.rig.restoreTint();
    const m = { rig: e.rig, x: e.x, y: e.y, hp: e.hp, maxHp: e.maxHp, mult: ss.mult, cd: 0.4, minion: true, charm: { e, t: ss.dur, doomAfter: ss.doomAfter } };
    this.minions.push(m);
    this.ringFx(e.x, e.y, 0xff9ad8, 120);
    this.floatText(e.x, e.y - 230, 'Обращён', '#ff9ad8', 22);
  }
  endCharm(m, died) {
    this.minions = this.minions.filter((o) => o !== m);
    const e = m.charm.e;
    if (died) { e.hp = 0; e.rig.tintAll = null; e.x = m.x; e.y = m.y; this.killEnemy(e); return; }
    e.x = m.x; e.y = m.y; e.hp = Math.min(e.maxHp, m.hp); e.rig.tintAll = null; e.rig.restoreTint();
    this.enemies.push(e);
    if (m.charm.doomAfter) this.setDoom(e, { time: 5, bossPct: 0.1 });
  }
  spawnDecoy(ss) {
    const x = this.hero.x + this.hero.facing * 120, y = this.hy;
    const k = this.heroKey ? this.heroKey() : `herosp_${H.s.cls}`;
    const rig = this.textures.exists(k) ? new Puppet(this, x, y, k, 262, { facesLeft: false }) : new Rig(this, x, y, H.s.cls, 1.12);
    rig.tintAll = 0xe8d0ff; rig.restoreTint(); rig.root?.setAlpha(0.6); rig.face(this.hero.facing);
    const st = stats(), hp = st.maxHp * ss.hp;
    const smoke = this.add.image(x, y - 60, 'fx_glow').setTint(0xd8c0ff).setBlendMode('ADD').setScale(2.2, 3.4).setAlpha(0.35).setDepth(y - 1);
    const m = { rig, x, y, hp, maxHp: hp, mult: 0, cd: 99, minion: true, decoy: { t: ss.dur, boom: ss.boom, mult: ss.mult, smoke } };
    this.minions.push(m);
    this.ringFx(x, y, 0xd8c0ff, 110);
  }
  endDecoy(m) {
    this.minions = this.minions.filter((o) => o !== m);
    const D = m.decoy; D.smoke.destroy();
    if (D.boom) { const r = this.roll(D.mult); this.explosion(m.x, m.y, 170, r.d, 0xd8c0ff); }
    this.ringFx(m.x, m.y, 0xd8c0ff, 90, 0.6);
    m.rig.die?.(); this.time.delayedCall(600, () => m.rig.destroy?.());
  }

  spawnMinion(ss) {
    const x = this.hero.x - this.hero.facing * 70, y = clampY(this.hy + rnd(-40, 40));
    // пыльный двойник дервиша — его же облик из песка; у некроманта — скелет
    const dk = ss.double && this.textures.exists(`herosp_${H.s.cls}`) ? `herosp_${H.s.cls}` : null;
    const rig = dk ? new Puppet(this, x, y, dk, 250, { facesLeft: false, walk: true }) : this.textures.exists('mon_skeleton') ? new Puppet(this, x, y, 'mon_skeleton', 190) : new Rig(this, x, y, 'skeleton', 0.95);
    rig.tintAll = ss.double ? 0xe8c890 : 0xc8ffd8; rig.restoreTint();
    if (ss.double) rig.root?.setAlpha(0.72);
    const m = { rig, x, y, hp: ss.hp, maxHp: ss.hp, mult: ss.mult, cd: 0.5, minion: true };
    this.minions.push(m);
    this.ringFx(x, y, 0x9affc0, 90);
  }

  // ---------- главный цикл ----------
  // ошибка в одном кадре не должна останавливать игру
  update(time, deltaMs) {
    try { this.tick(time, deltaMs); } catch (e) { logError(e); }
  }
  tick(time, deltaMs) {
    const dt = Math.min(0.05, deltaMs / 1000);
    this.parallax();
    this.netTick(dt);
    if (G.paused) { this.hero.update(0, 0); return; }
    const s = H.s, st = stats(), hero = this.hero;

    // смена края
    const bi = biomeOf(hero.x);
    if (bi !== this.cur) this.showBiome(bi);
    else { const key = this.setKeyAt(hero.x); if (key !== this.curKey) this.showSet(key); }
    if (!s.visited.includes(bi) && inVillage(hero.x)) { s.visited.push(bi); bus.emit('toast', `Путевой камень: ${BIOMES[bi].village}`); }

    // движение героя
    let dx = 0, dy = 0;
    const k = this.keys;
    if (k.LEFT.isDown || k.A.isDown) dx -= 1;
    if (k.RIGHT.isDown || k.D.isDown) dx += 1;
    if (k.UP.isDown || k.W.isDown) dy -= 1;
    if (k.DOWN.isDown || k.S.isDown) dy += 1;
    // стрелка вверх у дома/жителя — войти или поговорить
    if (Phaser.Input.Keyboard.JustDown(k.UP) || Phaser.Input.Keyboard.JustDown(k.W)) { const n = this.nearNpc(); if (n && (n.kind === 'cache' || ((n.kind === 'portal' || n.kind === 'chest') && n.dir !== 'down') || (!n.ay && this.hy <= LANE_TOP + 70))) { this.interact(n); return; } }
    if (Phaser.Input.Keyboard.JustDown(k.DOWN) || Phaser.Input.Keyboard.JustDown(k.S)) { const n = this.nearNpc(); if (n && n.kind === 'portal' && n.dir !== 'up') { this.interact(n); return; } }
    if (Phaser.Input.Keyboard.JustDown(k.E)) { if (this.tryInteract()) return; }
    if (Phaser.Input.Keyboard.JustDown(k.T)) this.townPortal();
    if (this.heroDown > 0) {
      this.heroDown -= dt; dx = 0; dy = 0;
      if (this.heroDown <= 0) { this.tweens.add({ targets: hero.body, angle: 0, duration: 200, onComplete: () => { hero.frozen = false; } }); this.invuln = 0.6; }
    } else if (dx || dy) { this.moveTarget = null; this.pendingNpc = null; }
    if (this.heroDown > 0) { /* лежит */ } else if (this.moveTarget) {
      const mx = this.moveTarget.x - hero.x, my = this.moveTarget.y - this.hy;
      const d = Math.hypot(mx, my * 1.6);
      if (d < 10) { this.moveTarget = null; if (this.pendingNpc) { const n = this.pendingNpc; this.pendingNpc = null; this.interact(n); } }
      else { dx = mx / d; dy = (my * 1.6) / d; }
    }
    let speed = 0;
    if (!this.dashing) {
      const len = Math.hypot(dx, dy) || 1;
      const v = 270 * st.speed * (1 + this.stk.mod('speed')) * (this.mount ? 1 + this.mount.speed : CLASSES[H.s.cls].walk || 1) * (this.obs.hang ? 0.6 : 1) * (this.tide?.inWater(this.hy) ? 0.65 : 1);
      let nx = hero.x + (dx / len) * v * dt;
      this.lastDy = dy;
      let ny = clampY(this.hy + (dy / len) * v * (CLIMB.on ? 1 : 0.65) * dt);
      [nx, ny] = this.obs.constrain(hero.x, nx, ny);
      if (this.sky && !this.arena?.on) [nx, ny] = this.sky.constrain(hero.x, this.hy, nx, ny);
      const lim = this.limitX();
      if (nx > lim) {
        nx = lim;
        if (dx > 0 && !this.barrierMsg) {
          this.barrierMsg = 3;
          const bi2 = biomeOf(lim), atWall = !this.area && EXIT[bi2] !== 'm' && Math.abs(lim - wallX(bi2)) < 200;
          if (atWall) bus.emit('toast', 'Дорогу завалило. Выход из края — на одной из других дорог.');
          else if (!this.area || BOSS_AT[this.area.bi].road === this.area.id) bus.emit('toast', `${MONSTERS[BIOMES[bi2].boss].name} перекрывает путь. Победите его.`);
        }
      }
      nx = Math.max(this.minX(), nx);
      speed = Math.hypot(nx - hero.x, ny - this.hy) / dt;
      hero.x = nx; this.hy = ny;
      if (Math.abs(dx) > 0.2) hero.face(Math.sign(dx));
    }
    this.updateRecall(dt, speed > 30);
    if (this.barrierMsg) this.barrierMsg = Math.max(0, this.barrierMsg - dt);
    if (Phaser.Input.Keyboard.JustDown(k.SPACE) && this.jumpY === 0 && !this.obs.hang) this.jumpV = -720;
    if (this.obs.hang) {
      // висит на верёвке над расщелиной: подтягивается вверх и движется только по горизонтали
      this.jumpY = Math.max(-82, this.jumpY - 700 * dt); this.jumpV = 0;
    } else if (this.jumpY < 0 || this.jumpV < 0) { this.jumpV += 2100 * dt; this.jumpY = Math.min(0, this.jumpY + this.jumpV * dt); if (this.jumpY === 0) this.jumpV = 0; }
    hero.root.y = this.hy - (this.mount ? 62 - Math.sin(this.time.now / 180) * 6 : 0); hero.root.setDepth(this.hy); hero.root.setScale(depthScale(this.hy));
    if (hero instanceof Puppet) hero.jumpY = this.jumpY; else hero.body.y = this.jumpY;
    hero.update(dt, speed);
    if (!this.arena?.on) { s.x = hero.x; s.y = this.hy; }

    // регенерация, усиления
    this.stk.tick(dt);
    s.hp = Math.min(st.maxHp, s.hp + (st.hpRegen + this.stk.mod('hreg')) * dt);
    s.mana = Math.min(st.maxMana, s.mana + (st.manaRegen + this.stk.mod('mreg')) * dt);
    if (this.buff) { this.buff.t -= dt; if (this.buff.t <= 0) this.buff = null; }
    if (this.guard) { this.guard.t -= dt; this.shieldFx?.setPosition(hero.x, this.hy - 110 + this.jumpY).setDepth(this.hy + 1); if (this.guard.t <= 0 || this.guard.v <= 0) this.endGuard(); }
    this.invuln = Math.max(0, this.invuln - dt);
    if (this.overShieldT > 0) this.overShieldT -= dt;
    this.potions(st, dt);

    // навыки
    this.castLock -= dt;
    if (this.foresee) { this.foresee.t -= dt; if (this.foresee.t <= 0 || this.foresee.n <= 0) this.foresee = null; }
    for (const id of Object.keys(this.cds)) this.cds[id] = Math.max(0, this.cds[id] - dt);
    if (!this.victoryShown && !this.area && H.s.bosses.includes(BIOMES.length - 1) && hero.x > bossX(BIOMES.length - 1) + 700) { this.victoryShown = true; bus.emit('victory'); }
    if (this.castLock <= 0 && !this.dashing && !(this.heroDown > 0)) {
      for (const id of s.bar) {
        if (!id || (this.cds[id] || 0) > 0) continue;
        let ss = skillStats(id);
        if (s.mana < ss.mana) continue;
        // перк «Третий удар»: каждое третье применение — крит
        const c3 = ss.crit3 && ((this.c3 ||= {})[id] = ((this.c3[id] || 0) % 3) + 1) === 3;
        if (c3) ss = { ...ss, mult: (ss.mult || 0) * ss.crit3, buff: ss.buff ? ss.buff * 1.5 : ss.buff };
        if (castSkill(this, id, ss, skillDefOf(id))) {
          castSound(id, skillDefOf(id)); s.mana -= ss.mana; this.cds[id] = ss.cd; this.skillHits = (this.skillHits || 0) + 1; this.lastCast = (this.lastCast || 0) + 1; this.procEvent('cast'); this.stk.add('cast');
          this.afterCast(id, ss, c3);
          break;
        }
      }
    }

    this.updateProcs(dt, speed);
    this.updateEnemies(dt);
    this.updateMinions(dt);
    this.updateFlood(dt); this.updateStorm(dt); this.updateMount(dt);
    // нити судьбы между связанными врагами
    { const tg = (this.threadG ||= this.add.graphics().setDepth(4200)); tg.clear();
      const byId = {}; for (const e of this.enemies) if (e.hp > 0 && e.thread) (byId[e.thread.id] ||= []).push(e);
      for (const list of Object.values(byId)) for (let i = 1; i < list.length; i++) {
        const a = list[i - 1], b = list[i], ya = a.y - 110 * a.def.scale, yb = b.y - 110 * b.def.scale;
        tg.lineStyle(5, 0xc8a0ff, 0.25).lineBetween(a.x, ya, b.x, yb); tg.lineStyle(2, 0xf0e0ff, 0.85).lineBetween(a.x, ya, b.x, yb);
      } }
    this.updateProjectiles(dt);
    this.updateZones(dt);
    this.updateLoot(dt);
    if (!this.arena?.on && !this.climb?.on) this.updateSpawns(dt);
    this.arena?.update(dt);
    this.updateNpcs(dt);
    this.corpses = this.corpses.filter((c) => { c.t -= dt; if (c.t <= 0) { c.g?.destroy(); return false; } return true; });

    if (s.hp <= 0) return this.arena?.on ? this.arena.lose() : this.heroDeath();
    this.musT = (this.musT || 0) + dt;
    if (this.musT > 0.5) {
      this.musT = 0;
      setLootBiome(BIOMES[this.area ? this.area.bi : biomeOf(hero.x)]?.id);
      setLootDiff(s.diff || 0);
      const near = this.enemies.filter((e) => e.hp > 0 && Math.abs(e.x - hero.x) < 1000);
      const hot = near.length >= 6 || near.some((e) => e.def.boss);
      // боевая тема — только когда в бою здоровье упало до 30% и ниже
      const low = s.hp <= stats().maxHp * 0.3, fight = near.length > 0;
      if (low && fight) { this.calmT = 0; this.battle = true; }
      else { this.calmT = (this.calmT || 0) + 0.5; if (!fight || this.calmT > 6) this.battle = false; }
      setMusic({ biome: biomeOf(hero.x), village: inVillage(hero.x), battle: !!this.battle, cls: s.cls });
    }
    this.obs?.update(dt);
    this.sea?.update(dt);
    this.tide?.update(dt);
    this.sky?.update(dt);
    this.climb?.update(dt);
    this.weather?.update(dt, BIOMES[this.area ? this.area.bi : biomeOf(hero.x)]?.id, this.area?.kind === 'cave');
    this.saveT += dt; if (this.saveT > 8) { this.saveT = 0; save(); }
    this.hudT += dt; if (this.hudT > 0.08) { this.hudT = 0; bus.emit('hud', this.hudData()); }
  }

  // Границы движения: конец дороги, босс, завал
  limitX() {
    if (this.arena?.on) return this.arena.maxX();
    if (this.climb?.on) return this.climb.maxX();
    const base = this.limitXBase();
    // за деревней Столпа обычной дороги нет: путь только через врата подъёма
    if (this.climb && !this.area && biomeOf(this.hero.x) === this.climb.bi()) return Math.min(this.climb.villageEnd(), base);
    return base;
  }
  limitXBase() {
    const s = H.s, x = this.hero.x;
    if (this.area) {
      const A = this.area, spot = BOSS_AT[A.bi];
      if (spot.road === A.id && !s.bosses.includes(A.bi)) return spot.x + 380;
      return A.x0 + A.len - 60;
    }
    const bi = biomeOf(x);
    if (EXIT[bi] !== 'm' && x < wallX(bi)) return wallX(bi) - 90;
    for (let i = bi; i < BIOMES.length; i++) {
      if (EXIT[i] !== 'm') {
        if (i > bi) return wallX(i) - 90;
        if (!s.bosses.includes(i)) return (i + 1) * SEG - 400; // за завалом, путь в следующий край ещё закрыт
        continue;
      }
      if (!s.bosses.includes(i)) return bossX(i) + 380;
    }
    return WORLD_LEN - 100;
  }
  minX() {
    if (this.arena?.on) return this.arena.minX();
    if (this.climb?.on) return this.climb.minX();
    if (this.area) return this.area.x0 + 60;
    const x = this.hero.x, bi = biomeOf(x);
    if (EXIT[bi] !== 'm' && x >= wallX(bi)) return wallX(bi) + 90;
    return 60;
  }

  // объекты мира за пределами экрана не рисуем (видимость, заданная логикой игры, не трогается)
  cullOffscreen() {
    const cam = this.cameras.main, bit = cam.id, L = cam.scrollX - 500, R = cam.scrollX + cam.width / cam.zoom + 500;
    const list = this.children.list;
    for (let i = 0; i < list.length; i++) {
      const o = list[i];
      if (o.scrollFactorX !== 1 || o.type === 'Graphics' || o.x === undefined) continue;
      let l, r;
      if (o.type === 'Container') { l = o.x - 350; r = o.x + 350; }
      else { const w = Math.abs(o.displayWidth || 0); l = o.x - (o.originX ?? 0.5) * w - 40; r = l + w + 80; }
      const off = r < L || l > R;
      if (off) o.cameraFilter |= bit; else if (o.cameraFilter & bit) o.cameraFilter &= ~bit;
    }
  }

  parallax() {
    const sx = this.cameras.main.scrollX;
    this.cullN = ((this.cullN || 0) + 1) % 3; if (!this.cullN) this.cullOffscreen();
    if (!this.cullN) this.healSet();
    const set = this.sets[this.curKey];
    set?.layers.forEach((l) => (l.s.tilePositionX = (sx * l.f) / (l.s.tileScaleX || 1)));
    // силуэты переднего плана не мешают в деревне
    const fgA = this.hero && inVillage(this.hero.x) && !this.area ? 0 : 0.96;
    set?.layers.forEach((l) => { if (l.fg && l.s.visible && Math.abs(l.s.alpha - fgA) > 0.01 && !this.tweens.isTweening(l.s)) l.s.alpha += (fgA - l.s.alpha) * 0.08; });
    this.lights.forEach((g, i) => g.setAlpha(0.3 + Math.sin(this.time.now / 300 + i) * 0.06));
  }

  hudData() {
    const st = stats(), s = H.s, x = this.hero.x, bi = biomeOf(x);
    return {
      hp: s.hp, maxHp: st.maxHp, mana: s.mana, maxMana: st.maxMana, level: s.level, xp: s.xp, need: xpNeed(s.level),
      cds: s.bar.map((id) => (id ? { id, left: this.cds[id] || 0, cd: skillStats(id).cd, nomana: s.mana < skillStats(id).mana } : null)),
      potions: s.potions, gold: s.gold, points: s.points, stk: { n: this.stk.n, v: this.stk.v, max: this.stk.def.max, idle: this.stk.idle },
      prompt: this.nearNpc()?.name || null,
      diff: H.s.diff ? diffName(H.s.diff) : '',
      zone: this.arena?.on ? 'Арена' : this.area ? `${this.area.name} · ур. ${this.zoneLevel(x)}` : inVillage(x) ? BIOMES[bi].village : `${BIOMES[bi].name} · ур. ${this.zoneLevel(x)}`,
      buff: !!this.buff, guard: !!this.guard, minions: this.minions.length,
    };
  }

  updateNpcs(dt) {
    const near = this.nearNpc();
    this.npcs.forEach((n) => { if (Math.abs(n.x - this.hero.x) < 1600) n.rig?.update(dt, 0); n.label.setAlpha(Phaser.Math.Linear(n.label.alpha, n === near ? 1 : 0, 0.15)); });
    this.obs?.items.forEach((p) => { const d = Math.abs(p.x - this.hero.x); p.label.setAlpha(Phaser.Math.Linear(p.label.alpha, p.off ? 0 : p === near ? 1 : d < 500 ? 0.5 : 0, 0.12)); });
    this.portals?.forEach((p) => { const d = Math.abs(p.x - this.hero.x); p.label.setAlpha(Phaser.Math.Linear(p.label.alpha, p === near ? 1 : d < 650 ? 0.55 : 0, 0.12)); });
    this.walls?.forEach((w) => w.label.setAlpha(Phaser.Math.Linear(w.label.alpha, !this.area && Math.abs(w.x - this.hero.x) < 500 ? 1 : 0, 0.1)));
    this.portalGlow?.forEach((g, i) => g.setAlpha(0.3 + Math.sin(this.time.now / 300 + i) * 0.12));
    this.caches.forEach((c) => { c.label.setAlpha(Phaser.Math.Linear(c.label.alpha, c === near ? 1 : 0.6, 0.15)); c.glow.setAlpha(0.4 + Math.sin(this.time.now / 250) * 0.15); });
  }

  potions(st, dt) {
    const s = H.s;
    this.potionCd.hp -= dt; this.potionCd.mana -= dt;
    const k = 1 + st.potion;
    if (s.hp < st.maxHp * 0.35 && s.potions.hp > 0 && this.potionCd.hp <= 0 && (!this.arena?.on || this.arena.pots-- > 0)) {
      s.potions.hp--; this.potionCd.hp = 4; this.healHero(st.maxHp * 0.45 * k);
      this.floatText(this.hero.x - 30, this.hy - 250, '+ зелье лечения', '#ff7a6a');
    }
    if (s.mana < st.maxMana * 0.2 && s.potions.mana > 0 && this.potionCd.mana <= 0) {
      s.potions.mana--; this.potionCd.mana = 4; s.mana = Math.min(st.maxMana, s.mana + st.maxMana * 0.6 * k);
      this.floatText(this.hero.x + 30, this.hy - 250, '+ зелье маны', '#7ab0ff');
    }
  }

  // вампиризм. На арене — по доле снятого у соперника здоровья: иначе любой удар лечил героя полностью
  leechHero(dmg, k, e) { this.healHero(e?.def.arena ? stats().maxHp * Math.min(1, dmg / e.maxHp) * k * 2 : dmg * k); }
  healHero(v) {
    const st = stats(), over = H.s.hp + v - st.maxHp;
    H.s.hp = Math.min(st.maxHp, H.s.hp + v);
    // перк «Перелив»: лишнее лечение — в щит
    if (over > 0 && this.overShieldT > 0) {
      if (!this.guard) { this.guard = { v: 0, t: 6 }; this.shieldFx = this.add.image(this.hero.x, this.hy - 110, 'fx_glow').setTint(0x9fe08a).setBlendMode('ADD').setScale(4.4, 5.6).setAlpha(0.35); }
      this.guard.v = Math.min(st.maxHp * 0.5, this.guard.v + over); this.guard.t = Math.max(this.guard.t, 6);
    }
  }
  // Последствия перков после применения навыка
  afterCast(id, ss, c3) {
    const s = H.s, st = stats(), hero = this.hero;
    if (c3) this.floatText(hero.x, this.hy - 270, 'Сокрушительный удар!', '#ffd23a', 24);
    if (ss.hpCost) s.hp = Math.max(1, s.hp - st.maxHp * ss.hpCost);
    if (ss.invuln) { this.invuln = Math.max(this.invuln, ss.invuln); this.ringFx(hero.x, this.hy, 0xffffff, 140, 0.5); }
    if (ss.overShield) this.overShieldT = 12;
    if (ss.echo) this.time.delayedCall(ss.echo.t * 1000, () => {
      if (!this.hero || G.paused) return;
      const k = ss.echo.k, e2 = { ...ss, echo: null, crit3: 0, hpCost: 0, mana: 0 };
      ['mult', 'buff', 'heal', 'absorb'].forEach((f) => { if (typeof e2[f] === 'number') e2[f] *= k; });
      castSkill(this, id, e2, skillDefOf(id));
    });
  }

  // ---------- выбор целей и урон ----------
  nearest(range, filter = () => true, from = { x: this.hero.x, y: this.hy }) {
    let best = null, bd = 1e9;
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      const d = ell(e, from.x, from.y);
      if (d <= range && d < bd && filter(e, d)) { best = e; bd = d; }
    }
    return best;
  }

  roll(mult, ss = {}) {
    const st = stats();
    let d = rnd(st.min, st.max + 1) * mult * st.dmgMul * (this.buff ? 1 + this.buff.v : 1) * (1 + this.stk.mod('dmg'));
    const crit = Math.random() < st.crit + (ss.crit || 0) + this.stk.mod('crit');
    if (crit) d *= 1.7;
    return { d: Math.max(1, Math.round(d)), crit };
  }

  endGuard() {
    if (this.guard?.heal) this.healHero(stats().maxHp * this.guard.heal);
    this.guard = null; this.shieldFx?.destroy(); this.shieldFx = null;
  }

  // Снаряд героя: летит к точке (tx, ty), бьёт врагов на пути
  shoot(def, ss, x, y, tx, ty, opts = {}) {
    const ang = Math.atan2((ty - y) * 1, tx - x);
    const speed = ss.speed || 900;
    const sp = this.add.image(x, y - 120, def.tex || 'fx_bolt').setDepth(y + 3).setScale((def.scale || 1) * (opts.small ? 0.6 : 1));
    if (def.tint) sp.setTint(def.tint);
    if (def.tex === 'fx_bolt') sp.setBlendMode('ADD');
    if (!def.spin) sp.rotation = ang;
    const p = { sp, x, y, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, life: (opts.range || ss.range) / speed + 0.1, spin: def.spin, friendly: true, hit: new Set(), pierce: ss.pierce || 0, bounce: ss.bounce || 0, ss, def, ret: ss.ret, small: opts.small };
    this.projectiles.push(p);
  }

  projHit(p, e) {
    const ss = p.ss, dir = Math.sign(p.vx) || 1;
    const r = this.roll(ss.mult * (p.small ? 0.5 : 1), ss);
    this.hitEnemy(e, r.d, { crit: r.crit, knock: (ss.knock || 8) * dir, slow: ss.slow, freeze: ss.freeze && Math.random() < ss.freeze ? 1 : 0, stun: ss.freeze && Math.random() < ss.freeze ? (ss.freezeDur || 1) : 0, burn: ss.burn ? r.d * ss.burn : 0, bleed: ss.bleed ? r.d * ss.bleed : 0 });
    if (ss.explode && !p.small) {
      this.explosion(e.x, e.y, ss.explode, r.d, p.def.tint || 0xff8a2a, e);
      if (ss.zone) this.addZone(e.x, e.y, ss.explode * 1.4, 3, r.d * ss.zone, 0xff6a20);
      for (let i = 0; i < (ss.cluster || 0); i++) this.time.delayedCall(150 + i * 120, () => this.explosion(e.x + rnd(-90, 90), clampY(e.y + rnd(-50, 50)), ss.explode * 0.6, Math.round(r.d * 0.5), 0xff9a3a));
      if (ss.split) for (let i = 0; i < ss.split; i++) this.shoot(p.def, ss, e.x, e.y, e.x + dir * 300, clampY(e.y + (i - 1) * 70), { small: true, range: 320 });
    }
    if (ss.chainJumps) this.chainLightning({ x: e.x, y: e.y - 100 }, this.nearest(320, (o) => o !== e, e), ss.chainJumps - 1, { mult: ss.mult * 0.6 }, '#bfe0ff', new Set([e]));
    if (p.bounce > 0) {
      const n = this.nearest(420, (o) => !p.hit.has(o), e);
      if (n) { p.bounce--; const a = Math.atan2(n.y - e.y, n.x - e.x), sp = Math.hypot(p.vx, p.vy); p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp; p.life = 0.6; return false; }
    }
    if (p.pierce > 0) { p.pierce--; return false; }
    return true;
  }

  explosion(x, y, radius, dmg, tint, skip) {
    const g = this.add.image(x, y - 60, 'fx_glow').setTint(tint).setBlendMode('ADD').setDepth(y + 5).setScale(0.4);
    this.tweens.add({ targets: g, scaleX: radius / 26, scaleY: radius / 38, alpha: 0, duration: 380, onComplete: () => g.destroy() });
    this.enemies.forEach((o) => { if (o !== skip && o.hp > 0 && ell(o, x, y) < radius) this.hitEnemy(o, Math.max(1, Math.round(dmg * 0.7)), { knock: 14 * Math.sign(o.x - x) }); });
  }

  chainLightning(from, t, jumps, ss, color, hitSet = new Set()) {
    let a = from, cur = t;
    const step = (n) => {
      if (!cur || n < 0) return;
      hitSet.add(cur);
      this.boltLine(a.x, a.y, cur.x, cur.y - 100, color);
      const r = this.roll(ss.mult, ss); this.hitEnemy(cur, r.d, { crit: r.crit, stun: ss.stun });
      a = { x: cur.x, y: cur.y - 100 };
      const prev = cur;
      cur = this.nearest(340, (o) => !hitSet.has(o), prev);
      this.time.delayedCall(90, () => step(n - 1));
    };
    step(jumps);
  }

  meteor(x, y, ss) {
    const W = ss.water; // девятый вал: вместо метеора с неба падает вода
    const mark = this.add.image(x, y, 'fx_glow').setTint(W ? 0x3a8ad8 : 0xff4a1a).setAlpha(0.4).setScale(ss.radius / 30, ss.radius / 90).setDepth(y - 2);
    const m = this.add.image(x - 260, -80, W ? 'fx_glow' : 'fx_meteor').setBlendMode('ADD').setDepth(y + 10).setScale(W ? 3 : 1.6, W ? 5 : 1.6);
    if (W) m.setTint(0x7ad8ff);
    this.tweens.add({ targets: m, x, y: y - 40, duration: 700, ease: 'Quad.in', onComplete: () => {
      m.destroy(); mark.destroy(); this.cameras.main.shake(140, 0.006);
      const r = this.roll(ss.mult, ss);
      this.explosion(x, y, ss.radius, r.d / 0.7, W ? 0x7ad8ff : 0xff7a2a);
      if (ss.zone) this.addZone(x, y, ss.radius * 1.5, 3, r.d * ss.zone, 0xff6a20);
    } });
  }

  explodeCorpse(c, ss) {
    c.g?.destroy();
    this.corpses = this.corpses.filter((o) => o !== c);
    const dmg = Math.round(c.maxHp * ss.mult * 0.6 + this.roll(1).d);
    this.explosion(c.x, c.y, ss.radius, dmg / 0.7, 0xff6a4a);
    if (ss.poison) this.enemies.forEach((e) => { if (e.hp > 0 && ell(e, c.x, c.y) < ss.radius) e.dots.push({ dps: dmg * ss.poison, t: 3, col: '#8fe05a' }); });
  }

  addZone(x, y, w, t, dps, tint, o = {}) {
    const g = this.add.image(x, y + 6, 'fx_glow').setTint(tint).setBlendMode('ADD').setScale(w / 50, 0.8).setDepth(y - 30).setAlpha(0.6);
    const cloud = o.slow ? this.add.image(x, y - 40, 'fx_cloud').setTint(tint).setAlpha(0.35).setScale(w / 110, 1.4).setDepth(y + 1) : null;
    // огненные зоны (огненная стена, метеор): ряд растровых языков пламени поверх свечения
    const r = (tint >> 16) & 255, gg = (tint >> 8) & 255, b = tint & 255;
    const fiery = !!ART().fx_flame && !o.slow && r > 200 && gg < 170 && b < 90;
    const nF = Math.max(2, Math.round(w / 55));
    const flames = fiery ? Array.from({ length: nF }, (_, i) => this.add.image(x - w / 2 + (i + 0.5) * (w / nF), y + 14, 'fx_flame').setOrigin(0.5, 1).setBlendMode('ADD').setDepth(y + 2).setScale(0.8 + Math.random() * 0.4).setAlpha(0.9)) : null;
    this.zones.push({ x, y, w, t, dps, g, cloud, flames, tick: 0, slow: o.slow, holy: o.holy });
  }

  hitEnemy(e, dmg, o = {}) {
    if (e.hp <= 0) return;
    if (e.net) { this.arena.hitNet(e, Math.max(1, Math.round(dmg))); return; }
    dmg = Math.max(1, Math.round(dmg * (1 + (e.vuln || 0))));
    if (e.def.arena) { dmg = this.arena.guardHit(e, dmg); if (o.stun) o = { ...o, stun: this.arena.guardStun(e, o.stun) }; }
    e.hp -= dmg;
    if (!o.quiet) e.rig.flash(o.freeze ? 0x9fe0ff : 0xffffff);
    if (o.crit && Math.random() < 0.35) heroVoice('joy', H.s.cls);
    if (o.knock && !e.def.boss && !e.def.champ) e.x += o.knock; // боссы и вожаки не отбрасываются
    if (o.stun) e.stun = Math.max(e.stun, o.stun);
    if (o.slow) { e.slow = Math.max(e.slow, o.slow); e.slowT = 3; }
    if (o.bleed) e.dots.push({ dps: o.bleed, t: 3, col: '#c03030' });
    if (o.burn) e.dots.push({ dps: o.burn, t: 3, col: '#ff8a2a' });
    const st = stats();
    const leech = (o.leech || 0) + st.leech + this.stk.mod('leech');
    if (!o.quiet) this.stk.add('hit');
    if (o.crit) this.stk.add('crit');
    if (leech) this.leechHero(dmg, leech, e);
    this.floatText(e.x + rnd(-20, 20), e.y - 200 * e.def.scale - 20, o.crit ? `${num(dmg)}!` : num(dmg), o.crit ? '#ffd23a' : '#fff4e0', o.crit ? 34 : o.quiet ? 18 : 24);
    if (!o.quiet) { this.sparks(e.x, e.y - 100 * e.def.scale, o.crit ? 0xffd23a : 0xffffff, e.y); sfx.hit(o.crit); }
    this.drawBar(e);
    // нить судьбы: часть урона достаётся всем связанным
    if (e.thread && !o.thread) {
      const T = e.thread;
      for (const x of this.enemies) if (x !== e && x.hp > 0 && x.thread?.id === T.id) this.hitEnemy(x, Math.max(1, Math.round(dmg * T.share)), { thread: true, quiet: true });
    }
    if (e.hp <= 0) this.killEnemy(e);
  }

  get stk() { if (!this._stk || this._stk.cls !== H.s.cls) { this._stk = new Stacks(H.s.cls); this._stk.cls = H.s.cls; } return this._stk; }

  hitHero(raw, from) {
    if (this.invuln > 0) return;
    if (this.foresee?.n > 0 && this.foresee.t > 0) { // предвидение: удар мимо, напавший падает
      this.foresee.n--; this.floatText(this.hero.x, this.hy - 250, 'Мимо!', '#fff0c0', 24);
      if (from && from.hp > 0 && !from.net) this.topple(from, this.foresee.down);
      return;
    }
    const st = stats();
    let d = (raw * (1 - (from?.weak || 0))) * 100 / (100 + st.armor * 4);
    d *= 1 - Math.min(RES_CAP + 0.15, st.res + this.stk.mod('res'));
    if (this.guard) {
      const a = Math.min(this.guard.v, d); this.guard.v -= a; d -= a;
      if (this.guard.thorns && from && from.hp > 0) this.hitEnemy(from, Math.max(1, Math.round(raw * this.guard.thorns)), { quiet: true });
    }
    if (st.thorns && from && from.hp > 0) this.hitEnemy(from, Math.max(1, Math.round(raw * st.thorns)), { quiet: true });
    d = Math.round(d);
    if (d > 0) {
      H.s.hp -= d; sfx.hurt();
      { const now = this.time.now / 1000; (this.dmgWin ||= []).push([now, d]); this.dmgWin = this.dmgWin.filter((x) => now - x[0] < 2);
        if (this.dmgWin.reduce((a, x) => a + x[1], 0) >= st.maxHp * 0.2) { heroVoice('pain', H.s.cls); this.dmgWin = []; } }
      this.hero.flash(0xff3030);
      this.floatText(this.hero.x + rnd(-15, 15), this.hy - 250, `-${d}`, '#ff5040', 26);
      this.wear(pick(['helm', 'chest', 'gloves', 'boots', 'shield']), 0.18);
      if (from?.def.drain) { from.hp = Math.min(from.maxHp, from.hp + d); this.drawBar(from); }
      this.procEvent('hurt'); this.stk.add('hurt');
    }
  }

  wear(slot, chance) {
    const it = H.s.equip[slot];
    if (!it || it.dur <= 0 || Math.random() > chance) return;
    it.dur -= 1;
    if (it.dur === 0) { bus.emit('toast', `${it.name}: предмет сломан! Почините его у кузнеца.`); bus.emit('gear'); }
  }

  killEnemy(e) {
    this.clearDoom(e); e.thread = null;
    if (e.doomed) this.stk.add('doom');
    if (e.def.arena) { this.arena.win(); return; }
    e.rig.die(); e.bar.destroy(); sfx.kill();
    this.procEvent('kill', e); this.stk.add('kill');
    const s = H.s, C = cls();
    this.gainXp(Math.round(e.def.xp * (1 + 0.15 * (e.lvl - 1)) * (1 + 0.6 * (H.s.diff || 0))));
    this.dropLoot(e.x, e.y, 'gold', rint(1, 4) * e.lvl + (e.def.boss ? 120 * (biomeOf(e.x) + 1) : 0));
    this.corpses.push({ x: e.x, y: e.y, maxHp: e.maxHp, t: 12 });
    if (this.corpses.length > 12) this.corpses.shift();
    if (e.def.boss) {
      const bi = biomeOf(e.x);
      if (!s.bosses.includes(bi)) s.bosses.push(bi);
      // ворота края распахиваются
      (this.gates || []).filter((g) => g.bi === bi).forEach((g) => { this.tweens.add({ targets: g.img, scaleY: g.img.scaleY * 0.97, yoyo: true, duration: 160, repeat: 2, onComplete: () => { this.setGate(g, true); } }); this.floatText?.(g.img.x, g.img.y - 440, 'Ворота открыты!', '#ffe08a'); });
      bus.emit('boss', null);
      for (let i = 0; i < 4; i++) this.dropLoot(e.x - 60 + i * 40, e.y, 'item', makeItem(e.lvl + 1, i === 0 ? 5 : i === 1 ? 4 : Math.max(2, rollRarity(0.2)), null, C));
      if (bi === BIOMES.length - 1 && !s.ended) { s.ended = true; this.time.delayedCall(1200, () => bus.emit('dialog', { name: CAMP === 3 ? 'Вершина Столпа' : CAMP === 2 ? 'Небесная Обсерватория' : 'Край дороги', lines: [...ENDING, ...(s.pages.length >= 5 ? [CAMP === 3 ? 'Пять страниц журнала складываются в одну. На обороте — карта звёзд, а в углу твоё имя, вписанное рукой смотрителя.' : CAMP === 2 ? 'Пять табличек звездочёта ложатся одна к другой. Под ногами впервые появляется твоя тень.' : 'Пять страниц записок складываются в одну. Теперь ты помнишь своё имя.'] : [])], page: true, then: () => { this.victoryShown = true; bus.emit('victory'); } })); }
      else bus.emit('toast', `${e.def.name} повержен! Путь к деревне ${BIOMES[bi + 1]?.village || ''} свободен.`);
      save();
    } else if (e.def.champ) {
      bus.emit('boss', null);
      this.dropLoot(e.x, e.y, 'item', makeItem(e.lvl + 1, Math.max(2, rollRarity(0.25)), null, C));
      this.dropLoot(e.x + 40, e.y, 'gold', 40 + e.lvl * 10);
      if (this.area) { (s.areas ||= {})[this.area.id] = (s.areas[this.area.id] || 0) | 1; this.portals.forEach((p) => { if (p.kind === 'chest' && p.A === this.area && !p.off) { p.label.setText('Сундук'); this.floatText(p.x, p.ay - 140, 'Сундук открыт!', '#ffd23a', 22); } }); }
    } else {
      if (Math.random() < (e.def.elite ? 0.32 : 0.18)) this.dropLoot(e.x + rnd(-20, 20), e.y, 'item', makeItem(e.lvl, rollRarity(biomeOf(e.x) * 0.01 + (s.diff || 0) * 0.03), null, C));
      if (Math.random() < 0.08) this.dropLoot(e.x + rnd(-20, 20), e.y, 'pot', Math.random() < 0.5 ? 'hp' : 'mana');
    }
    this.time.delayedCall(50, () => { this.enemies = this.enemies.filter((o) => o !== e); });
  }

  gainXp(n) {
    const s = H.s;
    s.xp += n;
    while (s.xp >= xpNeed(s.level)) {
      s.xp -= xpNeed(s.level); s.level++; s.points++;
      const st = stats(); s.hp = st.maxHp; s.mana = st.maxMana;
      this.ringFx(this.hero.x, this.hy, 0xffd27a, 220);
      this.floatText(this.hero.x, this.hy - 300, `Уровень ${s.level}!`, '#ffd27a', 36); sfx.level();
      bus.emit('levelup');
    }
  }

  dropLoot(x, y, kind, v) {
    // предмет на земле — его растровый значок; золото и зелья — растровые спрайты
    const rk = kind === 'item' ? (v.slot === 'weapon' ? v.kind : (v.style && v.style !== 'armor' && v.style !== 'helm' ? v.style : v.slot)) : '';
    const art = kind === 'item' && this.textures.exists(`it_${rk}`);
    const key = kind === 'gold' ? 'loot_gold' : kind === 'pot' ? 'loot_pot' : art ? `it_${rk}` : `loot_${v.rarity}`;
    const sp = this.add.image(x, y - 80, key).setDepth(y + 1).setScale(art ? 0.6 : 1.3);
    const glow = kind === 'item' ? this.add.image(x, y + 6, 'fx_glow').setTint(RARITY[v.rarity].glow).setBlendMode('ADD').setAlpha(v.rarity >= 3 ? 0.9 : 0.6).setScale(v.rarity >= 3 ? 1.8 : 1.2, 0.5).setDepth(y) : null;
    this.tweens.add({ targets: sp, y, duration: 420, ease: 'Bounce.out' });
    if (kind === 'item' && v.rarity >= 3) bus.emit('toast', `${RARITY[v.rarity].name}: ${v.name}!`);
    this.loot.push({ x, y, kind, v, sp, glow, age: 0 });
  }

  updateLoot(dt) {
    this.loot = this.loot.filter((l) => {
      l.age += dt;
      if (l.age < 0.45) return true;
      const dx = this.hero.x - l.x, dy = this.hy - l.y;
      const d = Math.hypot(dx, dy);
      const skip = l.kind === 'item' && !pickAllowed(l.v.rarity); // фильтр «Подбирать»
      if (skip) return true;
      if (d < 240 && !l.full) { const k = Math.min(1, (700 * dt) / Math.max(1, d)); l.x += dx * k; l.y += dy * k; l.sp.setPosition(l.x, l.y).setDepth(l.y + 1); l.glow?.setPosition(l.x, l.y + 6); }
      if (Math.hypot(this.hero.x - l.x, this.hy - l.y) > 40) return true;
      if (l.kind === 'gold') { sfx.gold(); H.s.gold += l.v; this.floatText(l.x, l.y - 60, `+${l.v} зол.`, '#ffd23a', 20); }
      else if (l.kind === 'pot') { H.s.potions[l.v] = Math.min(10, H.s.potions[l.v] + 1); this.floatText(l.x, l.y - 60, l.v === 'hp' ? '+ зелье лечения' : '+ зелье маны', '#ff9a8a', 20); }
      else {
        if (!addToBag(l.v)) { if (!l.full) { l.full = true; bus.emit('toast', 'Сумка полна. Продайте вещи торговцу.'); } return true; }
        this.floatText(l.x, l.y - 60, l.v.name, RARITY[l.v.rarity].color, 20); sfx.item(l.v.rarity); if (l.v.rarity >= 3) heroVoice('joy', H.s.cls);
        bus.emit('bag');
      }
      l.sp.destroy(); l.glow?.destroy();
      return false;
    });
  }

  // ---------- монстры и прислужники ----------
  updateEnemies(dt) {
    const hero = this.hero;
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      if (e.net) { this.arena.netFoe(e, dt); this.drawBar(e); continue; }
      e.dots = e.dots.filter((d) => {
        d.t -= dt; d.acc = (d.acc || 0) + d.dps * dt;
        if (d.acc >= 1) { let n = Math.floor(d.acc); d.acc -= n; if (e.def.arena) n = this.arena.guardHit(e, n); e.hp -= n; this.floatText(e.x, e.y - 180 * e.def.scale, num(n), d.col, 18); this.drawBar(e); if (e.hp <= 0) this.killEnemy(e); }
        return d.t > 0;
      });
      if (e.hp <= 0) continue;
      if (e.doom) { this.updateDoom(e, dt); if (e.hp <= 0) continue; }
      if (e.thread && (e.thread.t -= dt) <= 0) e.thread = null;
      if (e.weakT > 0 && (e.weakT -= dt) <= 0 && !e.vulnT) e.weak = 0;
      e.slowT = Math.max(0, e.slowT - dt); if (!e.slowT) e.slow = 0;
      if (e.vulnT > 0) { e.vulnT -= dt; if (e.vulnT <= 0) { e.vuln = 0; e.weak = 0; e.rig.tintAll = e.def.tint && !(e.rig instanceof Puppet) ? e.def.tint : null; e.rig.restoreTint(); } }
      e.cd -= dt;
      const place = () => { e.rig.x = e.x; e.rig.y = e.y; e.rig.root.setDepth(e.y); e.rig.root.setScale(depthScale(e.y)); };
      if (e.drop) {
        const D = e.drop; D.t += dt; const k = Phaser.Math.Clamp(D.t / D.dur, 0, 1);
        place(); e.rig.y = e.y - D.h * (1 - k * k); e.rig.update(dt, 0); e.bar.clear();
        if (k >= 1) {
          e.drop = null; this.ringFx(e.x, e.y, 0xc0f0ff, 110, 0.6); this.cameras.main.shake(70, 0.0015);
          if (Math.abs(hero.x - e.x) < 90 && Math.abs(this.hy - e.y) < 60 && this.jumpY > -60) this.hitHero(e.dmg * 0.8, e);
        }
        continue;
      }
      if (e.def.arena) this.arena.tickGuard(e, dt);
      if (e.stun > 0) { e.stun -= dt; e.rig.update(dt, 0); place(); this.drawBar(e); continue; }
      // цель — ближайший из героя и прислужников
      let tgt = { x: hero.x, y: this.hy, hero: true };
      for (const m of this.minions) if (ell(m, e.x, e.y) < ell(tgt, e.x, e.y)) tgt = m;
      { const dc = this.minions.find((m) => m.decoy) || this.minions.find((m) => m.taunt && Math.abs(m.x - e.x) < 700); if (dc) tgt = dc; } // иллюзия благовоний и черепаха: все бьют их
      const dx = tgt.x - e.x, dir = Math.sign(dx) || 1, ad = Math.abs(dx);
      e.rig.face(dir);
      let mx = 0, my = 0;
      const want = e.def.ranged ? 340 : e.def.range * 0.8 + e.spacing;
      const sp = e.def.speed * (1 - e.slow) * (this.tide?.inWater(e.y) && !e.def.aquatic && !e.rig.fly ? 0.6 : 1);
      // прыжок гарпии и прочих прыгунов: дуга к цели, удар при приземлении
      if (e.leap) {
        const L = e.leap; L.t += dt; const k = Math.min(1, L.t / L.dur);
        e.x = L.x0 + (L.x1 - L.x0) * k; e.y = clampY(L.y0 + (L.y1 - L.y0) * k);
        place(); e.rig.y = e.y - Math.sin(k * Math.PI) * (e.def.swim || e.def.fly ? 0 : 150); e.rig.update(dt, 0); this.drawBar(e); // летуны и пловцы бросаются по прямой
        if (k >= 1) {
          e.leap = null; e.cd = e.def.atkCd * 1.6;
          this.ringFx(e.x, e.y, 0xd8c8a0, 120, 0.6);
          if (tgt.hero && Math.abs(hero.x - e.x) < 110 && Math.abs(this.hy - e.y) < 80 && this.jumpY > -80) { this.hitHero(e.dmg * 1.3, e); hero.x += dir * 40; }
          else if (!tgt.hero && Math.abs(tgt.x - e.x) < 110) this.hitMinion(tgt, e.dmg * 1.3, e);
        }
        continue;
      }
      if (e.def.pounce && e.attacking <= 0 && e.cd <= 0 && ad > 180 && ad < 480 && Math.abs(tgt.y - e.y) < 170) {
        e.leap = { t: 0, dur: 0.6, x0: e.x, y0: e.y, x1: tgt.x - dir * 45, y1: tgt.y };
        e.rig.play('slash', 0.6);
        continue;
      }
      // трусливая мелочь: ранена — убегает, потом возвращается
      if (e.def.coward && !e.fled && e.hp < e.maxHp * 0.45) { e.fled = true; e.flee = 2.4; }
      if (e.flee > 0) {
        e.flee -= dt;
        e.rig.face(-dir);
        e.x -= dir * sp * 1.3 * dt;
        const away = tgt.y < (LANE_TOP + LANE_BOT) / 2 ? LANE_BOT : LANE_TOP;
        e.y = clampY(e.y + Math.sign(away - e.y) * sp * 0.5 * dt);
        place(); e.rig.update(dt, sp * 1.3); this.drawBar(e);
        continue;
      }
      const wantY = clampY(CLIMB.on && e.def.ranged ? tgt.y - 300 + e.laneOff : tgt.y + (e.def.ranged ? e.laneOff * 1.5 : e.laneOff * 0.5)); // на подъёме стрелки держатся выше героя
      if (e.attacking > 0) {
        e.attacking -= dt;
        if (e.attacking <= 0) {
          if (e.def.ranged) this.enemyBolt(e, tgt);
          else if (Math.abs(tgt.x - e.x) < e.def.range + 30 && Math.abs(tgt.y - e.y) < 70) {
            if (tgt.hero) {
              if (this.jumpY > -80) {
                this.hitHero(e.dmg, e);
                if (e.def.boss) this.cameras.main.shake(140, 0.002); // удар босса — лёгкая дрожь
                const kc = e.def.knock === true ? 0.25 : e.def.knock || 0;
                if (kc && Math.random() < kc) this.knockDown(dir);
              }
            } else this.hitMinion(tgt, e.dmg, e);
            if (e.def.coward) e.flee = 0.9; // ударил — и наутёк
          }
        }
      } else if (e.aloft) {
        // висят вне досягаемости: держат 420–560 по горизонтали, при сближении быстро отплывают
        if (ad > 560) mx = sp * dir;
        else if (ad < 420) mx = -Math.max(sp, 320) * dir;
        if (Math.abs(wantY - e.y) > 6) my = Math.sign(wantY - e.y) * sp * (CLIMB.on ? 1 : 0.6);
      } else {
        if (ad > want) mx = sp * dir;
        else if (e.def.ranged && ad < 200) mx = -sp * dir;
        if (Math.abs(wantY - e.y) > 6) my = Math.sign(wantY - e.y) * sp * (CLIMB.on ? 1 : 0.6);
      }
      const inReach = CLIMB.on ? Math.hypot(ad, tgt.y - e.y) <= e.def.range && (e.def.ranged || Math.abs(tgt.y - e.y) < 70) : ad <= e.def.range && Math.abs(tgt.y - e.y) < (e.def.ranged ? 200 : 70);
      if (inReach && e.cd <= 0 && e.attacking <= 0) {
        e.cd = e.def.atkCd * rnd(0.85, 1.2); e.attacking = e.def.boss ? 0.55 : 0.35;
        e.rig.play(e.def.ranged ? 'cast' : e.def.boss ? 'slash' : pick(['slash', 'stab']), e.def.boss ? 0.8 : 0.55);
      }
      // дальние приёмы боссов: круг на земле, через миг — удар (можно увернуться)
      if (e.def.boss && BOSS_SPECIAL[e.type]) {
        e.spT = (e.spT ?? 3.5) - dt;
        if (e.spT <= 0 && ad < 950 && e.attacking <= 0 && tgt.hero) { e.spT = rnd(4.5, 7); this.bossSpecial(e); }
      }
      let nx = e.x + mx * dt;
      const vi = biomeOf(e.x);
      const vEnd = villageX(vi) + VILLAGE_W + 260;
      if (nx < vEnd && e.x >= vEnd - 1) nx = vEnd; // деревня безопасна
      if (this.sky) nx = this.sky.blockEnemy(e, nx);
      e.x = nx; e.y = clampY(e.y + my * dt);
      place();
      e.rig.update(dt, Math.hypot(mx, my));
      this.drawBar(e);
      if (Math.abs(hero.x - e.x) > 1900 && !e.def.boss) { e.hp = 0; e.rig.destroy(); e.bar.destroy(); this.enemies = this.enemies.filter((o) => o !== e); }
    }
  }

  hitMinion(m, dmg, from) {
    m.hp -= dmg; m.rig.flash(0xff4040);
    if (m.thorns && from && from.hp > 0) this.hitEnemy(from, Math.max(1, Math.round(dmg * m.thorns)), { quiet: true });
    if (m.hp > 0) return;
    if (m.charm) return this.endCharm(m, true);
    if (m.decoy) return this.endDecoy(m);
    if (m.sea) return this.dismissSea(m);
    m.rig.die(); this.minions = this.minions.filter((o) => o !== m);
  }

  updateMinions(dt) {
    for (const m of [...this.minions]) {
      if (m.decoy) {
        m.decoy.t -= dt; m.decoy.smoke.setAlpha(0.25 + 0.12 * Math.sin(this.time.now / 300));
        m.rig.update(dt, 0); m.rig.root?.setAlpha(0.45 + 0.15 * Math.sin(this.time.now / 250));
        if (m.decoy.t <= 0) this.endDecoy(m);
        continue;
      }
      if (m.charm) { m.charm.t -= dt; if (m.charm.t <= 0) { this.endCharm(m, false); continue; } }
      if (m.sea) {
        m.life -= dt; if (m.song && (m.song.t -= dt) <= 0) m.song = null;
        if (m.life <= 0) { this.dismissSea(m); continue; }
        if (m.life < 1.5) m.rig.root?.setAlpha(Math.max(0.2, m.life / 1.5));
      }
      m.cd -= dt;
      const t = this.nearest(m.ranged ? m.ranged + 100 : m.still ? 200 : 600, () => true, m);
      const sb = m.song ? 1 + m.song.buff : 1;
      let mx = 0, my = 0;
      if (m.still) { // щупальце: стоит на месте и хлещет всё рядом
        if (t && m.cd <= 0) { m.cd = 1.1; m.rig.play('slash', 0.5); const dir = Math.sign(t.x - m.x) || 1; m.rig.face(dir);
          this.time.delayedCall(200, () => { if (t.hp > 0) { this.hitEnemy(t, this.roll(m.mult * sb).d, { knock: 4 * dir }); if (m.slow) { t.slow = Math.max(t.slow || 0, m.slow); t.slowT = 1.5; } } }); }
        m.rig.update(dt, 0); continue;
      }
      if (m.ranged && t) { // элементаль: держит дистанцию и бьёт струями
        const dx = t.x - m.x, dir = Math.sign(dx) || 1; m.rig.face(dir);
        const d = Math.abs(dx);
        if (d < 260) mx = -120 * dir; else if (d > m.ranged) mx = 140 * dir;
        if (Math.abs(t.y - m.y) > 20) my = Math.sign(t.y - m.y) * 70;
        if (d <= m.ranged + 40 && m.cd <= 0) { m.cd = 1.3; m.rig.play('cast', 0.4); this.shoot({ tex: 'fx_bolt', tint: 0x7ad8ff, scale: 1.1 }, { mult: m.mult * sb, range: m.ranged + 120, speed: 760 }, m.x + dir * 30, m.y, t.x, t.y); }
        m.x += mx * dt; m.y = clampY(m.y + my * dt);
        m.rig.x = m.x; m.rig.y = m.y; m.rig.root.setDepth(m.y).setScale(depthScale(m.y)); m.rig.update(dt, Math.hypot(mx, my));
        continue;
      }
      if (t) {
        const dx = t.x - m.x, dir = Math.sign(dx) || 1; m.rig.face(dir);
        if (Math.abs(dx) > 90) mx = 140 * dir;
        if (Math.abs(t.y - m.y) > 10) my = Math.sign(t.y - m.y) * 90;
        if (Math.abs(dx) < 110 && Math.abs(t.y - m.y) < 60 && m.cd <= 0) {
          m.cd = 1.2; m.rig.play('slash', 0.5);
          this.time.delayedCall(220, () => { if (t.hp > 0) this.hitEnemy(t, this.roll(m.mult * sb).d, { knock: 8 * dir }); });
        }
      } else {
        const dx = this.hero.x - this.hero.facing * 90 - m.x;
        if (Math.abs(dx) > 40) { mx = 200 * Math.sign(dx); m.rig.face(Math.sign(dx)); }
        if (Math.abs(this.hy - m.y) > 30) my = Math.sign(this.hy - m.y) * 100;
      }
      m.x += mx * dt; m.y = clampY(m.y + my * dt);
      m.rig.x = m.x; m.rig.y = m.y; m.rig.root.setDepth(m.y).setScale(depthScale(m.y));
      m.rig.update(dt, Math.hypot(mx, my));
      if (Math.abs(this.hero.x - m.x) > 1400) { m.x = this.hero.x - 80; }
    }
  }

  enemyBolt(e, tgt) {
    const y0 = e.y, ang = Math.atan2(tgt.y - y0, tgt.x - e.x), speed = e.def.bomb ? 380 : 430;
    const sp = this.add.image(e.x + Math.cos(ang) * 30, y0 - 140, e.def.bomb ? 'fx_meteor' : 'fx_bolt').setDepth(y0 + 3).setBlendMode('ADD').setScale(e.def.bomb ? 0.7 : 1.3).setTint(e.def.ranged);
    this.projectiles.push({ sp, x: e.x, y: y0, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, life: 2.2, hostile: true, dmg: e.dmg, src: e, hit: new Set(), poison: e.def.poison });
  }

  drawBar(e) {
    const g = e.bar; g.clear();
    if (e.hp <= 0 || e.def.boss || e.def.champ) return;
    const w = 70 * Math.max(0.8, e.def.scale), y = e.y - 222 * e.def.scale * depthScale(e.y) - 6 - (e.rig.fly ? e.rig.flyH || 60 : 0);
    g.fillStyle(0x140c08, 0.8).fillRect(e.x - w / 2 - 2, y - 2, w + 4, 10);
    g.fillStyle(e.vuln ? 0xb060ff : 0xc0281c, 1).fillRect(e.x - w / 2, y, w * Math.max(0, e.hp / e.maxHp), 6);
    if (e.stun > 0) g.fillStyle(0xffd27a, 1).fillRect(e.x - w / 2, y + 7, w * Math.min(1, e.stun / 2), 2);
  }

  updateProjectiles(dt) {
    this.projectiles = this.projectiles.filter((p) => {
      p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt;
      p.sp.setPosition(p.x, p.y - 120).setDepth(p.y + 3);
      if (p.spin) p.sp.rotation += p.spin * dt;
      let done = p.life <= 0;
      if (p.hostile) {
        if (Math.abs(p.x - this.hero.x) < 40 && Math.abs(p.y - this.hy) < 45 && this.jumpY > -90) {
          this.hitHero(p.dmg, p.src); done = true;
          if (p.poison) this.floatText(this.hero.x, this.hy - 230, 'Яд!', '#8fe05a');
        }
      } else {
        for (const e of this.enemies) {
          if (e.hp <= 0 || p.hit.has(e) || ell(e, p.x, p.y) > 55) continue;
          p.hit.add(e);
          if (this.projHit(p, e)) { done = true; break; }
        }
        if (done && p.ret && !p.returning) { p.returning = true; done = false; p.vx *= -1; p.vy *= -1; p.life = 0.8; p.hit.clear(); }
        if (p.life <= 0 && p.ret && !p.returning) { p.returning = true; done = false; p.vx *= -1; p.vy *= -1; p.life = (p.ss.range / Math.hypot(p.vx, p.vy)); p.hit.clear(); }
      }
      if (done) this.tweens.add({ targets: p.sp, alpha: 0, duration: 120, onComplete: () => p.sp.destroy() });
      return !done;
    });
  }

  updateZones(dt) {
    this.zones = this.zones.filter((z) => {
      z.t -= dt; z.tick -= dt;
      z.g.setAlpha(0.35 + Math.random() * 0.3);
      if (z.tick <= 0) {
        z.tick = 0.5;
        this.enemies.forEach((e) => {
          if (e.hp <= 0 || Math.abs(e.x - z.x) > z.w / 2 || Math.abs(e.y - z.y) > 80) return;
          this.hitEnemy(e, Math.max(1, Math.round((z.dps / 2) * (z.holy && e.def.undead ? 2 : 1))), { quiet: true });
          if (z.slow) { e.slow = Math.max(e.slow, z.slow); e.slowT = 1; }
        });
      }
      z.flames?.forEach((f, i) => { f.scaleY = (0.85 + 0.25 * Math.sin(this.time.now / 90 + i * 1.7)) * (z.t < 0.6 ? z.t / 0.6 : 1); f.alpha = 0.75 + 0.2 * Math.sin(this.time.now / 60 + i); });
      if (z.t <= 0) { z.g.destroy(); z.cloud?.destroy(); z.flames?.forEach((f) => f.destroy()); return false; }
      return true;
    });
  }

  updateSpawns(dt) {
    const hero = this.hero, W = this.scale.width;
    if (this.climb && !this.area && biomeOf(hero.x) === this.climb.bi()) return; // у Столпа враги — только на подъёме
    // босс края: на той дороге, где выход
    {
      const bi = biomeOf(hero.x), spot = BOSS_AT[bi], road = this.area ? this.area.id : 'm';
      if (!H.s.bosses.includes(bi) && !this.bossSpawned[bi] && road === spot.road && hero.x > spot.x - W * 0.8 && hero.x < spot.x + 600) {
        this.bossSpawned[bi] = true;
        const B = BIOMES[bi];
        this.spawnEnemy(B.boss, spot.x, (LANE_TOP + LANE_BOT) / 2);
        this.spawnEnemy(B.monsters[2], spot.x + 90);
        this.spawnEnemy(B.monsters[1], spot.x - 60);
        bus.emit('toast', `${MONSTERS[B.boss].name} преграждает путь!`); sfx.horn();
      }
    }
    if (inVillage(hero.x)) return;
    const alive = this.enemies.filter((e) => e.hp > 0).length;
    const rain = !!BIOMES[biomeOf(hero.x)]?.vertical && !this.area; // Столп Света: враги сыплются сверху
    this.spawns = this.spawns.filter((sp) => {
      if (Math.abs(sp.x - hero.x) < W * 0.75 && alive < (rain ? 12 : 9) && biomeOf(sp.x) === biomeOf(hero.x)) {
        const side = sp.x >= hero.x ? 1 : -1;
        sp.group.forEach((t, i) => this.spawnEnemy(t, sp.champ ? sp.x : rain ? hero.x + side * rnd(160, W * 0.42) : hero.x + side * (W * 0.62 + i * 70 + rnd(0, 40)), rnd(LANE_TOP, LANE_BOT), { elite: sp.elite, champ: sp.champ, drop: rain }));
        if (sp.champ) { bus.emit('toast', 'Вожак преграждает путь!'); sfx.horn(); }
        return false;
      }
      return true;
    });
    if (this.area) return;
    this.ambush -= dt;
    if (rain && this.ambush <= 0) {
      // постоянный дождь из врагов: по 2–4 каждые несколько секунд, прямо в кадр
      this.ambush = rnd(3.5, 6);
      if (alive < 10) {
        const B = BIOMES[biomeOf(hero.x)];
        for (let i = 0; i < rint(2, 4); i++) {
          const x = hero.x + rnd(-W * 0.42, W * 0.45);
          if (!inVillage(x) && biomeOf(x) === biomeOf(hero.x)) this.spawnEnemy(pick(B.monsters), x, rnd(LANE_TOP, LANE_BOT), { drop: true });
        }
      }
      return;
    }
    if (this.ambush <= 0) {
      this.ambush = rnd(12, 18);
      if (alive < 4) {
        const B = BIOMES[biomeOf(hero.x)];
        const side = Math.random() < 0.35 ? -1 : 1;
        for (let i = 0; i < rint(1, 3); i++) {
          const x = hero.x + side * (W * 0.62 + i * 60);
          if (!inVillage(x) && biomeOf(x) === biomeOf(hero.x)) this.spawnEnemy(pick(B.monsters), x);
        }
      }
    }
  }

  // Новый круг: сброс боссов и открытых деревень, по желанию — выше сложность. Герой и вещи остаются.
  newCycle(up) {
    if (this.climb?.on) this.climb.leave(this.hero.x); // после Столпа — обычная механика
    const s = H.s, from = s.diff || 0;
    let to = from;
    if (up === true) to = Math.min(MAX_DIFF, from + 1); else if (typeof up === 'number') to = up;
    const keep = typeof up === 'number'; // смена у статуи: прогресс каждой сложности хранится отдельно
    s.dprog ||= {};
    if (keep) s.dprog[from] = { bosses: s.bosses, visited: s.visited, areas: s.areas, ended: s.ended };
    else delete s.dprog[to];
    s.diff = to; s.maxDiff = Math.max(s.maxDiff || 0, to); setLootDiff(to);
    const P = (keep && s.dprog[to]) || { bosses: [], visited: [0], areas: {}, ended: false };
    s.bosses = P.bosses; s.visited = P.visited; s.areas = P.areas; s.ended = P.ended; s.shopAt = -1;
    this.bossSpawned = {}; this.victoryShown = !!s.ended;
    const here = biomeOf(this.hero.x);
    if (keep && !this.area && inVillage(this.hero.x) && s.visited.includes(here)) { this.clearField(); this.resetSpawns(); }
    else this.travel(keep && s.visited.includes(here) ? here : 0);
    (this.gates || []).forEach((gt) => { const open = s.bosses.includes(gt.bi); this.setGate(gt, open); });
    this.portals.forEach((p) => {
      if (p.kind !== 'chest') return;
      const f = s.areas?.[p.A?.id] || 0;
      p.off = !!(f & 2); p.img.setAlpha(1).setTexture(p.off && this.textures.exists('p_chest_open') ? 'p_chest_open' : 'p_chest');
      p.label.setText(f & 1 ? 'Сундук' : 'Сундук (заперт)');
    });
    refreshShop(biomeOf(this.hero.x));
    this.obs?.resync();
    bus.emit('toast', `Сложность: ${diffName(to)}.${keep ? '' : ' Путь начинается снова.'}`);
    save();
  }

  // Сбит с ног: герой падает, не двигается и не бьёт
  bossSpecial(e) {
    const opts = BOSS_SPECIAL[e.type], a = opts[Math.floor(Math.random() * opts.length)];
    const tx = this.hero.x + rnd(-40, 40), ty = this.hy, RX = 120, RY = 42, T = 1.3;
    e.rig.play('cast', 0.7); e.attacking = 0.5; bossRoar(e.type, 2);
    const g = this.add.graphics().setDepth(ty - 5);
    const st = { t: 0 };
    this.tweens.add({ targets: st, t: 1, duration: T * 1000, onUpdate: () => {
      g.clear(); g.lineStyle(4, a.c, 0.9); g.strokeEllipse(tx, ty, RX * 2, RY * 2);
      g.fillStyle(a.c, 0.18 + 0.22 * st.t); g.fillEllipse(tx, ty, RX * 2 * st.t, RY * 2 * st.t);
    } });
    const key = `bfx_${a.p}`, has = this.textures.exists(key);
    if (a.throw && has) { // летит от босса по дуге (или падает с неба)
      const sx = a.sky ? tx - 160 : e.x, sy = a.sky ? ty - 900 : e.y - 160 * e.def.scale;
      const pr = this.add.image(sx, sy, key).setOrigin(0.5, 0.5).setDepth(ty + 50).setScale(a.sc || 0.55);
      const k = { t: 0 };
      this.time.delayedCall((T - 0.6) * 1000, () => this.tweens.add({ targets: k, t: 1, duration: 600, ease: 'Quad.easeIn', onUpdate: () => {
        pr.x = sx + (tx - sx) * k.t; pr.y = sy + (ty - 30 - sy) * k.t - (a.sky ? 0 : Math.sin(k.t * Math.PI) * 260); pr.rotation += a.sky ? 0 : 0.18;
      }, onComplete: () => pr.destroy() }));
    }
    this.time.delayedCall(T * 1000, () => {
      g.destroy();
      if (has && !a.throw) { // вырывается из земли
        const sp = this.add.image(tx, ty + 20, key).setOrigin(0.5, 1).setDepth(ty + 10).setScale(a.sc || 0.7, 0.05);
        this.tweens.add({ targets: sp, scaleY: a.sc || 0.7, duration: 140, ease: 'Back.easeOut', onComplete: () => this.tweens.add({ targets: sp, alpha: 0, delay: 600, duration: 400, onComplete: () => sp.destroy() }) });
      }
      this.ringFx(tx, ty, a.c, 160); this.cameras.main.shake(160, 0.0025); sfx.hit(true);
      const hx = this.hero.x, hy = this.hy;
      const inside = ((hx - tx) / RX) ** 2 + ((hy - ty) / RY) ** 2 <= 1 && this.jumpY > -60;
      if (inside && e.hp > 0) { this.hitHero(e.dmg * 1.4, e); this.knockDown(Math.sign(hx - tx) || 1); }
    });
  }

  knockDown(dir) {
    if (this.heroDown > 0 || this.invuln > 0) return;
    this.heroDown = 1.0; this.hero.frozen = true;
    const hero = this.hero;
    hero.x = Math.max(this.area ? this.area.x0 + 60 : 60, hero.x + dir * 90);
    this.tweens.add({ targets: hero.body, angle: -78 * hero.facing, duration: 160, ease: 'Quad.out' });
    this.floatText(hero.x, this.hy - 260, 'Сбит с ног!', '#ffb060', 26);
    this.cameras.main.shake(120, 0.006);
  }

  heroDeath() { G.paused = true; this.hero.die(); bus.emit('death'); }

  respawn() {
    const s = H.s, st = stats();
    this.heroDown = 0;
    s.gold = Math.floor(s.gold * 0.9);
    s.hp = st.maxHp; s.mana = st.maxMana;
    this.endGuard(); this.buff = null;
    if (this.climb?.on) this.climb.leave(this.hero.x);
    this.hero.destroy();
    const vi = Math.max(...s.visited.filter((v) => v <= biomeOf(s.x)));
    this.makeHero(villageX(vi) + 1000, LANE_TOP + 60);
    this.cameras.main.startFollow(this.hero.root, true, 0.12, 0);
    this.travel(vi);
    G.paused = false;
  }

  // ---------- эффекты ----------
  floatText(x, y, txt, color, size = 22) {
    const t = this.add.text(x, y, txt, { fontFamily: 'Georgia, serif', fontStyle: 'bold', fontSize: `${size}px`, color, stroke: '#140c08', strokeThickness: 5 }).setOrigin(0.5).setDepth(6000);
    this.tweens.add({ targets: t, y: y - 60, alpha: 0, duration: 900, ease: 'Quad.out', onComplete: () => t.destroy() });
  }
  slashFx(x, y, dir, color, scale) {
    const g = this.add.graphics().setDepth(y + 4).setBlendMode('ADD');
    const c = Phaser.Display.Color.HexStringToColor(color).color;
    const cx = x + dir * 40, cy = y - 120;
    g.lineStyle(10 * scale, c, 0.9); g.beginPath(); g.arc(cx, cy, 80 * scale, dir > 0 ? -1.4 : Math.PI - 1.8, dir > 0 ? 1.0 : Math.PI + 1.4); g.strokePath();
    g.lineStyle(4, 0xffffff, 0.9); g.beginPath(); g.arc(cx, cy, 72 * scale, dir > 0 ? -1.2 : Math.PI - 1.6, dir > 0 ? 0.8 : Math.PI + 1.2); g.strokePath();
    this.tweens.add({ targets: g, alpha: 0, duration: 220, onComplete: () => g.destroy() });
  }
  ringFx(x, y, tint, r, alpha = 1) {
    const g = this.add.image(x, y - 90, 'fx_glow').setTint(tint).setBlendMode('ADD').setDepth(y + 4).setScale(0.5).setAlpha(alpha);
    this.tweens.add({ targets: g, scaleX: r / 28, scaleY: r / 64, alpha: 0, duration: 520, onComplete: () => g.destroy() });
  }
  sparks(x, y, tint, depth) {
    for (let i = 0; i < 6; i++) {
      const s = this.add.image(x, y, 'fx_spark').setTint(tint).setBlendMode('ADD').setDepth(depth + 6).setScale(rnd(0.4, 0.9));
      this.tweens.add({ targets: s, x: x + rnd(-60, 60), y: y + rnd(-60, 30), alpha: 0, duration: rnd(220, 420), onComplete: () => s.destroy() });
    }
  }
  trailFx(x, y) {
    const g = this.add.image(x, y - 100, 'fx_glow').setTint(0xffd27a).setBlendMode('ADD').setScale(1.6, 3).setAlpha(0.4).setDepth(y - 1);
    this.tweens.add({ targets: g, alpha: 0, duration: 250, onComplete: () => g.destroy() });
  }
  boltLine(x0, y0, x1, y1, color) {
    const g = this.add.graphics().setDepth(5500).setBlendMode('ADD');
    const c = Phaser.Display.Color.HexStringToColor(color).color;
    const pts = [[x0, y0]];
    for (let i = 1; i < 7; i++) { const t = i / 7; pts.push([x0 + (x1 - x0) * t + rnd(-14, 14), y0 + (y1 - y0) * t + rnd(-14, 14)]); }
    pts.push([x1, y1]);
    [[8, c, 0.5], [3, 0xffffff, 1]].forEach(([w, cc, a]) => { g.lineStyle(w, cc, a); g.beginPath(); g.moveTo(...pts[0]); pts.forEach((p) => g.lineTo(...p)); g.strokePath(); });
    this.tweens.add({ targets: g, alpha: 0, duration: 260, onComplete: () => g.destroy() });
  }
  boltFx(x, y) { this.boltLine(x + rnd(-30, 30), -20, x, y - 60, '#cfe8ff'); this.ringFx(x, y, 0xcfe8ff, 90); this.cameras.main.shake(80, 0.004); }
  beamFx(x0, y0, x1, y1, tint) {
    const g = this.add.graphics().setDepth(5500).setBlendMode('ADD');
    g.lineStyle(7, tint, 0.8); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.strokePath();
    this.tweens.add({ targets: g, alpha: 0, duration: 350, onComplete: () => g.destroy() });
  }
}

export { CLASSES, SEG };
