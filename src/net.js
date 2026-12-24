// Мультиплеер: все на одном сервере, видны герои рядом, общий чат и чат земли.
// Два транспорта:
//  1) WebSocket-сервер (server/server.js), если страница открыта с ?ws=wss://адрес
//     или открыта по http(s): тогда сервер — на том же хосте, путь /ws (Render, Cloudflare, свой компьютер);
//  2) канал room артефакта Claude — когда игра открыта как артефакт и людям дан доступ.
// Сессия игрока (id и имя) хранится в localStorage.
import { bus } from './state.js';

const PKEY = 'asheron-player';
const rid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
function loadPlayer() {
  let p = null;
  try { p = JSON.parse(localStorage.getItem(PKEY) || 'null'); } catch (e) { p = null; }
  if (!p?.id) p = { id: rid(), name: '' };
  return p;
}
export const player = loadPlayer();
export function savePlayer(patch) {
  Object.assign(player, patch);
  try { localStorage.setItem(PKEY, JSON.stringify(player)); } catch (e) { /* хранилище недоступно */ }
}

// peers: id -> { st, at }   st — состояние героя (см. game.netState)
export const NET = { mode: 'off', online: 1, peers: new Map(), log: [] };
let send = { state() {}, chat() {} };
let chatSeq = 0, myChat = [];
const seen = new Map(); // id отправителя -> последний показанный номер сообщения

function pushChat(m) {
  NET.log.push(m);
  if (NET.log.length > 80) NET.log.shift();
  bus.emit('chat', m);
}
const clean = (t, n = 160) => String(t ?? '').replace(/[\u0000-\u001f]/g, ' ').slice(0, n);
function takeChat(fromId, list, st) {
  if (!Array.isArray(list)) return;
  const last = seen.get(fromId) || 0;
  let top = last;
  for (const m of list) {
    if (!m || typeof m.i !== 'number' || m.i <= last) continue;
    top = Math.max(top, m.i);
    pushChat({ name: clean(st?.n || m.n || 'Странник', 24), text: clean(m.x), ch: m.c === 'l' ? 'l' : 'g', land: m.b | 0, mine: false });
  }
  seen.set(fromId, top);
}

export function sendChat(text, ch, land, name) {
  text = clean(text).trim();
  if (!text) return;
  const m = { i: ++chatSeq, x: text, c: ch, b: land, n: name };
  myChat = [...myChat, m].slice(-4);
  pushChat({ name, text, ch, land, mine: true });
  send.chat(m, myChat);
}
export function sendState(st) { send.state(st); }
// арена: служебные сообщения на сервер (только через WebSocket)
export function arenaSend(o) { return NET.mode === 'ws' && !!send.raw?.(o); }

// ---------- WebSocket ----------
function viaWs(url) {
  let ws = null, retry = 1000, lastState = null;
  const open = () => {
    try { ws = new WebSocket(url); } catch (e) { NET.mode = 'off'; return; }
    ws.onopen = () => { NET.mode = 'ws'; retry = 1000; ws.send(JSON.stringify({ t: 'hello', id: player.id, st: lastState })); bus.emit('net'); };
    ws.onmessage = (ev) => {
      let d; try { d = JSON.parse(ev.data); } catch (e) { return; }
      if (d.t === 'snap') { NET.peers.clear(); (d.peers || []).forEach((p) => p.id !== player.id && NET.peers.set(p.id, { st: p.st, at: Date.now() })); }
      if (d.t === 'state' && d.id !== player.id) NET.peers.set(d.id, { st: d.st, at: Date.now() });
      if (d.t === 'leave') NET.peers.delete(d.id);
      if (d.t === 'ar_go' || d.t === 'ar' || d.t === 'ar_top') { bus.emit(d.t, d); return; }
      if (d.t === 'chat' && d.id !== player.id) takeChat(d.id, [d.m], NET.peers.get(d.id)?.st);
      if (typeof d.online === 'number') NET.online = d.online;
      bus.emit('net');
    };
    ws.onclose = () => { NET.mode = 'off'; NET.peers.clear(); bus.emit('net'); setTimeout(open, retry); retry = Math.min(15000, retry * 2); };
  };
  send = {
    raw(o) { if (ws?.readyState === 1) { ws.send(JSON.stringify(o)); return true; } return false; },
    state(st) { lastState = st; if (ws?.readyState === 1) ws.send(JSON.stringify({ t: 'state', st })); },
    chat(m) { if (ws?.readyState === 1) ws.send(JSON.stringify({ t: 'chat', m })); },
  };
  open();
}

// ---------- room артефакта ----------
async function viaRoom() {
  const room = await window.claude?.use?.('room');
  if (!room) return false;
  NET.mode = 'room';
  let pending = null, timer = 0;
  const flush = () => { timer = 0; if (pending) { room.presence(pending).catch(() => {}); pending = null; } };
  const patch = (p) => { pending = { ...(pending || {}), ...p }; if (!timer) timer = setTimeout(flush, 180); };
  send = { state(st) { patch({ st, pid: player.id }); }, chat(m, ring) { patch({ ch: ring }); } };
  room.onPeers((c) => {
    const now = Date.now();
    NET.peers.clear();
    let n = 0;
    for (const p of c.peers) {
      if (p.kind !== 'viewer') continue;
      n++;
      if (p.isMe) continue;
      const st = p.presence?.st;
      if (st && typeof st === 'object') NET.peers.set(p.peer, { st, at: now });
      takeChat(p.peer, p.presence?.ch, st);
    }
    NET.online = Math.max(1, n);
    bus.emit('net');
  }, () => { NET.mode = 'off'; bus.emit('net'); });
  return true;
}

let started = false;
export async function netStart() {
  if (started) return; started = true;
  const q = new URLSearchParams(location.search).get('ws');
  const own = !window.claude && /^http/.test(location.protocol) ? `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws` : '';
  if (q || own) return viaWs(q || own);
  try { await viaRoom(); } catch (e) { NET.mode = 'off'; }
}
