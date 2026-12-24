// Архетипы навыков. Каждый каст получает сцену g, id навыка, параметры ss и описание def.
// Возвращает true, если навык сработал.
import Phaser from 'phaser';
import { H, stats, rnd, pick, bus } from './state.js';

const ell = (a, x, y) => Math.hypot(a.x - x, (a.y - y) * 2.2);
const col = (hex) => Phaser.Display.Color.HexStringToColor(hex).color;

export function castSkill(g, id, ss, def) {
  const hero = g.hero, hx = hero.x, hy = g.hy;
  const face = (t) => { const d = Math.sign(t.x - hx) || hero.facing; hero.face(d); return d; };
  const C = col(def.color);
  switch (def.type) {
    case 'melee': {
      const t = g.nearest(ss.range, (e) => !e.aloft && Math.abs(e.y - hy) < 70); if (!t) return false;
      const dir = face(t); hero.play('slash', 0.42); g.castLock = 0.3;
      g.time.delayedCall(170, () => {
        g.slashFx(hero.x, g.hy, dir, def.color, 1);
        const others = g.enemies.filter((e) => e !== t && e.hp > 0 && !e.aloft && ell(e, hero.x + dir * 60, g.hy) < ss.range + 30).slice(0, ss.extra || 0);
        [t, ...others].forEach((e) => { const r = g.roll(ss.mult, ss); g.hitEnemy(e, r.d, { crit: r.crit, knock: (ss.knock || 14) * dir, bleed: ss.bleed ? r.d * ss.bleed : 0, stun: ss.stun, leech: ss.leech, burn: ss.burn ? r.d * ss.burn : 0 }); });
        g.wear('weapon', 0.06);
      });
      return true;
    }
    case 'zeal': {
      const t = g.nearest(ss.range, (e) => !e.aloft && Math.abs(e.y - hy) < 70); if (!t) return false;
      face(t); g.castLock = 0.13 * ss.hits + 0.1;
      for (let i = 0; i < ss.hits; i++) g.time.delayedCall(i * 130, () => {
        const tt = t.hp > 0 ? t : g.nearest(ss.range, (e) => !e.aloft); if (!tt) return;
        const d = face(tt); hero.play(i % 2 ? 'stab' : 'slash', 0.16);
        const last = i === ss.hits - 1;
        const r = g.roll(ss.mult * (last ? ss.finisher : 1) * (ss.undead && tt.def.undead ? 2 : 1), ss);
        g.hitEnemy(tt, r.d, { crit: r.crit, knock: 6 * d, leech: ss.leech, burn: ss.burn ? r.d * ss.burn : 0 });
        g.slashFx(hero.x, g.hy, d, def.color, 0.7 + (last ? 0.4 : 0));
      });
      g.wear('weapon', 0.08);
      return true;
    }
    case 'spin': {
      if (!g.nearest(ss.range, (e) => !e.aloft)) return false;
      const dur = 0.2 * ss.hits + 0.1; hero.play('spin', dur); hero.action.turns = ss.hits; g.castLock = dur;
      const ring = g.add.image(hx, hy - 90, 'fx_glow').setTint(C).setBlendMode('ADD').setDepth(hy + 2).setAlpha(0.5).setScale(ss.range / 32, ss.range / 80);
      g.tweens.add({ targets: ring, alpha: 0, duration: dur * 1000, onComplete: () => ring.destroy() });
      for (let i = 0; i < ss.hits; i++) g.time.delayedCall(i * 200 + 80, () => {
        ring.setPosition(hero.x, g.hy - 90);
        g.enemies.forEach((e) => {
          if (e.hp <= 0 || e.aloft || ell(e, hero.x, g.hy) > ss.range) return;
          const r = g.roll(ss.mult, ss); g.hitEnemy(e, r.d, { crit: r.crit, knock: ss.pull ? -16 * ss.pull * Math.sign(e.x - hero.x) : 10 * Math.sign(e.x - hero.x) });
          if (ss.pull) e.y += (g.hy - e.y) * 0.25;
        });
        g.slashFx(hero.x, g.hy, i % 2 ? 1 : -1, def.color, ss.range / 150);
      });
      g.wear('weapon', 0.08);
      return true;
    }
    case 'proj': {
      const t = g.nearest(ss.range); if (!t) return false;
      const dir = face(t); hero.play(def.tex === 'fx_arrow' ? 'cast' : 'throw', 0.38); g.castLock = 0.28;
      const n = ss.count || 1;
      for (let i = 0; i < n; i++) {
        const delay = ss.fan ? 160 : 160 + i * 120;
        g.time.delayedCall(delay, () => {
          let tx = t.x, ty = t.y;
          if (ss.fan && n > 1) { tx = hero.x + dir * ss.range; ty = Phaser.Math.Clamp(g.hy + (i - (n - 1) / 2) * 50, g.laneTop, g.laneBot); }
          else if (t.hp <= 0) { const nt = g.nearest(ss.range); if (nt) { tx = nt.x; ty = nt.y; } }
          g.shoot(def, ss, hero.x + dir * 30, g.hy, tx, ty);
        });
      }
      return true;
    }
    case 'wave': {
      const t = g.nearest(ss.range, (e) => !e.aloft); if (!t) return false;
      const dir = face(t); hero.play('slam', 0.6); g.castLock = 0.55;
      g.time.delayedCall(300, () => {
        g.cameras.main.shake(160, 0.006);
        const hit = new Set(), x0 = hero.x, y0 = g.hy;
        const wave = g.add.image(x0, y0 + 10, 'fx_wave').setOrigin(0.5, 1).setDepth(y0 + 5).setBlendMode('ADD').setScale(dir * 1.2, 1.2);
        g.tweens.addCounter({ from: 0, to: 1, duration: 380, onUpdate: (tw) => {
          const x = x0 + dir * ss.range * tw.getValue(); wave.x = x;
          g.enemies.forEach((e) => { if (e.hp > 0 && !e.aloft && !hit.has(e) && Math.abs(e.x - x) < 55 && Math.abs(e.y - y0) < 90) { hit.add(e); const r = g.roll(ss.mult, ss); g.hitEnemy(e, r.d, { crit: r.crit, stun: ss.stun, knock: 10 * dir }); } });
        }, onComplete: () => wave.destroy() });
        if (ss.burn) g.addZone(x0 + dir * ss.range / 2, y0, ss.range, 3, g.roll(ss.mult).d * ss.burn, 0xff6a20);
      });
      return true;
    }
    case 'nova': {
      if (!g.nearest(ss.range * 0.9)) return false;
      hero.play('cast', 0.45); g.castLock = 0.35;
      const blast = () => {
        g.ringFx(hero.x, g.hy, ss.tint || C, ss.range);
        g.enemies.forEach((e) => {
          if (e.hp <= 0 || e.aloft || ell(e, hero.x, g.hy) > ss.range) return;
          const r = g.roll(ss.mult, ss);
          g.hitEnemy(e, r.d, { crit: r.crit, slow: ss.slow, stun: Math.max(ss.stun || 0, ss.freeze || 0), freeze: !!ss.freeze, knock: 12 * Math.sign(e.x - hero.x) });
        });
      };
      g.time.delayedCall(150, blast);
      if (ss.twice) g.time.delayedCall(650, blast);
      return true;
    }
    case 'chain': {
      const t = g.nearest(ss.range); if (!t) return false;
      face(t); hero.play('cast', 0.35); g.castLock = 0.3;
      g.time.delayedCall(120, () => g.chainLightning({ x: hero.x, y: g.hy - 120 }, t, ss.jumps, ss, def.color));
      return true;
    }
    case 'meteor': {
      const t = g.nearest(ss.range); if (!t) return false;
      face(t); hero.play('cast', 0.5); g.castLock = 0.4;
      const targets = [t, ...g.enemies.filter((e) => e !== t && e.hp > 0 && Math.abs(e.x - hx) < ss.range)].slice(0, ss.count);
      targets.forEach((e, i) => g.time.delayedCall(i * 260, () => g.meteor(e.x, e.y, ss)));
      return true;
    }
    case 'dash': {
      const t = g.nearest(ss.range, (e, d) => d >= ss.min); if (!t) return false;
      const dir = face(t); g.invuln = 0.4; g.castLock = 0.45;
      const x1 = t.x - dir * 80, y1 = t.y;
      const x0 = hero.x, y0 = g.hy;
      const arrive = () => {
        g.dashing = false; hero.play('stab', 0.3);
        if (t.hp > 0) { const r = g.roll(ss.mult, ss); g.hitEnemy(t, r.d, { crit: r.crit, knock: 50 * dir, stun: ss.stun }); }
        g.slashFx(hero.x, g.hy, dir, def.color, 1);
        if (ss.landZone) g.addZone(hero.x, g.hy, 220, 3, g.roll(1).d * ss.landZone, id === 'bash' ? 0xfff0a0 : 0xff6a20);
        if (ss.ram) g.enemies.forEach((e) => { if (e !== t && e.hp > 0 && Math.min(x0, hero.x) - 40 < e.x && e.x < Math.max(x0, hero.x) + 40 && Math.abs(e.y - (y0 + y1) / 2) < 90) { const r = g.roll(ss.mult * 0.6); g.hitEnemy(e, r.d, { knock: 30 * dir }); } });
      };
      g.dashing = true;
      if (def.blink) {
        g.ringFx(hero.x, g.hy, C, 90);
        hero.root.setAlpha(0.2);
        g.time.delayedCall(140, () => { hero.x = x1; g.hy = y1; hero.root.y = y1; hero.root.setAlpha(1); g.ringFx(hero.x, g.hy, C, 120); arrive(); });
      } else {
        hero.play('slam', 0.3);
        g.tweens.add({ targets: hero.root, x: x1, y: y1, duration: 240, ease: 'Quad.in', onUpdate: () => { g.hy = hero.root.y; g.trailFx(hero.x, g.hy); }, onComplete: arrive });
      }
      return true;
    }
    case 'buff': {
      if (!g.nearest(ss.range)) return false;
      hero.play('cry', 0.6); g.castLock = 0.4;
      const st = stats();
      g.buff = { v: ss.buff, t: ss.dur };
      if (ss.heal) g.healHero(st.maxHp * ss.heal);
      g.enemies.forEach((e) => { if (ell(e, hx, hy) < ss.range) { if (ss.slow) { e.slow = ss.slow; e.slowT = 4; } if (ss.stunAll) e.stun = Math.max(e.stun, ss.stunAll); } });
      g.ringFx(hero.x, g.hy, C, ss.range);
      g.floatText(hero.x, g.hy - 270, def.name, def.color);
      return true;
    }
    case 'shield': {
      const st = stats();
      if (g.guard || H.s.hp > st.maxHp * 0.7 || !g.nearest(ss.range)) return false;
      hero.play('cast', 0.4); g.castLock = 0.25;
      g.guard = { v: st.maxHp * ss.absorb, t: ss.dur, thorns: ss.thorns, heal: ss.heal };
      g.shieldFx = g.add.image(hero.x, g.hy - 110, 'fx_glow').setTint(C).setBlendMode('ADD').setScale(4.6, 5.8).setAlpha(0.45);
      g.floatText(hero.x, g.hy - 270, def.name, def.color);
      return true;
    }
    case 'zone': {
      const t = g.nearest(ss.range); if (!t) return false;
      face(t); hero.play('cast', 0.4); g.castLock = 0.3;
      g.addZone(t.x, t.y, ss.w, ss.dur, g.roll(ss.mult, ss).d, def.tint || C, { slow: ss.slow, holy: id === 'sanct' });
      return true;
    }
    case 'aura': {
      if (!g.nearest(ss.range)) return false;
      g.ringFx(hero.x, g.hy, def.tint || C, ss.range, 0.25);
      g.enemies.forEach((e) => { if (e.hp > 0 && ell(e, hero.x, g.hy) < ss.range) { const r = g.roll(ss.mult * (ss.undead && e.def.undead ? 2 : 1), ss); g.hitEnemy(e, r.d, { crit: r.crit, quiet: true }); } });
      return true;
    }
    case 'heal': {
      const st = stats();
      if (H.s.hp > st.maxHp * 0.6) return false;
      hero.play('cast', 0.5); g.castLock = 0.3;
      g.healHero(st.maxHp * ss.heal);
      if (ss.mana2) H.s.mana = Math.min(st.maxMana, H.s.mana + st.maxMana * ss.mana2);
      g.ringFx(hero.x, g.hy, C, 200);
      if (ss.smite) g.enemies.forEach((e) => { if (e.hp > 0 && e.def.undead && ell(e, hero.x, g.hy) < 320) g.hitEnemy(e, Math.round(st.maxHp * ss.heal * 0.5 * ss.smite), {}); });
      return true;
    }
    case 'smite': {
      const t = g.nearest(ss.range); if (!t) return false;
      face(t); hero.play('cast', 0.4); g.castLock = 0.3;
      const strike = (e) => {
        g.boltFx(e.x, e.y);
        const r = g.roll(ss.mult, ss); g.hitEnemy(e, r.d, { crit: r.crit, stun: ss.stun });
        if (ss.splash) g.enemies.forEach((o) => { if (o !== e && o.hp > 0 && ell(o, e.x, e.y) < ss.splash) g.hitEnemy(o, Math.round(r.d * 0.5), {}); });
      };
      g.time.delayedCall(150, () => strike(t));
      if (ss.extraBolts) g.enemies.filter((e) => e !== t && e.hp > 0 && Math.abs(e.x - t.x) < 400).slice(0, ss.extraBolts).forEach((e, i) => g.time.delayedCall(300 + i * 150, () => strike(e)));
      return true;
    }
    case 'summon': {
      if (ss.sea) { // морские призывы русалки: у каждого вида свой предел
        const have = g.minions.filter((m) => m.sea === ss.sea).length;
        if (have >= ss.max || !g.nearest(ss.range)) return false;
        hero.play('cast', 0.5); g.castLock = 0.35;
        for (let i = 0; i < Math.min(ss.count, ss.max - have); i++) g.spawnSea(ss, i);
        return true;
      }
      if (g.minions.length >= ss.max || !g.nearest(ss.range)) return false;
      hero.play('cast', 0.5); g.castLock = 0.35;
      g.spawnMinion(ss);
      return true;
    }
    case 'corpse': {
      const used = [];
      for (const c of g.corpses) {
        if (used.length >= ss.count) break;
        if (Math.abs(c.x - hx) > ss.range) continue;
        if (g.enemies.some((e) => e.hp > 0 && ell(e, c.x, c.y) < ss.radius)) used.push(c);
      }
      if (!used.length) return false;
      hero.play('cast', 0.4); g.castLock = 0.3;
      used.forEach((c, i) => g.time.delayedCall(120 + i * 150, () => g.explodeCorpse(c, ss)));
      return true;
    }
    // ---- Зовущая прилив ----
    case 'mount': {
      if (g.mount) return false;
      hero.play('cast', 0.4); g.castLock = 0.2;
      g.startMount(ss);
      return true;
    }
    case 'flood': {
      if (g.flood) return false;
      if (g.sea?.active() || (g.tide?.active() && g.tide.level > 0)) { if (!g.floodWarn || g.time.now - g.floodWarn > 4000) { g.floodWarn = g.time.now; bus.emit('toast', 'Вода и так высока — прилив не поднять'); } return false; }
      if (!g.nearest(ss.range)) return false;
      hero.play('cast', 0.6); g.castLock = 0.4;
      g.startFlood(ss);
      return true;
    }
    case 'storm': {
      if (g.storm || !g.nearest(ss.range)) return false;
      hero.play('cast', 0.6); g.castLock = 0.4;
      g.startStorm(ss);
      return true;
    }
    case 'song': {
      const mine = g.minions.filter((m) => m.sea);
      if (!mine.length) return false;
      hero.play('cast', 0.6); g.castLock = 0.4;
      for (const m of mine) { m.hp = Math.min(m.maxHp, m.hp + m.maxHp * ss.heal); m.life += ss.extend; m.song = { t: ss.dur, buff: ss.buff }; g.ringFx(m.x, m.y, 0xe8f4ff, 80, 0.6); }
      g.ringFx(hero.x, g.hy, C, 220);
      g.floatText(hero.x, g.hy - 270, 'Песнь прилива', '#e8f4ff', 22);
      return true;
    }
    // ---- Оракул ----
    case 'doom': {
      const big = (e) => e.def.boss || e.def.champ || e.def.arena;
      let near = g.enemies.filter((e) => e.hp > 0 && !e.doom && ell(e, hx, hy) < ss.range);
      if (!near.length) return false;
      if (ss.all && near.length < 3 && !near.some(big)) return false;
      near.sort((a, b) => ell(a, hx, hy) - ell(b, hx, hy));
      near = near.slice(0, ss.count);
      face(near[0]); hero.play('cast', 0.5); g.castLock = 0.35;
      near.forEach((e) => g.setDoom(e, ss));
      if (ss.all) g.ringFx(hero.x, g.hy, C, ss.range);
      return true;
    }
    case 'thread': {
      const near = g.enemies.filter((e) => e.hp > 0 && !e.thread && ell(e, hx, hy) < ss.range).sort((a, b) => ell(a, hx, hy) - ell(b, hx, hy)).slice(0, ss.count);
      if (near.length < 2) return false;
      face(near[0]); hero.play('cast', 0.45); g.castLock = 0.3;
      const id = (g.threadId = (g.threadId || 0) + 1);
      near.forEach((e) => { e.thread = { id, t: ss.dur, share: ss.share }; });
      return true;
    }
    case 'charm': {
      const ok = (e) => e.hp > 0 && !e.def.boss && !e.def.champ && !e.def.arena && !e.net && !e.drop && ell(e, hx, hy) < ss.range;
      const near = g.enemies.filter(ok).sort((a, b) => ell(a, hx, hy) - ell(b, hx, hy)).slice(0, ss.count);
      if (!near.length) return false;
      face(near[0]); hero.play('cast', 0.5); g.castLock = 0.35;
      near.forEach((e) => g.charmEnemy(e, ss));
      return true;
    }
    case 'decoy': {
      if (g.minions.some((m) => m.decoy) || !g.nearest(ss.range)) return false;
      hero.play('cast', 0.5); g.castLock = 0.35;
      g.spawnDecoy(ss);
      return true;
    }
    case 'foresee': {
      if ((g.foresee?.n || 0) > 0 || !g.nearest(ss.range)) return false;
      hero.play('cast', 0.4); g.castLock = 0.25;
      g.foresee = { n: ss.n, t: ss.dur, down: ss.down };
      g.ringFx(hero.x, g.hy, C, 140);
      g.floatText(hero.x, g.hy - 270, `Предвидение ×${ss.n}`, '#fff0c0', 22);
      return true;
    }
    case 'curse': {
      const near = g.enemies.filter((e) => e.hp > 0 && ell(e, hx, hy) < ss.range && !(e.vulnT > 1));
      if (near.length < 2 && !near.some((e) => e.def.boss)) return false;
      hero.play('cast', 0.45); g.castLock = 0.3;
      near.forEach((e) => { e.vuln = ss.vuln; e.vulnT = ss.dur; if (ss.weak) { e.weak = ss.weak; e.weakT = ss.dur; } e.rig.tintAll = 0xc0a0ff; e.rig.restoreTint(); });
      g.ringFx(hero.x, g.hy, C, ss.range);
      return true;
    }
    case 'drain': {
      const t = g.nearest(ss.range); if (!t) return false;
      face(t); hero.play('cast', 0.4); g.castLock = 0.3;
      const targets = [t, ...g.enemies.filter((e) => e !== t && e.hp > 0 && ell(e, hx, hy) < ss.range)].slice(0, 1 + (ss.extra || 0));
      targets.forEach((e) => {
        g.beamFx(hero.x, g.hy - 120, e.x, e.y - 100, 0xc0303a);
        const r = g.roll(ss.mult, ss); g.hitEnemy(e, r.d, { crit: r.crit }); g.leechHero(r.d, ss.leech, e);
      });
      return true;
    }
  }
  return false;
}

export { pick, rnd };
