// Общий мир «Ашерона»: игроки рядом, чат, поединки арены, таблица лидеров.
// Ничего не знает о хостинге. Обёртки: server.js (Node — Render, свой компьютер), worker.js (Cloudflare).
const clean = (v, n) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').slice(0, n);
const MAX_MSG = 8 * 1024;
function gear(src) {
  const g = {};
  for (const [k, v] of Object.entries(src || {})) if (typeof v === 'string' && /^g_[a-z]+_[0-5]$/.test(v) && k.length < 4) g[k] = v;
  return g;
}
function sanitizeState(st) {
  if (!st || typeof st !== 'object') return null;
  return { n: clean(st.n, 24), c: clean(st.c, 16), l: st.l | 0, k: clean(st.k, 12), b: st.b | 0, x: Number(st.x) || 0, y: Number(st.y) || 0, f: st.f === -1 ? -1 : 1, g: gear(st.g), d: st.d | 0, a: st.a | 0 };
}
const cleanInfo = (i) => ({ pid: clean(i?.pid, 24), n: clean(i?.n, 24), c: clean(i?.c, 16), l: Math.max(1, Math.min(999, i?.l | 0)), camp: [2, 3].includes(i?.camp) ? i.camp : 1, g: gear(i?.g) });

// link: { send(строка), close(), open() } — соединение игрока; saveBoard(таблица) — сохранить лидеров
export function createWorld({ board, saveBoard } = {}) {
  board = { pvp: {}, bots: {}, ...(board || {}) };
  const peers = new Set(), queue = []; // queue — ждут соперника на арене
  const say = (p, o) => { if (p.link.open()) try { p.link.send(JSON.stringify(o)); } catch (e) { /* закрывается */ } };
  const all = (o, except) => { const s = JSON.stringify(o); for (const p of peers) if (p !== except && p.link.open()) try { p.link.send(s); } catch (e) { /* закрывается */ } };
  const topOf = (m) => Object.values(board[m]).sort((a, b) => b.best - a.best || b.wins - a.wins).slice(0, 30);
  const unqueue = (p) => { const i = queue.findIndex((q) => q.p === p); if (i >= 0) queue.splice(i, 1); };
  const endDuel = (p, why) => { const f = p.foe; p.foe = null; if (f) { f.foe = null; say(f, { t: 'ar', gone: why }); } };

  const on = {
    state(p, d) { if (!d.st) return; p.st = sanitizeState(d.st); if (p.st) all({ t: 'state', id: p.id, st: p.st }, p); },
    ar_q(p, d) {
      unqueue(p); endDuel(p, 1);
      const info = cleanInfo(d.info);
      const j = queue.findIndex((q) => q.p !== p && q.info.camp === info.camp && q.p.link.open() && q.info.pid !== info.pid);
      if (j < 0) { queue.push({ p, info }); return; }
      const o = queue.splice(j, 1)[0], bi = Math.floor(Math.random() * 5);
      p.foe = o.p; o.p.foe = p;
      say(p, { t: 'ar_go', foe: o.info, side: 1, bi }); say(o.p, { t: 'ar_go', foe: info, side: 0, bi });
    },
    ar_x(p) { unqueue(p); endDuel(p, 1); },
    ar(p, d) {
      const f = p.foe; if (!f) return;
      const o = { t: 'ar' };
      if (d.s && typeof d.s === 'object') o.s = { x: Number(d.s.x) || 0, y: Number(d.s.y) || 0, f: d.s.f === -1 ? -1 : 1, a: d.s.a | 0, hp: Math.max(0, Math.min(1, Number(d.s.hp) || 0)) };
      if (typeof d.hit === 'number') o.hit = Math.max(0, Math.min(0.5, d.hit));
      if (d.dead) o.dead = 1;
      say(f, o);
      if (d.dead) { p.foe = null; f.foe = null; }
    },
    ar_win(p, d) {
      const m = d.mode === 'pvp' ? 'pvp' : 'bots', pid = clean(d.pid, 24); if (!pid) return;
      const own = Object.prototype.hasOwnProperty.call(board[m], pid) ? board[m][pid] : { n: '', c: '', best: 0, wins: 0 };
      own.n = clean(d.n, 24) || own.n; own.c = clean(d.c, 16) || own.c; own.wins += 1; own.best = Math.max(own.best, Math.max(1, Math.min(999, d.lvl | 0))); own.at = Date.now();
      board[m][pid] = own; saveBoard?.(board);
    },
    ar_top(p) { say(p, { t: 'ar_top', pvp: topOf('pvp'), bots: topOf('bots') }); },
    chat(p, d) {
      if (!d.m || Date.now() - p.chatAt < 700) return; // не чаще пары сообщений в секунду
      p.chatAt = Date.now();
      all({ t: 'chat', id: p.id, m: { i: d.m.i | 0, x: clean(d.m.x, 160), c: d.m.c === 'l' ? 'l' : 'g', b: d.m.b | 0, n: clean(p.st?.n || d.m.n, 24) } }, p);
    },
  };
  on.hello = on.state;

  return {
    size: () => peers.size,
    join(link) {
      const p = { link, id: Math.random().toString(36).slice(2, 12), st: null, last: Date.now(), chatAt: 0, foe: null };
      peers.add(p);
      say(p, { t: 'snap', peers: [...peers].filter((o) => o !== p && o.st).map((o) => ({ id: o.id, st: o.st })), online: peers.size });
      all({ t: 'join', id: p.id, online: peers.size }, p);
      return p;
    },
    message(p, raw) {
      const s = String(raw); if (s.length > MAX_MSG) return p.link.close();
      let d; try { d = JSON.parse(s); } catch (e) { return; }
      p.last = Date.now();
      if (d && Object.prototype.hasOwnProperty.call(on, d.t)) on[d.t](p, d);
    },
    leave(p) {
      if (!peers.delete(p)) return;
      unqueue(p); endDuel(p, 2);
      all({ t: 'leave', id: p.id, online: peers.size });
    },
    // молчащих больше минуты отключаем
    sweep() { const now = Date.now(); for (const p of [...peers]) if (now - p.last > 60000) { p.link.close(); this.leave(p); } },
  };
}
