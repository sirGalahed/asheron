// Обёртка для Node: отдаёт dist/ и держит общий мир по WebSocket. Работает на Render, в Docker и на своём компьютере.
// Запуск:  npm install  &&  npm start      (порт — из переменной PORT, по умолчанию 8080)
import http from 'node:http';
import { readFile, stat, writeFile } from 'node:fs/promises';
import { gzip } from 'node:zlib';
import { promisify } from 'node:util';
import { createHash } from 'node:crypto';
import { join, extname, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { createWorld } from './world.js';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const ROOT = join(HERE, '..', 'dist');
const PORT = Number(process.env.PORT) || 8080;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.m4a': 'audio/mp4' };

// правила кэша — из dist/_headers, тот же файл читает Cloudflare
const rules = [];
let cur = null;
for (const line of (await readFile(join(ROOT, '_headers'), 'utf8').catch(() => '')).split('\n')) {
  if (/^\//.test(line)) rules.push(cur = { pre: line.trim().replace(/\*$/, ''), cache: '' });
  else if (cur) { const m = /^\s+Cache-Control:\s*(.+)$/i.exec(line); if (m) cur.cache = m[1].trim(); }
}
const cacheOf = (path) => rules.find((r) => path.startsWith(r.pre))?.cache || 'no-cache';

// отпечаток — по содержимому, а не по дате: после новой выкладки неизменные файлы заново не качаются
const gz = promisify(gzip), known = new Map();
async function info(file, text) {
  const st = await stat(file); if (!st.isFile()) throw new Error('не файл');
  const key = `${st.mtimeMs}:${st.size}`, hit = known.get(file);
  if (hit?.key === key) return hit.p;
  const p = (async () => { const raw = await readFile(file), tag = `"${createHash('sha1').update(raw).digest('hex').slice(0, 16)}"`; return text ? { tag, raw, gz: await gz(raw, { level: 6 }) } : { tag }; })();
  known.set(file, { key, p }); p.catch(() => known.delete(file));
  return p;
}

const server = http.createServer(async (req, res) => {
  try {
    let path = decodeURIComponent((req.url || '/').split('?')[0]);
    if (path === '/health') { res.writeHead(200); return res.end('ok'); }
    if (path === '/') path = '/index.html';
    const file = normalize(join(ROOT, path));
    if (!file.startsWith(ROOT + sep) || path === '/_headers') { res.writeHead(404); return res.end('not found'); }
    const type = TYPES[extname(file)] || 'application/octet-stream', text = /^text\/|json/.test(type);
    const f = await info(file, text);
    const h = { 'Content-Type': type, 'Cache-Control': cacheOf(path), ETag: f.tag };
    if (text) h.Vary = 'Accept-Encoding'; else h['Accept-Ranges'] = 'bytes';
    if (String(req.headers['if-none-match'] || '').includes(f.tag.slice(1, -1))) { res.writeHead(304, h); return res.end(); }
    if (text) {
      const zip = /\bgzip\b/.test(req.headers['accept-encoding'] || ''), body = zip ? f.gz : f.raw;
      if (zip) h['Content-Encoding'] = 'gzip';
      h['Content-Length'] = body.length; res.writeHead(200, h); return res.end(body);
    }
    const body = await readFile(file), m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    if (m && (m[1] || m[2])) { // перемотка и повтор музыки
      const a = m[1] ? +m[1] : Math.max(0, body.length - +m[2]), b = m[1] && m[2] ? Math.min(+m[2], body.length - 1) : body.length - 1;
      if (a > b || a >= body.length) { res.writeHead(416, { 'Content-Range': `bytes */${body.length}` }); return res.end(); }
      res.writeHead(206, { ...h, 'Content-Range': `bytes ${a}-${b}/${body.length}`, 'Content-Length': b - a + 1 });
      return res.end(body.subarray(a, b + 1));
    }
    h['Content-Length'] = body.length; res.writeHead(200, h); res.end(body);
  } catch (e) { res.writeHead(404); res.end('not found'); }
});

// таблица лидеров — в файле рядом
const BOARD = join(HERE, 'arena-board.json');
let board = null, timer = null;
try { board = JSON.parse(await readFile(BOARD, 'utf8')); } catch (e) { /* пусто */ }
const world = createWorld({ board, saveBoard: (b) => { timer ||= setTimeout(() => { timer = null; writeFile(BOARD, JSON.stringify(b)).catch(() => {}); }, 2000); } });

new WebSocketServer({ server, path: '/ws', maxPayload: 8 * 1024 }).on('connection', (ws) => {
  const p = world.join({ send: (s) => ws.send(s), close: () => ws.terminate(), open: () => ws.readyState === 1 });
  ws.on('message', (raw) => world.message(p, raw));
  ws.on('close', () => world.leave(p)); ws.on('error', () => {});
});
setInterval(() => world.sweep(), 15000);
server.listen(PORT, () => console.log(`Ашерон: http://localhost:${PORT}`));
