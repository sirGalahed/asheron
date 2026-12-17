// Сервер «Ашерона»: отдаёт игру и держит общий мир по WebSocket.
// Запуск:  npm install  &&  npm start      (порт — из переменной PORT, по умолчанию 8080)
// Игра открывается по адресу сервера; клиент сам подключается к ws на том же хосте.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..', 'dist');
const PORT = Number(process.env.PORT) || 8080;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp' };

const server = http.createServer(async (req, res) => {
  try {
    let path = decodeURIComponent((req.url || '/').split('?')[0]);
    if (path === '/' || path === '') path = '/index.html';
    if (path === '/health') { res.writeHead(200); return res.end('ok'); }
    const file = normalize(join(ROOT, path));
    if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
    let body = await readFile(file);
    if (path === '/index.html') {
      // подсказываем клиенту адрес ws-сервера (тот же хост)
      body = Buffer.from(body.toString('utf8').replace('<head>', '<head><script>window.ASH_SERVER=(location.protocol==="https:"?"wss://":"ws://")+location.host+"/ws";</script>'));
    }
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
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
    if (d.t === 'chat' && d.m) {
      if (Date.now() - me.chatAt < 700) return; // не чаще пары сообщений в секунду
      me.chatAt = Date.now();
      const m = { i: d.m.i | 0, x: clean(d.m.x, 160), c: d.m.c === 'l' ? 'l' : 'g', b: d.m.b | 0, n: clean(me.st?.n || d.m.n, 24) };
      broadcast({ t: 'chat', id: me.id, m }, ws);
    }
  });
  ws.on('close', () => { peers.delete(ws); broadcast({ t: 'leave', id: me.id, online: peers.size }); });
});
// молчащих больше минуты отключаем
setInterval(() => { const now = Date.now(); for (const [ws, p] of peers) if (now - p.last > 60000) ws.terminate(); }, 15000);

server.listen(PORT, () => console.log(`Ашерон: http://localhost:${PORT}`));
