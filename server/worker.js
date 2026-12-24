// Обёртка для Cloudflare: файлы из dist/ отдаёт сам Cloudflare, сюда приходят только /ws и /health.
// Общий мир живёт в одном Durable Object; таблица лидеров — в его хранилище.
import { createWorld } from './world.js';

export class World {
  constructor(ctx) {
    this.ctx = ctx;
    ctx.blockConcurrencyWhile(async () => {
      this.world = createWorld({ board: await ctx.storage.get('board'), saveBoard: (b) => ctx.storage.put('board', b) });
    });
  }
  fetch() {
    const [client, ws] = Object.values(new WebSocketPair());
    ws.accept();
    const p = this.world.join({ send: (s) => ws.send(s), close: () => { try { ws.close(); } catch (e) { /* уже закрыт */ } }, open: () => ws.readyState === 1 });
    const bye = () => { this.world.leave(p); if (!this.world.size()) { clearInterval(this.timer); this.timer = null; } };
    ws.addEventListener('message', (e) => this.world.message(p, e.data));
    ws.addEventListener('close', () => { try { ws.close(); } catch (e) { /* уже закрыт */ } bye(); });
    ws.addEventListener('error', bye);
    this.timer ||= setInterval(() => this.world.sweep(), 15000); // пока никого нет — объект спит и не тратит лимит
    return new Response(null, { status: 101, webSocket: client });
  }
}

export default {
  async fetch(req, env) {
    const { pathname } = new URL(req.url);
    if (pathname === '/health') return new Response('ok');
    if (pathname === '/ws') {
      if (req.headers.get('Upgrade') !== 'websocket') return new Response('нужен WebSocket', { status: 426 });
      return env.WORLD.get(env.WORLD.idFromName('main')).fetch(req);
    }
    return env.ASSETS.fetch(req);
  },
};
