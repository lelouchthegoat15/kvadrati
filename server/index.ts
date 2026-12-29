// KVADRATI server: the built client and the game rooms (WebSocket on /ws) on one port.
import { createHash, randomInt } from 'node:crypto';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { networkInterfaces } from 'node:os';
import { WebSocketServer } from 'ws';
import type { Build } from '../shared/builds.ts';
import { MAPS } from '../shared/content/maps.ts';
import type { ClientMsg, ErrorCode, ServerMsg } from '../shared/protocol.ts';
import { DEFAULT_SETTINGS, MAX_PLAYERS } from '../shared/types.ts';
import { cleanRecipe } from '../shared/validate.ts';
import { serveAdmin, serveMedia } from './admin.ts';
import { Builds } from './builds.ts';
import { parseMessage } from './messages.ts';
import { Room, send, type Conn } from './room.ts';
import { serveStatic } from './static.ts';

const rooms = new Map<string, Room>();
const conns = new Set<Conn>();
const builds = new Builds();
const MAX_ROOMS = 2000;
/** Uploaded pictures make a board large. All of those together have to fit into the memory; there is always room for the others. */
function fits(recipe: unknown) {
  const size = (JSON.stringify(recipe) ?? '').length;
  return size < 50_000 || [...rooms.values()].reduce((sum, room) => sum + room.weight, size) < 80_000_000;
}

// ---------------------------------------------------------------- limits

/** Notes one more hit; false when there were already `max` within `ms`. */
function allow(hits: number[], max: number, ms: number) {
  const now = Date.now();
  while (hits.length && hits[0] < now - ms) hits.shift();
  if (hits.length >= max) return false;
  hits.push(now);
  return true;
}

const HOUR = 3_600_000;
const perIp = new Map<string, number[]>();
/** Creating rooms and guessing codes: 30 a minute from one address. */
function allowIp(kind: string, ip: string, max = 30, ms = 60_000) {
  const key = `${kind} ${ip}`;
  const hits = perIp.get(key) ?? [];
  perIp.set(key, hits);
  return allow(hits, max, ms);
}

/** This machine or a private network: where the proxy of a hosting service or a local tunnel sits. */
const PRIVATE = /^(::1$|f[cd]|(::ffff:)?(127|10|192\.168|172\.(1[6-9]|2\d|3[01])|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7]))\.)/i;
/** Behind such a proxy, the last forwarded address is the one the proxy saw. */
function ipOf(req: IncomingMessage) {
  // Render has several proxies in a row, and only the first of them (Cloudflare) sees the player.
  const seen = process.env.RENDER && req.headers['cf-connecting-ip'];
  const direct = req.socket.remoteAddress ?? '';
  const forwarded = String(req.headers['x-forwarded-for'] ?? '').split(',').at(-1)!.trim();
  const ip = seen ? String(seen) : PRIVATE.test(direct) && forwarded ? forwarded : direct;
  // With IPv6 every home has a whole block of addresses: the first half is the home.
  return ip.includes('.') ? ip : [...ip.split('::')[0].split(':'), 0, 0, 0, 0].slice(0, 4).join(':');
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

function createRoom(conn: Conn, { recipe, settings }: Build, build: Room['build'] = null): ErrorCode | null {
  if (!fits(recipe)) return 'tooBig';
  if (rooms.size >= MAX_ROOMS || !allowIp('create', conn.ip)) return 'tooFast';
  const code = newCode();
  const made = new Room({
    code, creator: conn.id, recipe, settings, build,
    onChange: listChanged,
    onEmpty: () => { rooms.delete(code); listChanged(); },
    onPlayed: (id) => builds.played(id),
  });
  rooms.set(code, made);
  enter(conn, made);
  return null;
}

/** Published builds. Their boards come from a disk or a database, so the answer takes a moment. */
async function handleBuilds(conn: Conn, msg: ClientMsg): Promise<ErrorCode | null> {
  const { id } = conn;
  if (msg.t === 'build' && conn.ws.bufferedAmount > MAX_MESSAGE) return 'tooFast'; // still busy with the boards before this one
  // A link to a build often wakes up the server and its database: that one may take longer. Everything else this player asks for waits behind it.
  await Promise.race([builds.ready, new Promise((done) => setTimeout(done, msg.t === 'builds' ? 2000 : 8000))]);
  // As long as the list cannot be read there are only the builds of the house, to look at and to play.
  if (!builds.isOpen && (msg.t === 'builds' ? msg.sort === 'mine' : !['build', 'load', 'create'].includes(msg.t))) return 'noShelf';
  switch (msg.t) {
    case 'builds':
      send(conn, { t: 'builds', sort: msg.sort, find: msg.find, from: msg.from, ...builds.list(id, msg.sort, msg.find, msg.from) });
      return null;
    case 'build': case 'load': case 'create': {
      const wanted = msg.t === 'create' ? msg.build! : msg.id;
      const build = await builds.read(wanted);
      const info = builds.info(wanted, id);
      if (!build || !info) return builds.isOpen ? 'noBuild' : 'noShelf';
      if (msg.t === 'build') {
        send(conn, { t: 'build', info, build });
        return null;
      }
      if (!conns.has(conn)) return null; // gone in the meantime
      const onTable = { id: wanted, name: info.name, by: info.by, at: info.at };
      if (msg.t === 'create') return createRoom(conn, { recipe: build.recipe, settings: { ...build.settings, ...msg.settings } }, onTable);
      if (!fits(build.recipe)) return 'tooBig';
      return conn.room ? conn.room.load(id, build, onTable) : 'noRoom';
    }
    case 'publish': {
      if (!allowIp('publish', conn.ip, 20, HOUR)) return 'tooFast';
      const done = await builds.publish(id, msg);
      if (typeof done === 'string') {
        perIp.get(`publish ${conn.ip}`)?.pop(); // it does not count
        return done;
      }
      send(conn, { t: 'published', info: done });
      return null;
    }
    case 'unpublish': {
      const error = await builds.remove(id, msg.id);
      if (!error) send(conn, { t: 'unpublished', id: msg.id });
      return error;
    }
    case 'like': {
      if (!builds.info(msg.id, id)) return 'noBuild';
      if (!allowIp('vote', conn.ip) || (msg.on && !allowIp(`like ${msg.id}`, conn.ip, MAX_PLAYERS, HOUR))) return 'tooFast';
      builds.like(msg.id, id, msg.on);
      send(conn, { t: 'info', info: builds.info(msg.id, id)! });
      return null;
    }
    case 'report': // one from each place, or somebody alone could take down what they like
      if (allowIp('vote', conn.ip)) builds.report(msg.id, createHash('sha256').update(`${msg.id} ${conn.ip}`).digest('hex').slice(0, 12));
      return null;
    default:
      return 'illegal';
  }
}

function handle(conn: Conn, msg: ClientMsg): ErrorCode | null | Promise<ErrorCode | null> {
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
      if (msg.build) return handleBuilds(conn, msg);
      const recipe = msg.recipe ? cleanRecipe(msg.recipe) : MAPS[0];
      return recipe ? createRoom(conn, { recipe, settings: { ...DEFAULT_SETTINGS, ...msg.settings } }) : 'badRecipe';
    }
    case 'builds': case 'build': case 'load': case 'publish': case 'unpublish': case 'like': case 'report':
      return handleBuilds(conn, msg);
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
    case 'recipe': return fits(msg.recipe) ? room.setRecipe(id, msg.recipe) : 'tooBig';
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

/** The uploaded picture of a published build. Its address changes with every version. */
async function serveCover(id: string, res: ServerResponse) {
  const picture = await builds.cover(id);
  if (!picture) return void res.writeHead(404, { 'Cache-Control': 'no-cache' }).end();
  const type = picture[0] === 0x89 ? 'png' : picture[0] === 0xff ? 'jpeg' : 'webp';
  res.writeHead(200, { 'Content-Type': `image/${type}`, 'Content-Length': picture.length, 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' }).end(picture);
}

async function serve(req: IncomingMessage, res: ServerResponse) {
  const path = req.url ?? '';
  const cover = /^\/cover\/([a-z0-9-]+)(\?|$)/.exec(path);
  if (cover) return serveCover(cover[1], res);
  if (path.startsWith('/media/')) return serveMedia(req, res);
  if (path.startsWith('/api/admin/')) { // ten wrong keys an hour from one address
    const ip = ipOf(req);
    return serveAdmin(req, res, rooms, () => allowIp('admin', ip, 10, HOUR), () => perIp.get(`admin ${ip}`)?.pop());
  }
  return serveStatic(req, res);
}

const http = createServer((req, res) => {
  serve(req, res).catch((error) => {
    console.error(error);
    res.destroy();
  });
});
const MAX_MESSAGE = 3 * 1024 * 1024;
const wss = new WebSocketServer({ server: http, path: '/ws', maxPayload: MAX_MESSAGE });

wss.on('connection', (ws, req) => {
  const conn: Conn = { ws, ip: ipOf(req), id: '', room: null, browsing: false, alive: true, busyUntil: 0, turn: Promise.resolve(), waiting: 0, hits: [], chats: [] };
  conns.add(conn);
  ws.on('pong', () => { conn.alive = true; });
  ws.on('error', () => ws.terminate());
  ws.on('close', () => {
    conns.delete(conn);
    conn.room?.drop(conn);
  });
  // One after the other: the last click counts, also when a board has to be fetched for the one before it.
  ws.on('message', (data: Buffer) => {
    if (conn.waiting > MAX_MESSAGE || !allow(conn.hits, 25, 5000)) return send(conn, { t: 'error', code: 'tooFast' });
    conn.waiting += data.length;
    conn.turn = conn.turn.then(() => take(conn, data)).then(() => { conn.waiting -= data.length; });
  });
});

async function take(conn: Conn, data: Buffer) {
  if (!conns.has(conn)) return; // gone in the meantime
  let error: ErrorCode | null;
  try {
    const msg = parseMessage(String(data));
    const answer = msg ? handle(conn, msg) : 'illegal';
    error = answer instanceof Promise ? await answer.catch((e) => { console.error('builds', e); return 'noShelf' as const; }) : answer;
  } catch (e) {
    console.error('message', e);
    error = 'illegal';
  }
  if (error) send(conn, { t: 'error', code: error });
}

const heartbeat = setInterval(() => {
  for (const conn of conns) {
    if (!conn.alive && Date.now() > conn.busyUntil) conn.ws.terminate(); // no answer to the last ping
    conn.alive = false;
    conn.ws.ping();
  }
  for (const [key, hits] of perIp) if (!(hits.at(-1)! > Date.now() - HOUR)) perIp.delete(key);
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

async function stop() {
  clearInterval(heartbeat);
  for (const conn of conns) conn.ws.terminate();
  http.close();
  await Promise.race([builds.close(), new Promise((done) => setTimeout(done, 5000))]);
  process.exit(0);
}
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
