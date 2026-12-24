// Арена у путевого камня: бой один на один в случайном крае, экран стоит на месте.
// Соперник — живой игрок (подбор 5 секунд через сервер) или бот: случайный герой того же уровня
// со случайным набором умений своего класса. За победу — золотая звезда (до 5).
import Phaser from 'phaser';
import { LANE_TOP, LANE_BOT, VIEW_H, BIOMES, CAMP, AREAS, depthScale } from './world.js';
import { CLASSES } from './classes.js';
import { makeBot, offence, defence, skillPower } from './bot.js';
import { randomName } from './names.js';
import { NET, arenaSend, player } from './net.js';
import { H, bus, stats, skillStats, rnd, pick, save } from './state.js';

const MID = Math.round((LANE_TOP + LANE_BOT) / 2);
const POTS = 2; // зелий лечения за бой — поровну герою и боту
const BOT_HIT = 0.026, BOT_STAR = 0.13; // удар бота в долях здоровья героя и прибавка за звезду
const HITS = 22; // сколько средних ударов выдерживает каждый боец
const BOARD_KEY = 'asheron-arena-board';
// как умения класса выглядят у бота
const BOT_ACT = { proj: 'bolt', chain: 'bolt', drain: 'bolt', curse: 'bolt', nova: 'nova', spin: 'nova', aura: 'nova', zone: 'meteor', meteor: 'meteor', smite: 'meteor', corpse: 'meteor', wave: 'wave', dash: 'leap', zeal: 'leap', melee: 'heavy', heal: 'heal', shield: 'heal', buff: 'rage', summon: 'rage',
  doom: 'meteor', thread: 'bolt', charm: 'rage', decoy: 'heal', foresee: 'heal', flood: 'wave', storm: 'wave', song: 'rage', mount: 'leap' };

export function localBoard() { try { return JSON.parse(localStorage.getItem(BOARD_KEY) || 'null') || { pvp: {}, bots: {} }; } catch (e) { return { pvp: {}, bots: {} }; } }
function recordLocal(mode, lvl) {
  const b = localBoard(), s = H.s, k = `${player.id}:${s.name || s.cls}`;
  const r = b[mode][k] || { n: s.name || 'Странник', c: s.cls, best: 0, wins: 0 };
  r.n = s.name || r.n; r.wins += 1; r.best = Math.max(r.best, lvl); b[mode][k] = r;
  try { localStorage.setItem(BOARD_KEY, JSON.stringify(b)); } catch (e) { /* нет хранилища */ }
}

export class Arena {
  constructor(scene) {
    this.g = scene; this.on = false; this.queue = null;
    bus.on('ar_go', (d) => this.matched(d));
    bus.on('ar', (d) => this.netMsg(d));
  }

  // ---------- подбор соперника: 5 секунд, отсчёт в центре экрана ----------
  find() {
    if (this.on || this.queue) return;
    const s = H.s;
    this.queue = { t: 5 };
    arenaSend({ t: 'ar_q', info: { pid: player.id, n: s.name || 'Странник', c: s.cls, l: s.level, camp: CAMP, g: this.g.myGear } });
    this.cd(5, 'Поиск соперника');
    this.queue.tm = setInterval(() => {
      if (!this.queue) return;
      this.queue.t -= 1;
      if (this.queue.t > 0) { this.cd(this.queue.t, 'Поиск соперника'); return; }
      clearInterval(this.queue.tm); this.queue = null;
      arenaSend({ t: 'ar_x' });
      this.begin('bot', null, Math.floor(Math.random() * BIOMES.length), 0);
    }, 1000);
  }
  matched(d) {
    if (!this.queue || this.on) return;
    clearInterval(this.queue.tm); this.queue = null;
    this.begin('pvp', d.foe, Math.max(0, Math.min(BIOMES.length - 1, d.bi | 0)), d.side | 0);
  }
  cd(n, sub) {
    let el = document.getElementById('arena-cd');
    if (!el) { el = document.createElement('div'); el.id = 'arena-cd'; document.getElementById('game-wrap')?.appendChild(el) || document.body.appendChild(el); }
    el.hidden = n == null;
    if (n == null) return;
    el.innerHTML = `<b>${n}</b>${sub ? `<small>${sub}</small>` : ''}`;
    el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
  }

  // арена — отдельное место за пределами всех дорог: там нет ни декораций, ни ловушек, ни порталов
  spot() { return Math.max(...AREAS.map((A) => A.x0 + A.len)) + 20000; }

  // ---------- начало боя ----------
  // ---------- равные условия с ботом ----------
  // стойкость: за секунду бот теряет не больше своей доли здоровья, лишний урон почти гаснет —
  // бой решает умение, а не один удар в триллион
  guardHit(e, dmg) {
    if (this.mode !== 'bot' || !e.rate) return dmg;
    const full = Math.min(dmg, Math.max(0, e.pool)); e.pool -= full;
    return Math.max(1, Math.round(full + (dmg - full) * 0.05 * Math.min(1, e.rate / Math.max(1, dmg - full))));
  }
  // оглушение короче, и после него — передышка
  guardStun(e, t) { if (this.mode !== 'bot') return t; if (e.stunCd > 0) return 0; e.stunCd = 4; return Math.min(t, 0.8); }
  tickGuard(e, dt) {
    if (this.mode !== 'bot' || !e.rate) return;
    e.pool = Math.min(e.rate, e.pool + e.rate * dt); e.stunCd = Math.max(0, (e.stunCd || 0) - dt);
    if (e.stun > 0.8) e.stun = 0.8; // заморозка и прочее, что оглушает в обход удара
    if (e.slow > 0.4) e.slow = 0.4;
    // у бота столько же зелий, сколько можно выпить герою
    e.potT = Math.max(0, (e.potT || 0) - dt);
    if (e.pots > 0 && e.potT <= 0 && e.hp < e.maxHp * 0.35) {
      e.pots--; e.potT = 6; e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.25);
      this.g.floatText(e.x, e.y - 280, '+ зелье лечения', '#ff7a6a');
    }
  }
  begin(mode, foe, bi, side) {
    const g = this.g, s = H.s, st = stats();
    this.cd(null);
    if (g.heroDown > 0 || s.hp <= 0) return;
    const ret = { x: g.hero.x, y: g.hy, A: g.area || null };
    const cx = this.spot();
    // средний удар героя: от него считаются «очки здоровья» обоих бойцов на арене
    let sum = 0; for (let i = 0; i < 24; i++) sum += g.roll(1).d;
    this.hitBase = Math.max(1, sum / 24) * HITS;
    this.pots = mode === 'bot' ? POTS : 99;
    this.on = true; this.mode = mode; this.ret = ret; this.cx = cx; this.done = false; this.sendT = 0; this.t = 0;
    g.goTo(cx + (side ? 340 : -340), MID);
    s.x = ret.x; s.y = ret.y; // в сохранении герой остаётся у камня
    g.cameras.main.stopFollow(); g.cameras.main.setBounds(cx - 3000, 0, 6000, VIEW_H); g.cameras.main.centerOn(cx, VIEW_H / 2);
    if (g.obs) g.obs.off = true;
    s.hp = st.maxHp; s.mana = st.maxMana;
    this.half = Math.min(620, g.cameras.main.width / g.cameras.main.zoom / 2 - 90);
    const c = mode === 'bot' ? pick(Object.keys(CLASSES).filter((k) => g.textures.exists(`herosp_${k}`))) : (CLASSES[foe?.c] ? foe.c : 'barbarian');
    const lvl = mode === 'bot' ? Math.round((s.level + 10 + Math.floor(Math.random() * 11)) * 1.5 ** (s.stars || 0)) : // на 10–20 уровней выше и ещё ×1,5 за каждую звезду
      Math.max(1, foe?.l | 0);
    const name = mode === 'bot' ? randomName(c, 1) : (foe?.n || 'Странник');
    const fx = cx + (side ? -340 : 340);
    const bot = mode === 'bot' ? makeBot(c, lvl) : null, bst = bot && stats(bot), botGear = bot ? Object.values(bot.equip) : [];
    const botR = botGear.length ? Math.min(...botGear.map((it) => it.rarity)) : 0;
    const rig = g.heroRig(fx, MID, c);
    if (mode === 'bot') { const k = `herosp_${c}_${botR === 5 ? 'orange' : 'yellow'}`; if (rig.setKey && g.textures.exists(k)) rig.setKey(k, 262); }
    if (mode === 'pvp' && foe?.g) try { g.dressRig(rig, foe.g); } catch (e) { /* чужие данные */ }
    rig.face(side ? 1 : -1);
    const ranged = ['amazon', 'sorceress', 'necromancer', 'tidecaller'].includes(c);
    const def = { name: `${name} · ур. ${lvl}`, hp: 1, dmg: 1, speed: 190, range: ranged ? 520 : 150, atkCd: ranged ? 1.25 : 1.0, xp: 0, scale: 1.31, champ: true, arena: true, ranged: ranged ? (c === 'sorceress' ? 0x9fd8ff : c === 'necromancer' ? 0xa8ff9a : 0xffe0a0) : 0 };
    const armorK = (100 + st.armor * 4) / 100;
    // сила бота — его настоящие характеристики против характеристик героя (корень смягчает разрыв)
    const ratio = (f) => Phaser.Math.Clamp(Math.sqrt(f(bst) / Math.max(1, f(st))), 1, 1.5);
    const S = s.stars || 0;
    const atkK = bot ? ratio(offence) : 1, defK = bot ? ratio(defence) : 1;
    this.bot = bot;
    this.botGear = botGear;
    const e = {
      type: 'arena', def, rig, lvl, x: fx, y: MID, cls: c,
      hp: mode === 'bot' ? this.hitBase * defK : 1000, maxHp: mode === 'bot' ? this.hitBase * defK : 1000,
      dmg: st.maxHp * (mode === 'bot' ? BOT_HIT * (1 + BOT_STAR * S) : 0.075) * armorK * atkK,
      cd: 1.2, stun: 0, slow: 0, slowT: 0, dots: [], vuln: 0, vulnT: 0, weak: 0, attacking: 0, spacing: 0, laneOff: 0,
      bar: g.add.graphics().setDepth(4500), net: mode === 'pvp',
    };
    if (mode === 'bot') {
      // навыки бота: ранги, усиления и перки повышают силу, вещи — крит, вампиризм, скорость и перезарядку
      e.skills = bot.bar.map((id) => { const d = CLASSES[c].skills[id], ss = skillStats(id, bot); return { id, name: d.name, act: BOT_ACT[d.type] || 'bolt', color: d.color, k: Math.min(2, 1 + (skillPower(id, bot) - 1) * 0.35), cd: Phaser.Math.Clamp(ss.cd, 2.5, 14), left: 0 }; });
      e.crit = bst.crit; e.leech = bst.leech; e.cdr = bst.cdr; e.cap = st.maxHp * 0.45 * armorK;
      def.speed = Math.round(190 * Math.min(1.5, bst.speed));
      e.skT = 1.2; e.cd = 0.5; e.pots = POTS;
      e.rate = e.maxHp / (9 + 1.5 * S); e.pool = e.rate; // самый короткий бой: 9 с без звёзд, около 16 с при пяти
    } else { e.tx = fx; e.ty = MID; e.fhp = 1; }
    this.foe = e;
    g.enemies.push(e);
    bus.emit('boss', e);
    this.label = g.add.text(fx, MID - 300, def.name, { fontFamily: 'Georgia, serif', fontSize: '18px', color: '#ffb0a0', stroke: '#140a08', strokeThickness: 5 }).setOrigin(0.5).setDepth(4000);
    this.backdrop(true);
    this.cd('Бой!', mode === 'bot' ? `Соперник: ${name}, ${CLASSES[c].name} · ур. ${lvl}, вещи: ${botGear.filter((it) => it.rarity === 5).length} эпох., ${botGear.filter((it) => it.rarity === 4).length} уник.` : `Соперник: ${name}`);
    setTimeout(() => { if (this.on) this.cd(null); }, 1300);
    bus.emit('arena');
  }

  // задник арены — одна картина на весь экран (поверх фонов края, под бойцами)
  backdrop(on) {
    const g = this.g;
    const front = (v) => Object.entries(g.sets || {}).forEach(([k, set]) => set.layers.forEach((l) => { if (l.s.depth >= 4999 && (!v || k === g.curKey)) l.s.setVisible(v); }));
    this.hideFront = () => front(false);
    if (!on) { this.bg?.setVisible(false); front(true); return; }
    const show = () => {
      if (!this.on) return;
      const cam = g.cameras.main;
      if (!this.bg) this.bg = g.add.image(0, 0, 'arena_bg').setOrigin(0).setScrollFactor(0).setDepth(9);
      this.bg.setVisible(true).setDisplaySize(cam.width / cam.zoom, VIEW_H);
      front(false);
    };
    if (g.textures.exists('arena_bg')) return show();
    g.load.image('arena_bg', 'img/arena_bg.jpg');
    g.load.once('complete', show); g.load.start();
  }

  // границы арены: экран не прокручивается
  minX() { return this.cx - this.half; }
  maxX() { return this.cx + this.half; }

  update(dt) {
    if (!this.on) return;
    const g = this.g, e = this.foe;
    this.t += dt;
    if (this.bg?.visible) this.hideFront?.(); // фоны края могли догрузиться позже
    if (e && e.hp > 0) {
      e.x = Phaser.Math.Clamp(e.x, this.minX(), this.maxX());
      this.label.setPosition(e.x, e.y - 300 * depthScale(e.y) + (e.rig.jumpY || 0));
      if (this.mode === 'bot' && !this.done && e.stun <= 0 && !e.leap) this.botSkills(e, dt);
    }
    if (this.mode === 'pvp' && !this.done) {
      this.sendT += dt;
      if (this.sendT > 0.1) {
        this.sendT = 0;
        arenaSend({ t: 'ar', s: { x: Math.round(g.hero.x - this.cx), y: Math.round(g.hy), f: g.hero.facing, a: g.lastCast || 0, hp: Math.max(0, H.s.hp / stats().maxHp) } });
      }
      if (this.t > 8 && !this.lastMsg) this.lastMsg = this.t;
    }
  }

  // соперник-игрок: двигается по сообщениям сети
  netFoe(e, dt) {
    const k = Math.min(1, dt * 10), ox = e.x, oy = e.y;
    e.x += (e.tx - e.x) * k; e.y += (e.ty - e.y) * k;
    e.rig.x = e.x; e.rig.y = e.y; e.rig.root.setDepth(e.y); e.rig.root.setScale(depthScale(e.y));
    e.rig.update(dt, Math.hypot(e.x - ox, e.y - oy) / Math.max(dt, 0.001));
    e.hp = Math.max(1, e.fhp * e.maxHp); // здоровье соперника — только по его же сообщениям
  }
  netMsg(d) {
    if (!this.on || this.mode !== 'pvp' || this.done) return;
    const e = this.foe;
    if (d.s && e) {
      e.tx = this.cx + d.s.x; e.ty = Phaser.Math.Clamp(d.s.y, LANE_TOP, LANE_BOT); e.fhp = d.s.hp;
      e.rig.face(d.s.f);
      if (d.s.a && d.s.a !== e.ca) { e.ca = d.s.a; e.rig.play(pick(['slash', 'cast', 'stab']), 0.45); }
    }
    if (typeof d.hit === 'number' && d.hit > 0) {
      const st = stats(), dmg = Math.max(1, Math.round(d.hit * st.maxHp));
      H.s.hp -= dmg;
      this.g.hero.flash(0xff3030);
      this.g.floatText(this.g.hero.x, this.g.hy - 250, `-${dmg}`, '#ff5040', 26);
      if (H.s.hp <= 0) this.lose();
    }
    if (d.dead) { if (e) e.fhp = 0; this.win(); }
    if (d.gone) this.win(true);
  }
  // мой удар по сопернику-игроку: шлём долю его здоровья
  hitNet(e, dmg) {
    if (this.done) return;
    const frac = Math.min(0.5, dmg / this.hitBase);
    arenaSend({ t: 'ar', hit: frac });
    this.g.floatText(e.x + rnd(-20, 20), e.y - 280, String(dmg), '#fff4e0', 24);
    e.rig.flash(0xffffff);
  }

  // ---------- умения бота ----------
  botSkills(e, dt) {
    const g = this.g, hx = g.hero.x, hy = g.hy, dir = Math.sign(hx - e.x) || 1;
    e.skT -= dt;
    if (e.skT > 0 || !e.skills?.length || e.attacking > 0) return;
    const ready = e.skills.filter((q) => this.t >= q.left); if (!ready.length) return;
    e.skT = rnd(2.2, 3.6) * (1 - (e.cdr || 0));
    const sk = pick(ready), col = Phaser.Display.Color.HexStringToColor(sk.color || '#ffffff').color;
    g.floatText(e.x, e.y - 330, sk.name, sk.color || '#ffd8a0', 20);
    sk.left = this.t + sk.cd;
    e.rig.play('cast', 0.5);
    // удар навыком: сила навыка, крит и вампиризм; один удар не отнимает больше 45% здоровья героя
    const strike = (m) => {
      const crit = Math.random() < e.crit, hp0 = H.s.hp;
      g.hitHero(Math.min(e.cap, e.dmg * m * sk.k * (crit ? 1.7 : 1)), e);
      const took = Math.max(0, hp0 - H.s.hp);
      if (crit && took) g.floatText(hx, hy - 285, 'Крит!', '#ffd23a', 20);
      if (e.leech && took && e.hp > 0) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * (took / stats().maxHp) * Math.min(0.5, e.leech));
    };
    const near = (r) => Math.abs(hx - e.x) < r && Math.abs(hy - e.y) < r * 0.45 && g.jumpY > -80;
    if (sk.act === 'bolt') {
      const save = e.def.ranged, d0 = e.dmg; e.def.ranged = col; e.dmg = Math.min(e.cap, d0 * sk.k);
      for (const oy of [-70, 0, 70]) g.enemyBolt(e, { x: hx, y: hy + oy });
      e.def.ranged = save; e.dmg = d0;
    } else if (sk.act === 'nova') {
      g.ringFx(e.x, e.y, col, 280);
      if (near(280)) strike(1.5);
    } else if (sk.act === 'wave') {
      g.ringFx(e.x, e.y, col, 340);
      if (near(340)) { strike(1.2); g.knockDown(dir); }
    } else if (sk.act === 'meteor') {
      const tx = hx, ty = hy;
      g.ringFx(tx, ty, 0xff6030, 130, 0.9);
      g.time.delayedCall(800, () => {
        if (!this.on || this.done) return;
        g.ringFx(tx, ty, col, 160); g.cameras.main.shake(120, 0.006);
        if (Math.abs(g.hero.x - tx) < 140 && Math.abs(g.hy - ty) < 70) strike(2.2);
      });
    } else if (sk.act === 'leap') {
      e.leap = { t: 0, dur: 0.55, x0: e.x, y0: e.y, x1: Phaser.Math.Clamp(hx - dir * 70, this.minX(), this.maxX()), y1: hy };
    } else if (sk.act === 'heavy') {
      if (near(190)) { strike(2); g.cameras.main.shake(100, 0.005); }
      else e.leap = { t: 0, dur: 0.5, x0: e.x, y0: e.y, x1: Phaser.Math.Clamp(hx - dir * 70, this.minX(), this.maxX()), y1: hy };
    } else if (sk.act === 'heal') {
      e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.12 * sk.k); g.ringFx(e.x, e.y, 0x9affa0, 160);
    } else if (sk.act === 'rage') {
      e.dmg = Math.min(e.cap, e.dmg * (1 + 0.1 * sk.k)); g.ringFx(e.x, e.y, 0xff5040, 160);
    }
  }

  // ---------- итог ----------
  win(byLeave) {
    if (!this.on || this.done) return;
    this.done = true;
    const g = this.g, s = H.s, e = this.foe;
    if (e) { e.hp = 0; e.rig.die(); e.bar.clear(); }
    s.stars = Math.min(5, (s.stars || 0) + 1);
    const mode = this.mode === 'pvp' ? 'pvp' : 'bots';
    recordLocal(mode, e?.lvl || 1);
    arenaSend({ t: 'ar_win', mode, pid: player.id, lvl: e?.lvl || 1, n: s.name || 'Странник', c: s.cls });
    bus.emit('boss', null); bus.emit('stars');
    this.cd('★', byLeave ? 'Соперник покинул арену. Победа!' : 'Победа! Золотая звезда');
    save();
    setTimeout(() => this.end(), 2800);
  }
  lose() {
    if (!this.on || this.done) return;
    this.done = true;
    if (this.mode === 'pvp') arenaSend({ t: 'ar', dead: 1 });
    H.s.hp = 1;
    const had = H.s.stars || 0; H.s.stars = Math.max(0, had - 1); bus.emit('stars'); save();
    this.g.knockDown?.(-this.g.hero.facing || -1);
    bus.emit('boss', null);
    this.cd('✕', had ? 'Поражение: звезда потеряна' : 'Поражение');
    setTimeout(() => this.end(), 2800);
  }
  end() {
    if (!this.on) return;
    const g = this.g, e = this.foe, st = stats();
    this.cd(null);
    if (e) { g.enemies = g.enemies.filter((o) => o !== e); e.bar.destroy(); if (!e.rig.dead) e.rig.destroy(); }
    this.label?.destroy(); this.foe = null;
    this.on = false;
    if (this.mode === 'pvp') arenaSend({ t: 'ar_x' });
    if (g.obs) g.obs.off = false;
    g.heroDown = 0; g.hero.frozen = false; g.hero.body.angle = 0;
    H.s.hp = st.maxHp; H.s.mana = st.maxMana;
    g.goTo(this.ret.x, this.ret.y, this.ret.A);
    this.backdrop(false);
    g.cameras.main.startFollow(g.hero.root, true, 0.12, 0);
    bus.emit('arena');
  }
}
