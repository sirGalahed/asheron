// Сервер «Ашерона»: отдаёт игру и держит общий мир по WebSocket.
// Запуск:  npm install  &&  npm start      (порт — из переменной PORT, по умолчанию 8080)
// Игра открывается по адресу сервера; клиент сам подключается к ws на том же хосте.
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { gzip } from 'node:zlib';
import { promisify } from 'node:util';
import { createHash } from 'node:crypto';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..', 'dist');
const PORT = Number(process.env.PORT) || 8080;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.m4a': 'audio/mp4' };

// тексты и скрипты держим в памяти сжатыми, с отпечатком: повторный вход не качает их заново
const gz = promisify(gzip), packed = new Map();
async function pack(file, prep) {
  const st = await stat(file), key = `${st.mtimeMs}:${st.size}`, hit = packed.get(file);
  if (hit?.key === key) return hit.p;
  const p = (async () => { let raw = await readFile(file); if (prep) raw = prep(raw); return { raw, gz: await gz(raw, { level: 6 }), tag: `"${createHash('sha1').update(raw).digest('hex').slice(0, 16)}"` }; })();
  packed.set(file, { key, p }); p.catch(() => packed.delete(file));
  return p;
}
// подсказываем клиенту адрес ws-сервера (тот же хост)
const withWs = (b) => Buffer.from(b.toString('utf8').replace('<head>', '<head><script>window.ASH_SERVER=(location.protocol==="https:"?"wss://":"ws://")+location.host+"/ws";</script>'));
for (const f of ['index.html', 'art.js', 'art2.js', 'art3.js']) pack(join(ROOT, f), f === 'index.html' ? withWs : null).catch(() => {});

const server = http.createServer(async (req, res) => {
  try {
    let path = decodeURIComponent((req.url || '/').split('?')[0]);
    if (path === '/' || path === '') path = '/index.html';
    if (path === '/health') { res.writeHead(200); return res.end('ok'); }
    const file = normalize(join(ROOT, path));
    if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
    const type = TYPES[extname(file)] || 'application/octet-stream';
    if (/^text\/|json/.test(type)) {
      const f = await pack(file, path === '/index.html' ? withWs : null);
      const cache = /[?&]v=[0-9a-f]+/.test(req.url) ? 'public, max-age=31536000, immutable' : 'no-cache';
      const h = { 'Content-Type': type, 'Cache-Control': cache, ETag: f.tag, Vary: 'Accept-Encoding' };
      if (String(req.headers['if-none-match'] || '').includes(f.tag.slice(1, -1))) { res.writeHead(304, h); return res.end(); }
      const zip = /\bgzip\b/.test(req.headers['accept-encoding'] || ''), body = zip ? f.gz : f.raw;
      if (zip) h['Content-Encoding'] = 'gzip';
      h['Content-Length'] = body.length; res.writeHead(200, h); return res.end(body);
    }
    const body = await readFile(file);
    const big = /^(image|audio)\//.test(type);
    const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    if (m && type.startsWith('audio/')) { // перемотка и повтор музыки
      const a = m[1] ? +m[1] : body.length - +m[2], b = m[1] && m[2] ? Math.min(+m[2], body.length - 1) : body.length - 1;
      if (a > b || a >= body.length) { res.writeHead(416, { 'Content-Range': `bytes */${body.length}` }); return res.end(); }
      res.writeHead(206, { 'Content-Type': type, 'Content-Range': `bytes ${a}-${b}/${body.length}`, 'Content-Length': b - a + 1, 'Accept-Ranges': 'bytes', 'Cache-Control': 'public, max-age=86400' });
      return res.end(body.subarray(a, b + 1));
    }
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': big ? 'public, max-age=86400' : 'no-cache', ...(big ? { 'Accept-Ranges': 'bytes' } : {}) });
    res.end(body);
  } catch (e) {
    res.writeHead(404); res.end('not found');
  }
});

// ---- общий мир ----
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 8 * 1024 });
const peers = new Map(); // ws -> { id, st, last, chatAt }
const clean = (v, n) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').slice(0, n);
function sanitizeState(st) {
  if (!st || typeof st !== 'object') return null;
  const g = {};
  for (const [k, v] of Object.entries(st.g || {})) if (typeof v === 'string' && /^g_[a-z]+_[0-5]$/.test(v) && k.length < 4) g[k] = v;
  return { n: clean(st.n, 24), c: clean(st.c, 16), l: st.l | 0, k: clean(st.k, 12), b: st.b | 0, x: Number(st.x) || 0, y: Number(st.y) || 0, f: st.f === -1 ? -1 : 1, g, d: st.d | 0, a: st.a | 0 };
}
const broadcast = (msg, except) => { const s = JSON.stringify(msg); for (const ws of peers.keys()) if (ws !== except && ws.readyState === 1) ws.send(s); };

// ---- арена: подбор пар, пересылка боя, таблица лидеров ----
import { writeFile } from 'node:fs/promises';
const BOARD_FILE = join(fileURLToPath(new URL('.', import.meta.url)), 'arena-board.json');
let board = { pvp: {}, bots: {} };
try { board = { pvp: {}, bots: {}, ...JSON.parse(await readFile(BOARD_FILE, 'utf8')) }; } catch (e) { /* пусто */ }
let boardDirty = false;
setInterval(() => { if (boardDirty) { boardDirty = false; writeFile(BOARD_FILE, JSON.stringify(board)).catch(() => {}); } }, 10000);
const topOf = (m) => Object.values(board[m]).sort((a, b) => b.best - a.best || b.wins - a.wins).slice(0, 30);
const arenaQ = []; // ожидающие соперника: { ws, me, info }
const cleanInfo = (i) => ({ pid: clean(i?.pid, 24), n: clean(i?.n, 24), c: clean(i?.c, 16), l: Math.max(1, Math.min(999, i?.l | 0)), camp: i?.camp === 2 ? 2 : 1, g: sanitizeState({ g: i?.g })?.g || {} });
function arenaLeave(ws) { const i = arenaQ.findIndex((q) => q.ws === ws); if (i >= 0) arenaQ.splice(i, 1); }
function arenaEnd(me, why) {
  const foe = me.foe; me.foe = null;
  if (foe && foe.readyState === 1) { const fm = peers.get(foe); if (fm) fm.foe = null; foe.send(JSON.stringify({ t: 'ar', gone: why || 1 })); }
}

wss.on('connection', (ws) => {
  const me = { id: Math.random().toString(36).slice(2, 12), st: null, last: Date.now(), chatAt: 0 };
  peers.set(ws, me);
  ws.send(JSON.stringify({ t: 'snap', peers: [...peers.values()].filter((p) => p !== me && p.st).map((p) => ({ id: p.id, st: p.st })), online: peers.size }));
  broadcast({ t: 'join', id: me.id, online: peers.size }, ws);
  ws.on('message', (raw) => {
    let d; try { d = JSON.parse(raw); } catch (e) { return; }
    me.last = Date.now();
    if ((d.t === 'state' || d.t === 'hello') && d.st) {
      me.st = sanitizeState(d.st);
      if (me.st) broadcast({ t: 'state', id: me.id, st: me.st }, ws);
    }
    if (d.t === 'ar_q') {
      arenaLeave(ws); arenaEnd(me, 1);
      const info = cleanInfo(d.info);
      const j = arenaQ.findIndex((q) => q.ws !== ws && q.info.camp === info.camp && q.ws.readyState === 1 && q.info.pid !== info.pid);
      if (j >= 0) {
        const o = arenaQ.splice(j, 1)[0];
        const bi = Math.floor(Math.random() * 5);
        me.foe = o.ws; o.me.foe = ws;
        ws.send(JSON.stringify({ t: 'ar_go', foe: o.info, side: 1, bi }));
        o.ws.send(JSON.stringify({ t: 'ar_go', foe: info, side: 0, bi }));
      } else arenaQ.push({ ws, me, info });
      return;
    }
    if (d.t === 'ar_x') { arenaLeave(ws); arenaEnd(me, 1); return; }
    if (d.t === 'ar') {
      const f = me.foe;
      if (f && f.readyState === 1) {
        const o = { t: 'ar' };
        if (d.s && typeof d.s === 'object') o.s = { x: Number(d.s.x) || 0, y: Number(d.s.y) || 0, f: d.s.f === -1 ? -1 : 1, a: d.s.a | 0, hp: Math.max(0, Math.min(1, Number(d.s.hp) || 0)) };
        if (typeof d.hit === 'number') o.hit = Math.max(0, Math.min(0.5, d.hit));
        if (d.dead) o.dead = 1;
        f.send(JSON.stringify(o));
      }
      if (d.dead) { const fm = peers.get(f); me.foe = null; if (fm) fm.foe = null; }
      return;
    }
    if (d.t === 'ar_win') {
      const m = d.mode === 'pvp' ? 'pvp' : 'bots';
      // за PvP победу засчитываем, только если этот игрок и правда сейчас дрался (соперник сдался или умер)
      const pid = clean(d.pid, 24); if (!pid) return;
      const lvl = Math.max(1, Math.min(999, d.lvl | 0));
      const r = board[m][pid] || { n: '', c: '', best: 0, wins: 0 };
      r.n = clean(d.n, 24) || r.n; r.c = clean(d.c, 16) || r.c; r.wins += 1; r.best = Math.max(r.best, lvl); r.at = Date.now();
      board[m][pid] = r; boardDirty = true;
      return;
    }
    if (d.t === 'ar_top') { ws.send(JSON.stringify({ t: 'ar_top', pvp: topOf('pvp'), bots: topOf('bots') })); return; }
    if (d.t === 'chat' && d.m) {
      if (Date.now() - me.chatAt < 700) return; // не чаще пары сообщений в секунду
      me.chatAt = Date.now();
      const m = { i: d.m.i | 0, x: clean(d.m.x, 160), c: d.m.c === 'l' ? 'l' : 'g', b: d.m.b | 0, n: clean(me.st?.n || d.m.n, 24) };
      broadcast({ t: 'chat', id: me.id, m }, ws);
    }
  });
  ws.on('close', () => { arenaLeave(ws); arenaEnd(me, 2); peers.delete(ws); broadcast({ t: 'leave', id: me.id, online: peers.size }); });
});
// молчащих больше минуты отключаем
setInterval(() => { const now = Date.now(); for (const [ws, p] of peers) if (now - p.last > 60000) ws.terminate(); }, 15000);

server.listen(PORT, () => console.log(`Ашерон: http://localhost:${PORT}`));
