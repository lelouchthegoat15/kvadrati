// KVADRATI server: the built client and the game rooms (WebSocket on /ws) on one port.
import { createHash, randomInt } from 'node:crypto';
import { createServer, type IncomingMessage } from 'node:http';
import type { AddressInfo } from 'node:net';
import { networkInterfaces } from 'node:os';
import { WebSocketServer } from 'ws';
import { MAPS } from '../shared/content/maps.ts';
import type { ClientMsg, ErrorCode, ServerMsg } from '../shared/protocol.ts';
import { DEFAULT_SETTINGS } from '../shared/types.ts';
import { cleanRecipe } from '../shared/validate.ts';
import { parseMessage } from './messages.ts';
import { Room, send, type Conn } from './room.ts';
import { serveStatic } from './static.ts';

const rooms = new Map<string, Room>();
const conns = new Set<Conn>();
const MAX_ROOMS = 2000;

// ---------------------------------------------------------------- limits

/** Notes one more hit; false when there were already `max` within `ms`. */
function allow(hits: number[], max: number, ms: number) {
  const now = Date.now();
  while (hits.length && hits[0] < now - ms) hits.shift();
  if (hits.length >= max) return false;
  hits.push(now);
  return true;
}

const perIp = new Map<string, number[]>();
/** Creating rooms and guessing codes: 30 a minute from one address. */
function allowIp(kind: 'create' | 'guess', ip: string) {
  const key = `${kind} ${ip}`;
  const hits = perIp.get(key) ?? [];
  perIp.set(key, hits);
  return allow(hits, 30, 60_000);
}

/** This machine or a private network: where the proxy of a hosting service or a local tunnel sits. */
const PRIVATE = /^(::1$|f[cd]|(::ffff:)?(127|10|192\.168|172\.(1[6-9]|2\d|3[01])|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7]))\.)/i;
/** Behind such a proxy, the last forwarded address is the one the proxy saw. */
function ipOf(req: IncomingMessage) {
  // Render has several proxies in a row, and only the first of them (Cloudflare) sees the player.
  const seen = process.env.RENDER && req.headers['cf-connecting-ip'];
  if (seen) return String(seen);
  const direct = req.socket.remoteAddress ?? '';
  const forwarded = String(req.headers['x-forwarded-for'] ?? '').split(',').at(-1)!.trim();
  return PRIVATE.test(direct) && forwarded ? forwarded : direct;
}

// ---------------------------------------------------------------- public list

const publicRooms = (): ServerMsg => ({
  t: 'rooms', rooms: [...rooms.values()].filter((r) => r.isListed()).slice(-100).reverse().map((r) => r.summary()),
});

let listTimer: NodeJS.Timeout | null = null;
function listChanged() {
  listTimer ??= setTimeout(() => {
    listTimer = null;
    const list = publicRooms();
    for (const conn of conns) if (conn.browsing) send(conn, list);
  }, 1000);
}

// ---------------------------------------------------------------- messages

function newCode() {
  let code: string;
  do code = String(randomInt(10_000, 100_000)); while (rooms.has(code));
  return code;
}

function enter(conn: Conn, room: Room) {
  if (conn.room !== room) conn.room?.drop(conn);
  conn.browsing = false;
  room.enter(conn);
}

function handle(conn: Conn, msg: ClientMsg): ErrorCode | null {
  if (msg.t === 'hello') {
    if (!conn.id) conn.id = createHash('sha256').update(msg.secret).digest('hex').slice(0, 12);
    send(conn, { t: 'hello', you: conn.id, now: Date.now() });
    return null;
  }
  const { id, room } = conn;
  if (!id) return 'illegal';
  switch (msg.t) {
    case 'rooms':
      conn.browsing = true;
      send(conn, publicRooms());
      return null;
    case 'create': {
      const recipe = msg.recipe ? cleanRecipe(msg.recipe) : MAPS[0];
      if (!recipe) return 'badRecipe';
      if (rooms.size >= MAX_ROOMS || !allowIp('create', conn.ip)) return 'tooFast';
      const code = newCode();
      const made = new Room({
        code, creator: id, recipe, settings: { ...DEFAULT_SETTINGS, ...msg.settings },
        onChange: listChanged,
        onEmpty: () => { rooms.delete(code); listChanged(); },
      });
      rooms.set(code, made);
      enter(conn, made);
      return null;
    }
    case 'join': {
      const target = rooms.get(msg.code);
      if (target) {
        enter(conn, target);
        return null;
      }
      return allowIp('guess', conn.ip) ? 'noRoom' : 'tooFast';
    }
    case 'leave':
      room?.leave(id, 'left');
      return null;
    default:
  }
  if (!room) return 'noRoom';
  switch (msg.t) {
    case 'sit': return room.sit(id, msg.name, msg.token, msg.color);
    case 'settings': return room.setSettings(id, msg.patch);
    case 'recipe': return room.setRecipe(id, msg.recipe);
    case 'addBot': return room.addBot(id);
    case 'kick': return room.kick(id, msg.player);
    case 'start': return room.start(id);
    case 'again': return room.again(id);
    case 'act': return room.act(id, msg.action);
    case 'back': room.wake(id); return null;
    case 'chat': case 'quick':
      if (!allow(conn.chats, 6, 8000)) return 'tooFast';
      return room.say(id, msg.t === 'chat' ? { text: msg.text } : { quick: msg.id });
  }
}

// ---------------------------------------------------------------- sockets

const http = createServer((req, res) => {
  serveStatic(req, res).catch((error) => {
    console.error(error);
    res.destroy();
  });
});
const wss = new WebSocketServer({ server: http, path: '/ws', maxPayload: 3 * 1024 * 1024 });

wss.on('connection', (ws, req) => {
  const conn: Conn = { ws, ip: ipOf(req), id: '', room: null, browsing: false, alive: true, hits: [], chats: [] };
  conns.add(conn);
  ws.on('pong', () => { conn.alive = true; });
  ws.on('error', () => ws.terminate());
  ws.on('close', () => {
    conns.delete(conn);
    conn.room?.drop(conn);
  });
  ws.on('message', (data) => {
    let error: ErrorCode | null;
    try {
      if (!allow(conn.hits, 25, 5000)) error = 'tooFast';
      else {
        const msg = parseMessage(String(data));
        error = msg ? handle(conn, msg) : 'illegal';
      }
    } catch (e) {
      console.error('message', e);
      error = 'illegal';
    }
    if (error) send(conn, { t: 'error', code: error });
  });
});

const heartbeat = setInterval(() => {
  for (const conn of conns) {
    // No answer to the last ping, or too slow to take what we send.
    if (!conn.alive || conn.ws.bufferedAmount > 16 * 1024 * 1024) conn.ws.terminate();
    conn.alive = false;
    conn.ws.ping();
  }
  for (const [key, hits] of perIp) if (hits.at(-1)! < Date.now() - 60_000) perIp.delete(key);
}, 25_000);

// ---------------------------------------------------------------- start and stop

http.listen(Number(process.env.PORT ?? 8787), () => {
  const { port } = http.address() as AddressInfo;
  console.log(`KVADRATI\n  http://localhost:${port}`);
  for (const net of Object.values(networkInterfaces()).flat()) {
    if (net?.family === 'IPv4' && !net.internal) console.log(`  http://${net.address}:${port}`);
  }
});
wss.on('error', (error) => { // ws passes on errors of the http server, such as a port in use
  console.error(error.message);
  process.exit(1);
});

function stop() {
  clearInterval(heartbeat);
  for (const conn of conns) conn.ws.terminate();
  http.close();
  process.exit(0);
}
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
