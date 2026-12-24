import { spawn, type ChildProcess } from 'node:child_process';
import { afterAll, beforeAll, expect, test } from 'vitest';
import WebSocket from 'ws';
import { autoRents, buildBoard } from '../shared/board.ts';
import { MAPS } from '../shared/content/maps.ts';
import { faceSlot } from '../shared/faces.ts';
import type { ClientMsg, RoomSnapshot, ServerMsg } from '../shared/protocol.ts';
import type { GameSettings } from '../shared/types.ts';
import { cleanRecipe, cleanSettings } from '../shared/validate.ts';

let server: ChildProcess;
let url = '';

beforeAll(async () => {
  server = spawn(process.execPath, ['server/index.ts'], { env: { ...process.env, PORT: '0', KV_FAST: '1', RENDER: 'true' }, stdio: ['ignore', 'pipe', 'inherit'] });
  url = await new Promise<string>((done, fail) => {
    server.on('exit', () => fail(new Error('server stopped')));
    server.stdout!.on('data', (data) => {
      const found = /localhost:\d+/.exec(String(data));
      if (found) done(found[0]);
    });
  });
}, 20_000);
afterAll(() => { server.removeAllListeners('exit'); server.kill(); });

type Msg<T extends ServerMsg['t']> = Extract<ServerMsg, { t: T }>;
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** A tiny client that keeps the room up to date like the real one. */
class Client {
  ws: WebSocket;
  secret: string;
  me = '';
  room: RoomSnapshot | null = null;
  inbox: ServerMsg[] = [];

  constructor(secret: string, headers = {}) {
    this.secret = secret;
    this.ws = new WebSocket(`ws://${url}/ws`, { headers });
    this.ws.on('message', (data) => {
      const msg = JSON.parse(String(data)) as ServerMsg;
      this.inbox.push(msg);
      if (msg.t === 'hello') this.me = msg.you;
      if (msg.t === 'room') this.room = msg.room;
      if (msg.t === 'left') this.room = null;
      if (!this.room) return;
      if (msg.t === 'patch') Object.assign(this.room, msg.patch);
      if (msg.t === 'game') this.room.game = msg.game;
      if (msg.t === 'chat') this.room.chat.push(msg.msg);
    });
  }

  send(msg: ClientMsg) { this.ws.send(JSON.stringify(msg)); }

  async until(check: () => unknown, ms = 5000) {
    for (const end = Date.now() + ms; !check();) {
      if (Date.now() > end) throw new Error(`timeout: ${check}`);
      await wait(5);
    }
  }

  /** Sends and resolves with the next message of the given kind. */
  async ask<T extends ServerMsg['t']>(msg: ClientMsg, kind: T): Promise<Msg<T>> {
    const from = this.inbox.length;
    this.send(msg);
    const next = () => this.inbox.slice(from).find((m) => m.t === kind);
    await this.until(next);
    return next() as Msg<T>;
  }
}

let count = 0;
async function connect(secret = `test-secret-number-${++count}`, headers = {}) {
  const client = new Client(secret, headers);
  await new Promise((done) => client.ws.once('open', done));
  await client.ask({ t: 'hello', secret }, 'hello');
  return client;
}

async function table(settings: Partial<GameSettings> = {}) {
  const host = await connect();
  await host.ask({ t: 'create', settings }, 'room');
  await host.ask({ t: 'sit', name: 'Nika', token: 'cat', color: 'red' }, 'patch');
  const guest = await connect();
  await guest.ask({ t: 'join', code: host.room!.code }, 'room');
  await guest.ask({ t: 'sit', name: 'ანა', token: 'dog', color: 'blue' }, 'patch');
  await host.until(() => host.room!.seats.length === 2);
  return { host, guest };
}

test('create, join, sit, taken, change look, kick', async () => {
  const { host, guest } = await table();
  expect(host.room!.code).toMatch(/^[1-9]\d{4}$/);
  expect(host.room!.host).toBe(host.me);
  expect(host.me).not.toContain(host.secret);
  expect((await guest.ask({ t: 'sit', name: 'Ana', token: 'cat', color: 'blue' }, 'error')).code).toBe('taken');
  expect((await guest.ask({ t: 'sit', name: 'Ana', token: 'dog', color: 'red' }, 'error')).code).toBe('taken');
  expect((await guest.ask({ t: 'sit', name: ' \u0000 ', token: 'dog', color: 'blue' }, 'error')).code).toBe('badName');
  await guest.ask({ t: 'sit', name: '  Ana  ', token: 'key', color: 'pink' }, 'patch');
  expect(guest.room!.seats[1]).toMatchObject({ name: 'Ana', token: 'key', color: 'pink' });
  expect((await guest.ask({ t: 'kick', player: host.me }, 'error')).code).toBe('notHost');
  expect((await guest.ask({ t: 'join', code: '00000' }, 'error')).code).toBe('noRoom');

  const left = guest.ask({ t: 'rooms' }, 'left');
  host.send({ t: 'kick', player: guest.me });
  expect((await left).why).toBe('kicked');
  await host.until(() => host.room!.seats.length === 1);
  expect(JSON.stringify(host.inbox)).not.toContain(guest.secret);
});

test('automatic faces handle name collisions, edits and reconnects', async () => {
  const host = await connect();
  await host.ask({ t: 'create' }, 'room');
  const { code } = host.room!;
  await host.ask({ t: 'sit', name: '  ანა  ', color: 'red' }, 'patch');
  const first = faceSlot('ანა');
  expect(host.room!.seats[0]).toMatchObject({ name: 'ანა', token: first });

  const guest = await connect();
  await guest.ask({ t: 'join', code }, 'room');
  expect((await guest.ask({ t: 'sit', name: 'ანა', color: 'red' }, 'error')).code).toBe('taken');
  await guest.ask({ t: 'sit', name: 'ანა', color: 'blue' }, 'patch');
  const second = faceSlot('ანა', [first]);
  expect(guest.room!.seats[1].token).toBe(second);

  await host.until(() => host.room!.seats.length === 2);
  await host.ask({ t: 'sit', name: 'Luka', color: 'red' }, 'patch');
  await guest.until(() => guest.room!.seats[0].name === 'Luka');
  expect(guest.room!.seats[0].token).toBe(faceSlot('Luka', [second]));
  // A colour edit keeps the face even though the first choice is now available.
  await guest.ask({ t: 'sit', name: 'ანა', color: 'lime' }, 'patch');
  expect(guest.room!.seats[1]).toMatchObject({ token: second, color: 'lime' });
  guest.ws.close();
  await host.until(() => !host.room!.seats[1].connected);
  const back = await connect(guest.secret);
  await back.ask({ t: 'join', code }, 'room');
  expect(back.room!.seats[1]).toMatchObject({ id: guest.me, token: second, connected: true });
});

test('settings, recipe and bots belong to the host', async () => {
  const { host, guest } = await table();
  expect((await guest.ask({ t: 'settings', patch: { salary: 0 } }, 'error')).code).toBe('notHost');
  await host.ask({ t: 'addBot' }, 'patch');
  await host.ask({ t: 'settings', patch: { maxPlayers: 2, startingCash: 99_999 } }, 'patch');
  expect(host.room!.settings).toMatchObject({ maxPlayers: 3, startingCash: 5000 });
  expect((await host.ask({ t: 'addBot' }, 'error')).code).toBe('full');
  await host.ask({ t: 'settings', patch: { allowBots: false } }, 'patch');
  expect(host.room!.seats.some((s) => s.isBot)).toBe(false);

  await host.ask({ t: 'recipe', recipe: MAPS[1] }, 'patch');
  await guest.until(() => guest.room!.recipe.id === MAPS[1].id);
  expect((await host.ask({ t: 'recipe', recipe: { ...MAPS[1], groups: [] } }, 'error')).code).toBe('badRecipe');
});

test('public list shows public rooms only', async () => {
  const { host } = await table();
  const { host: hidden } = await table({ isPrivate: true });
  const visitor = await connect();
  const { rooms } = await visitor.ask({ t: 'rooms' }, 'rooms');
  const codes = rooms.map((r) => r.code);
  expect(codes).toContain(host.room!.code);
  expect(codes).not.toContain(hidden.room!.code);
  host.send({ t: 'settings', patch: { isPrivate: true } });
  await visitor.until(() => visitor.inbox.some((m) => m.t === 'rooms' && !m.rooms.some((r) => r.code === host.room!.code)));
});

test('turns, illegal actions, watching, chat, reconnect', async () => {
  const { host, guest } = await table({ randomOrder: false });
  expect((await guest.ask({ t: 'start' }, 'error')).code).toBe('notHost');
  await host.ask({ t: 'start' }, 'game');
  await guest.until(() => guest.room!.phase === 'playing' && guest.room!.game);
  expect(host.room!.game!.turn).toBe(host.me);

  const before = JSON.stringify(host.room!.game);
  expect((await guest.ask({ t: 'act', action: { type: 'roll' } }, 'error')).code).toBe('illegal');
  expect((await host.ask({ t: 'act', action: { type: 'endTurn' } }, 'error')).code).toBe('illegal');
  expect(JSON.stringify(host.room!.game)).toBe(before);

  const { events } = await host.ask({ t: 'act', action: { type: 'roll' } }, 'game');
  expect(events[0].ev.e).toBe('dice');

  const watcher = await connect();
  await watcher.ask({ t: 'join', code: host.room!.code }, 'room');
  expect(watcher.room!.game!.dice).toEqual(host.room!.game!.dice);
  expect((await watcher.ask({ t: 'sit', name: 'Late', token: 'tv', color: 'lime' }, 'error')).code).toBe('started');
  expect((await watcher.ask({ t: 'chat', text: 'hi' }, 'error')).code).toBe('notSeated');

  const { msg } = await guest.ask({ t: 'chat', text: 'x'.repeat(500) }, 'chat');
  expect(msg).toMatchObject({ p: guest.me, name: 'ანა' });
  expect(msg.text).toHaveLength(200);
  await guest.ask({ t: 'quick', id: 'seen' }, 'chat');

  // Gone for a while: the autopilot takes over, until the same browser returns.
  guest.ws.close();
  await host.until(() => host.room!.game!.players[guest.me].away);
  const back = await connect(guest.secret);
  expect(back.me).toBe(guest.me);
  await back.ask({ t: 'join', code: host.room!.code }, 'room');
  expect(back.room!.chat).toHaveLength(2);
  await back.until(() => !back.room!.game!.players[guest.me].away);

  // Leaving ends the game, and "again" starts over without them.
  back.send({ t: 'leave' });
  await host.until(() => host.room!.phase === 'over');
  expect(host.room!.game!.winner).toBe(host.me);
  await host.ask({ t: 'again' }, 'patch');
  expect(host.room).toMatchObject({ phase: 'lobby', game: null });
  expect(host.room!.seats.map((s) => s.id)).toEqual([host.me]);
});

test('everyone sees an offer, its sender sees it being opened, and watchers only watch', async () => {
  const { host, guest } = await table({ randomOrder: false });
  await host.ask({ t: 'start' }, 'game');
  const watcher = await connect();
  await watcher.ask({ t: 'join', code: host.room!.code }, 'room');
  const nothing = { cash: 0, tiles: [], freeCards: 0 };
  host.send({ t: 'act', action: { type: 'offer', to: guest.me, give: { ...nothing, cash: 10 }, want: nothing, note: '' } });
  await watcher.until(() => watcher.room!.game!.trades.length === 1);
  const [trade] = watcher.room!.game!.trades;
  const look: ClientMsg = { t: 'act', action: { type: 'look', trade: trade.id } };
  expect((await watcher.ask(look, 'error')).code).toBe('notSeated');
  expect((await host.ask(look, 'error')).code).toBe('illegal');

  const seen = { e: 'look', trade: { ...trade, seen: true } };
  guest.send(look);
  await host.until(() => host.room!.game!.trades[0].seen);
  expect(host.inbox.flatMap((m) => (m.t === 'game' ? m.events : [])).at(-1)!.ev).toEqual(seen);
  const late = await connect();
  const { room } = await late.ask({ t: 'join', code: host.room!.code }, 'room');
  expect(room.log.slice(-2).map((x) => x.ev)).toEqual([{ e: 'offer', trade }, seen]);
});

test('the host role moves on', async () => {
  const { host, guest } = await table();
  host.ws.close();
  await guest.until(() => guest.room!.host === guest.me);
});

test('the creator stays host while choosing a piece, and the second kick is for good', async () => {
  const host = await connect();
  await host.ask({ t: 'create' }, 'room');
  const { code } = host.room!;
  const guest = await connect();
  const sit: ClientMsg = { t: 'sit', name: 'Ana', token: 'dog', color: 'blue' };
  for (const answer of ['room', 'left'] as const) {
    if (!guest.room) await guest.ask({ t: 'join', code }, 'room');
    await guest.ask(sit, 'patch');
    expect(guest.room!.host).toBe(host.me);
    const kicked = guest.ask({ t: 'rooms' }, 'left');
    host.send({ t: 'kick', player: guest.me });
    await kicked;
    await guest.ask({ t: 'join', code }, answer);
  }
});

test('play again keeps those who stayed, not a bankrupt player who closed the tab', async () => {
  const { host, guest } = await table();
  const third = await connect();
  await third.ask({ t: 'join', code: host.room!.code }, 'room');
  await third.ask({ t: 'sit', name: 'Luka', token: 'tv', color: 'lime' }, 'patch');
  await host.ask({ t: 'start' }, 'game');
  await third.ask({ t: 'act', action: { type: 'bankrupt' } }, 'game');
  third.ws.close();
  await host.until(() => host.room!.seats.some((s) => s.id === third.me && !s.connected));
  await guest.ask({ t: 'act', action: { type: 'bankrupt' } }, 'game');
  await host.until(() => host.room!.phase === 'over');
  host.send({ t: 'again' });
  await host.until(() => host.room!.phase === 'lobby');
  expect(host.room!.seats.map((s) => s.id)).toEqual([host.me, guest.me]);
});

test('garbage does not stop the server', async () => {
  const client = await connect();
  const junk = [
    '', '{', 'null', '[]', '5', '{"t":"nope"}', '{"t":"create","recipe":7}', '{"t":"act"}', '{"t":"sit","name":{}}',
    '{"t":"sit","name":"Ana","color":"red","token":null}', '{"t":"sit","name":"Ana","color":"red","token":"invalid"}',
    '{"t":"act","action":{"type":"offer","to":"__proto__","give":1}}', '{"t":"kick","player":"constructor"}',
  ];
  for (const text of junk) client.ws.send(text);
  await client.until(() => client.inbox.filter((m) => m.t === 'error').length === junk.length);
  const { host } = await table();
  await host.ask({ t: 'start' }, 'game');
  for (const action of [
    { type: 'build', tile: 1e9 }, { type: 'bid', amount: -5 }, { type: 'offer', to: '__proto__', give: { cash: 0, tiles: [], freeCards: 0 }, want: { cash: 1, tiles: [], freeCards: 0 } },
  ]) await host.ask({ t: 'act', action } as ClientMsg, 'error');

  for (let i = 0; i < 40; i++) client.ws.send('{"t":"rooms"}');
  await client.until(() => client.inbox.some((m) => m.t === 'error' && m.code === 'tooFast'));
  const res = await fetch(`http://${url}/..%2f..%2fpackage.json`);
  expect(res.status).toBe(404);
});

test('behind the proxies of Render the limits count per player', async () => {
  const from = (ip: string) => connect(undefined, { 'cf-connecting-ip': ip, 'x-forwarded-for': `${ip}, 10.0.0.1` });
  const guess = async (client: Client) => (await client.ask({ t: 'join', code: '00000' }, 'error')).code;
  const [tab, secondTab, other] = [await from('1.1.1.1'), await from('1.1.1.1'), await from('2.2.2.2')];
  for (let i = 0; i < 15; i++) {
    expect(await guess(tab)).toBe('noRoom');
    expect(await guess(secondTab)).toBe('noRoom');
  }
  expect(await guess(tab)).toBe('tooFast');
  expect(await guess(other)).toBe('noRoom');
});

test('a full table of bots plays to the end', async () => {
  const host = await connect();
  await host.ask({ t: 'create', settings: { maxRounds: 40 } }, 'room');
  await host.ask({ t: 'sit', name: 'Nika', token: 'cat', color: 'red' }, 'patch');
  for (let i = 0; i < 11; i++) await host.ask({ t: 'addBot' }, 'patch');
  expect(new Set(host.room!.seats.map((s) => s.token)).size).toBe(12);
  for (const [i, seat] of host.room!.seats.entries()) {
    if (seat.isBot) expect(seat.token).toBe(faceSlot(seat.name, host.room!.seats.slice(0, i).map((s) => s.token)));
  }
  expect(new Set(host.room!.seats.map((s) => s.color)).size).toBe(12);
  await host.ask({ t: 'start' }, 'game');
  host.ws.close(); // the autopilot plays for the host as well

  const viewer = await connect();
  await viewer.ask({ t: 'join', code: host.room!.code }, 'room');
  await viewer.until(() => viewer.room!.phase === 'over', 110_000);
  expect(viewer.room!.game!.winner).toBeTruthy();
  expect(viewer.room!.log.length).toBeLessThanOrEqual(120);
}, 120_000);

test('validation keeps good recipes as they are and repairs or refuses the rest', () => {
  for (const map of MAPS) expect(cleanRecipe(map)).toEqual(map);
  const map = structuredClone(MAPS[0]);
  map.groups[0].cities[0].price = 1e9;
  map.groups[1].cities[0].id = map.groups[0].cities[0].id;
  map.groups[1].image = { type: 'upload', data: 'data:image/svg+xml;base64,AAAA' };
  map.groups[2].image = { type: 'art', id: '__proto__' };
  const rents = [null, null, null, null, null, 999]; // only the tower has its own rent
  map.groups[2].cities[0].rents = rents;
  const clean = cleanRecipe(map)!;
  expect(clean.groups[0].cities[0].price).toBe(2000);
  expect(clean.groups[1].image.type).toBe('art');
  expect(clean.groups[2].image).not.toMatchObject({ id: '__proto__' });
  expect(clean.groups[2].cities[0].rents).toEqual(rents);
  const tile = buildBoard(clean, 17).tiles.find((t) => t.id === map.groups[2].cities[0].id)!;
  expect(tile.kind === 'property' && tile.rents).toEqual([...autoRents(tile.kind === 'property' ? tile.price : 0).slice(0, 5), 999]);
  const ids = clean.groups.flatMap((g) => g.cities.map((c) => c.id));
  expect(new Set(ids).size).toBe(ids.length);
  expect(cleanRecipe({ ...map, levels: [] })).toBeNull();
  expect(cleanRecipe('x')).toBeNull();
  expect(cleanSettings({ turnSeconds: 7, maxPlayers: 99, notices: 'yes', junk: 1 })).toEqual({ maxPlayers: 12 });
});
