import { afterAll, beforeAll, expect, test } from 'vitest';
import type { AdminChange, AdminView } from '../shared/admin.ts';
import { adminChange, applyAction, newGame } from '../shared/engine.ts';
import { DEFAULT_SETTINGS } from '../shared/types.ts';
import { connectTo, startServer } from './client.ts';
import { seats, testBoard } from './fixture.ts';

// ---------------------------------------------------------------- the rules

const ctx = { now: 1000, rng: () => 0.4 };
const start = () => newGame(testBoard(), { ...DEFAULT_SETTINGS, randomOrder: false }, seats(3), ctx).game;

test('cash: gives, and takes no more than there is', () => {
  const game = start();
  expect(adminChange(game, { type: 'cash', player: 'p0', amount: 5000 }, ctx)).toEqual([{ e: 'admin', change: { type: 'cash', player: 'p0', amount: 5000 } }]);
  expect(game.state.players.p0.cash).toBe(6500);
  adminChange(game, { type: 'cash', player: 'p1', amount: -9999 }, ctx);
  expect(game.state.players.p1.cash).toBe(0);
  expect(adminChange(game, { type: 'cash', player: 'p1', amount: -1 }, ctx)).toBeNull();
  expect(adminChange(game, { type: 'cash', player: '__proto__', amount: 1 }, ctx)).toBeNull();
});

test('property: a square under a buyer is no longer for sale, floors need a whole set and go when it breaks', () => {
  const game = start();
  const own = (tile: number, player: string | null) => adminChange(game, { type: 'owner', tile, player }, ctx);
  const [a, b] = game.board.groups[game.board.groupOrder[0]].tiles;
  game.state.phase = 'buy';
  game.state.players.p0.pos = a;
  expect(own(a, 'p1')).toBeTruthy();
  expect(game.state.phase).toBe('end');
  expect(applyAction(game, 'p0', { type: 'buy' }, ctx)).toBeNull();
  expect(own(a, 'p1')).toBeNull();
  expect(adminChange(game, { type: 'level', tile: a, level: 5 }, ctx)).toBeNull();
  own(b, 'p1');
  expect(adminChange(game, { type: 'level', tile: a, level: 5 }, ctx)).toBeTruthy();
  expect(own(b, 'p2')).toBeTruthy();
  expect(game.state.owned).toMatchObject({ [a]: { owner: 'p1', level: 0 }, [b]: { owner: 'p2', level: 0 } });
  own(b, null);
  expect(game.state.owned[b]).toBeUndefined();
  expect(own(game.board.corners.start, 'p1')).toBeNull();
});

test('property: not the square that is being auctioned', () => {
  const game = start();
  const [tile] = game.board.airports;
  game.state.phase = 'buy';
  game.state.players.p0.pos = tile;
  applyAction(game, 'p0', { type: 'pass' }, ctx);
  expect(game.state.auction!.tile).toBe(tile);
  expect(adminChange(game, { type: 'owner', tile, player: 'p1' }, ctx)).toBeNull();
});

test('lift: in and out, and the turn of somebody else goes on as it was', () => {
  const game = start();
  game.state.doubles = 1;
  adminChange(game, { type: 'lift', player: 'p1', stuck: true }, ctx);
  expect(game.state.players.p1).toMatchObject({ stuck: 0, pos: game.board.corners.lift });
  expect(game.state).toMatchObject({ doubles: 1, phase: 'roll', turn: 'p0' });
  adminChange(game, { type: 'lift', player: 'p1', stuck: false }, ctx);
  expect(game.state.players.p1.stuck).toBeNull();
});

// ---------------------------------------------------------------- the door

const KEY = 'a-long-key-only-for-the-tests-1234';
let server: Awaited<ReturnType<typeof startServer>>;
beforeAll(async () => { server = await startServer({ ADMIN_KEY: KEY }); }, 20_000);
afterAll(() => server.stop());

const call = (path: string, init: RequestInit = {}, key = KEY, ip = '1.1.1.1') =>
  fetch(`http://${server.url}/api/admin/${path}`, { ...init, headers: { Authorization: `Bearer ${key}`, 'cf-connecting-ip': ip, ...init.headers } });
const post = (path: string, body: object, key = KEY) => call(path, { method: 'POST', body: JSON.stringify(body) }, key);

test('without the key nothing opens, and guessing is stopped', async () => {
  expect((await call('view')).status).toBe(200);
  for (const [path, init] of [['view', {}], ['change', { method: 'POST' }], ['show', { method: 'POST' }], ['media', { method: 'POST' }]] as const) {
    expect((await call(path, init, 'wrong', '2.2.2.2')).status).toBe(401);
  }
  expect((await fetch(`http://${server.url}/api/admin/view`, { headers: { 'cf-connecting-ip': '2.2.2.2' } })).status).toBe(401);
  for (let i = 0; i < 5; i++) await call('view', {}, 'wrong', '2.2.2.2');
  expect((await call('view', {}, 'wrong', '2.2.2.2')).status).toBe(429);
  expect((await call('view', {}, KEY, '2.2.2.2')).status).toBe(429);
  for (let i = 0; i < 30; i++) expect((await call('view')).status).toBe(200); // the right key never runs out
});

test('a server without a key, or with a short one, has no admin', async () => {
  for (const key of ['', 'short']) {
    const other = await startServer({ ADMIN_KEY: key });
    expect((await fetch(`http://${other.url}/api/admin/view`, { headers: { Authorization: `Bearer ${key}` } })).status).toBe(404);
    await other.stop();
  }
}, 20_000);

test('changes a private game, shows things to the room, and refuses nonsense', async () => {
  const host = await connectTo(server.url);
  await host.ask({ t: 'create', settings: { isPrivate: true, turnSeconds: 0 } }, 'room');
  await host.ask({ t: 'sit', name: 'Nika', token: 'cat', color: 'red' }, 'patch');
  const guest = await connectTo(server.url);
  await guest.ask({ t: 'join', code: host.room!.code }, 'room');
  await guest.ask({ t: 'sit', name: 'Ana', token: 'dog', color: 'blue' }, 'patch');
  const { code } = host.room!;
  const change = (c: AdminChange | object) => post('change', { code, change: c }).then((r) => r.status);
  expect(await change({ type: 'cash', player: host.me, amount: 5000 })).toBe(409); // still in the lobby
  await host.ask({ t: 'start' }, 'game');
  expect(await change({ type: 'cash', player: host.me, amount: 5000 })).toBe(200);
  await guest.until(() => guest.room!.game!.players[host.me].cash === 6500);
  expect(await change({ type: 'cash', player: host.me, amount: 1.5 })).toBe(400);
  expect(await change({ type: 'owner', tile: 1, player: 'nobody' })).toBe(409);
  const view = await (await call('view')).json() as AdminView;
  expect(view.rooms.find((r) => r.code === code)!.players.find((p) => p.id === host.me)!.cash).toBe(6500);

  const show = (s: object) => post('show', { code, show: s }).then((r) => r.status);
  expect(await show({ kind: 'text', text: 'გამარჯობა', seconds: 5 })).toBe(200);
  await guest.until(() => guest.inbox.some((m) => m.t === 'show' && m.show.kind === 'text' && m.show.text === 'გამარჯობა'));
  for (const src of ['javascript:alert(1)', 'http://x.com/a.png', 'data:text/html,x', '/media/../x']) expect(await show({ kind: 'image', src })).toBe(400);
  expect(await show({ kind: 'youtube', video: '"><script>' })).toBe(400);
});

test('uploads: only pictures, sound and video, also in parts', async () => {
  const up = (type: string, body: BodyInit) => call('media?name=a', { method: 'POST', body, headers: { 'Content-Type': type } });
  expect((await up('image/svg+xml', '<svg/>')).status).toBe(415);
  expect((await up('text/html', 'x')).status).toBe(415);
  const { id } = await (await up('audio/mpeg', '0123456789')).json() as { id: string };
  const part = await fetch(`http://${server.url}/media/${id}`, { headers: { Range: 'bytes=2-4' } });
  expect([part.status, part.headers.get('content-range'), await part.text()]).toEqual([206, 'bytes 2-4/10', '234']);
  expect((await fetch(`http://${server.url}/media/nothing`)).status).toBe(404);
});
