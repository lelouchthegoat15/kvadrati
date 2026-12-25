import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, test } from 'vitest';
import type { BuildSort } from '../shared/builds.ts';
import { MAPS } from '../shared/content/maps.ts';
import { STARTERS } from '../shared/content/starters.ts';
import type { ClientMsg } from '../shared/protocol.ts';
import { DEFAULT_SETTINGS, type BoardRecipe, type GameSettings } from '../shared/types.ts';
import { cleanRecipe } from '../shared/validate.ts';
import { connectTo, deleteFolder, makeFolder, startServer, type Client } from './client.ts';

// Once with files, and once more with a database if there is one to test with: TEST_DATABASE_URL.
const env: Record<string, string> = process.env.TEST_DATABASE_URL ? { DATABASE_URL: process.env.TEST_DATABASE_URL } : { BUILDS_DIR: makeFolder() };
let server: Awaited<ReturnType<typeof startServer>>;
beforeAll(async () => { server = await startServer(env); }, 20_000);
afterAll(async () => { await server.stop(); if (env.BUILDS_DIR) deleteFolder(env.BUILDS_DIR); });

let people = 0;
/** Everybody has an address of their own. */
const connect = (secret?: string, ip = `10.1.0.${++people}`) => connectTo(server.url, secret, { 'cf-connecting-ip': ip });
const board = (name: string, more: Partial<BoardRecipe> = {}): BoardRecipe => ({ ...MAPS[1], id: `mine-${name}`, name: { en: name }, ...more });
const publish = (name: string, more: Partial<Extract<ClientMsg, { t: 'publish' }>> = {}): ClientMsg =>
  ({ t: 'publish', name: 'Nika', note: 'For rainy days', settings: { ...DEFAULT_SETTINGS, row: 14, startingCash: 2500 }, recipe: board(name), ...more });
const list = (who: Client, sort: BuildSort, find = '', from = 0) => who.ask({ t: 'builds', sort, find, from }, 'builds');
const fail = async (who: Client, msg: ClientMsg) => (await who.ask(msg, 'error')).code;

test('the house has put some up already, and they can be searched in both languages', async () => {
  const visitor = await connect();
  const all = await list(visitor, 'new');
  expect(all.total).toBeGreaterThanOrEqual(STARTERS.length);
  expect(all.builds.map((b) => b.id)).toEqual(expect.arrayContaining(STARTERS.map((s) => s.id)));
  const ids = async (find: string) => (await list(visitor, 'top', find)).builds.map((b) => b.id);
  expect(await ids('gudauri')).toEqual([]); // cities are not searched, there are too many of them
  expect(await ids('ANDORRA')).toEqual(['ski-season']);
  expect(await ids('კვარცხლბეკი')).toEqual([]);
  expect(await ids('შავი ზღვა')).toEqual(['black-sea']);
  expect((await list(visitor, 'mine')).total).toBe(0);
});

test('publish, find, open, change, delete', async () => {
  const [author, other] = [await connect(), await connect()];
  const { info } = await author.ask(publish('Courtyard'), 'published');
  expect(info).toMatchObject({ name: { en: 'Courtyard' }, note: { en: 'For rainy days' }, by: { id: author.me, name: 'Nika' }, plays: 0, likes: 0 });
  expect(info.squares).toHaveLength(4 * 13);
  expect((await list(other, 'top', 'courtyard nika')).builds).toEqual([info]);
  expect((await list(other, 'top', info.id)).builds).toEqual([info]);
  expect((await list(author, 'mine')).builds).toEqual([info]);

  const opened = await other.ask({ t: 'build', id: info.id }, 'build');
  expect(opened).toMatchObject({ info, build: { recipe: { ...cleanRecipe(board('Courtyard')), id: info.id }, settings: { ...DEFAULT_SETTINGS, row: 14, startingCash: 2500 } } });

  await other.ask({ t: 'like', id: info.id, on: true }, 'info');
  expect(await fail(other, publish('Stolen', { replaces: info.id }))).toBe('noBuild');
  const next = (await author.ask(publish('Backyard', { replaces: info.id }), 'published')).info;
  expect(next).toMatchObject({ id: info.id, name: { en: 'Backyard' }, likes: 1 });
  expect((await list(other, 'top', 'courtyard')).total).toBe(0);
  expect((await other.ask({ t: 'build', id: info.id }, 'build')).build.recipe.name.en).toBe('Backyard');

  expect(await fail(other, { t: 'unpublish', id: info.id })).toBe('noBuild');
  await author.ask({ t: 'unpublish', id: info.id }, 'unpublished');
  expect(await fail(other, { t: 'build', id: info.id })).toBe('noBuild');
  expect((await list(author, 'mine')).total).toBe(0);
});

test('a room with a build: from the home page, in the lobby, and the games are counted', async () => {
  const [author, host, guest] = [await connect(), await connect(), await connect()];
  const { info } = await author.ask(publish('Terrace', { settings: { ...DEFAULT_SETTINGS, isPrivate: true, allowBots: false, currency: 'GEL' } }), 'published');
  const { room } = await host.ask({ t: 'create', build: info.id }, 'room');
  expect(room).toMatchObject({ host: host.me, recipe: { name: { en: 'Terrace' } }, settings: { currency: 'GEL', isPrivate: false }, build: { id: info.id, name: { en: 'Terrace' }, by: { name: 'Nika' }, at: info.at } });

  await guest.ask({ t: 'join', code: room.code }, 'room');
  expect(await fail(guest, { t: 'load', id: 'islands' })).toBe('notHost');
  await host.ask({ t: 'settings', patch: { isPrivate: true } }, 'patch');
  await host.ask({ t: 'load', id: 'lunch-break' }, 'patch');
  expect(host.room).toMatchObject({ settings: { row: 8, maxRounds: 20, isPrivate: true }, build: { id: 'lunch-break' }, recipe: { name: { ka: 'შესვენება' } } });
  await host.ask({ t: 'recipe', recipe: MAPS[0] }, 'patch');
  expect(host.room!.build).toBeNull();

  await host.ask({ t: 'load', id: info.id }, 'patch');
  await host.ask({ t: 'sit', name: 'Host', token: 'cat', color: 'red' }, 'patch');
  await guest.ask({ t: 'sit', name: 'Guest', token: 'dog', color: 'blue' }, 'patch');
  await host.ask({ t: 'start' }, 'game');
  expect((await list(guest, 'top', 'terrace')).builds[0].plays).toBe(1);
  expect(await fail(host, { t: 'load', id: 'islands' })).toBe('started');
  expect(await fail(host, { t: 'create', build: 'nothere' })).toBe('noBuild');
});

test('the last click counts, also right after a board that has to be fetched', async () => {
  const [host, guest] = [await connect(), await connect()];
  await host.ask({ t: 'create', build: 'lunch-break' }, 'room');
  await host.ask({ t: 'sit', name: 'Host', color: 'red' }, 'patch');
  await host.ask({ t: 'addBot' }, 'patch');
  const last = async (...msgs: ClientMsg[]) => {
    for (const msg of msgs) host.send(msg);
    await host.ask({ t: 'build', id: 'islands' }, 'build'); // answered after all of them
    return host.room!;
  };
  const { info } = await host.ask(publish('Ladder', { settings: { ...DEFAULT_SETTINGS, allowBots: false } }), 'published');
  expect((await last({ t: 'load', id: info.id }, { t: 'recipe', recipe: MAPS[1] })).recipe.id).toBe(MAPS[1].id);
  expect(await last({ t: 'load', id: info.id }, { t: 'settings', patch: { row: 9 } })).toMatchObject({ build: { id: info.id }, settings: { row: 9, allowBots: true }, seats: [{}, { isBot: true }] });
  expect((await last({ t: 'load', id: 'islands' }, { t: 'load', id: info.id })).build!.id).toBe(info.id);
  expect(await last({ t: 'load', id: 'lunch-break' }, { t: 'start' })).toMatchObject({ phase: 'playing', build: { id: 'lunch-break' } });

  await guest.ask({ t: 'create' }, 'room');
  const { code } = guest.room!;
  const wanderer = await connect();
  wanderer.send({ t: 'create', build: info.id });
  wanderer.send({ t: 'join', code });
  await wanderer.until(() => wanderer.room?.code === code);
  expect((await wanderer.ask({ t: 'build', id: info.id }, 'build')).info.id).toBe(info.id);
  expect(wanderer.room!.code).toBe(code);
});

test('likes count once for each player, and the liked ones come first', async () => {
  const [author, a, b] = [await connect(), await connect(), await connect()];
  const { info } = await author.ask(publish('Attic'), 'published');
  await a.ask({ t: 'like', id: info.id, on: true }, 'info');
  await a.ask({ t: 'like', id: info.id, on: true }, 'info');
  expect((await b.ask({ t: 'like', id: info.id, on: true }, 'info')).info).toMatchObject({ likes: 2, liked: true });
  expect((await b.ask({ t: 'like', id: info.id, on: false }, 'info')).info.liked).toBeUndefined();
  const top = await list(a, 'top');
  expect(top.builds.findIndex((x) => x.id === info.id)).toBeLessThan(top.builds.findIndex((x) => x.id === 'islands'));
  expect(top.builds.find((x) => x.id === info.id)).toMatchObject({ likes: 1, liked: true });
});

test('from one address come at most twelve likes for a build in an hour', async () => {
  const author = await connect();
  const { info } = await author.ask(publish('Balcony'), 'published');
  for (let i = 0; i < 12; i++) expect((await (await connect(undefined, '10.7.0.1')).ask({ t: 'like', id: info.id, on: true }, 'info')).info.likes).toBe(i + 1);
  expect(await fail(await connect(undefined, '10.7.0.1'), { t: 'like', id: info.id, on: true })).toBe('tooFast');
  expect((await (await connect()).ask({ t: 'like', id: info.id, on: true }, 'info')).info.likes).toBe(13);
});

test('three reports from three places take a build down for everybody but its author', async () => {
  const [author, visitor] = [await connect(), await connect()];
  const { info } = await author.ask(publish('Rude'), 'published');
  const seen = async (who: Client) => (await list(who, 'new', 'rude')).builds;
  /** The list comes after the report is dealt with. */
  const report = async (ip: string) => { const who = await connect(undefined, ip); who.send({ t: 'report', id: info.id }); return seen(who); };
  for (let i = 0; i < 4; i++) expect(await report('10.9.9.9')).toHaveLength(1); // one place, four tabs
  expect(await report('10.9.9.8')).toHaveLength(1);
  expect(await report('10.9.9.7')).toEqual([]);
  expect(await seen(visitor)).toEqual([]);
  expect((await seen(author))[0].hidden).toBe(true);
  await author.ask(publish('Rude again', { replaces: info.id }), 'published');
  expect(await seen(visitor)).toEqual([]);
});

test('an uploaded picture has an address of its own', async () => {
  const author = await connect();
  const webp = Buffer.from('RIFF1234WEBPVP8 ').toString('base64');
  const { info } = await author.ask(publish('Picture', { recipe: board('Picture', { image: { type: 'upload', data: `data:image/webp;base64,${webp}` } }) }), 'published');
  expect(info.image).toEqual({ type: 'upload', data: `/cover/${info.id}?${info.at}` });
  for (let i = 0; i < 2; i++) {
    const res = await fetch(`http://${server.url}/cover/${info.id}?${info.at}`);
    expect([res.status, res.headers.get('content-type'), await res.text()]).toEqual([200, 'image/webp', 'RIFF1234WEBPVP8 ']);
  }
  const newer = Buffer.from('RIFF5678WEBPVP8 ').toString('base64');
  const next = (await author.ask(publish('Picture', { replaces: info.id, recipe: board('Picture', { image: { type: 'upload', data: `data:image/webp;base64,${newer}` } }) }), 'published')).info;
  expect(await (await fetch(`http://${server.url}${(next.image as { data: string }).data}`)).text()).toBe('RIFF5678WEBPVP8 ');
  for (const id of ['islands', 'nothere', '..%2f..%2fpackage']) expect((await fetch(`http://${server.url}/cover/${id}`)).status).toBe(404);
});

test('nonsense is refused', async () => {
  const author = await connect();
  expect(await fail(author, publish('x', { name: ' \u0000 ' }))).toBe('badName');
  expect(await fail(author, publish('x', { recipe: { ...MAPS[0], groups: [] } }))).toBe('badRecipe');
  const large = `data:image/webp;base64,${'A'.repeat(59_000)}`;
  const picture = { type: 'upload', data: large } as const;
  const heavy = board('x', {
    groups: MAPS[0].groups.map((g) => ({ ...g, image: picture })),
    airports: Array.from({ length: 8 }, (_, i) => ({ id: `a${i}`, name: { en: `A${i}` }, image: picture })),
    companies: Array.from({ length: 8 }, (_, i) => ({ id: `c${i}`, name: { en: `C${i}` }, image: picture })),
    corners: { start: { name: { en: 'S' }, image: picture }, lift: { name: { en: 'L' }, image: picture }, holiday: { name: { en: 'H' }, image: picture }, goToLift: { name: { en: 'G' }, image: picture } },
  });
  expect(await fail(author, publish('x', { recipe: heavy }))).toBe('tooBig');
  const shredded = JSON.stringify({ t: 'create', recipe: Array(60_000).fill([]) });
  for (const junk of [shredded, '{"t":"build","id":"../x"}', '{"t":"like","id":5,"on":true}', '{"t":"publish"}', '{"t":"builds","sort":"best","find":"","from":0}', '{"t":"builds","sort":"top","find":"","from":-1}']) {
    const before = author.inbox.length;
    author.ws.send(junk);
    await author.until(() => author.inbox.slice(before).some((m) => m.t === 'error' && m.code === 'illegal'));
  }
  expect((await list(author, 'mine')).total).toBe(0);
});

test('one author has at most 30, and one address 20 in an hour', async () => {
  const codes: string[] = [];
  for (const ip of ['10.8.0.1', '10.8.0.2']) {
    let author!: Client;
    for (let i = 0; i < 21; i++) {
      if (i % 20 === 0) author = await connect('the-same-author-everywhere', ip); // one tab may send 25 messages in 5 seconds
      if (i < 3) expect(await fail(author, publish('x', { name: '' }))).toBe('badName'); // these do not count
      const before = author.inbox.length;
      author.send(publish(`Room ${i}`, { recipe: board(`Room ${i}`, { image: { type: 'emoji', char: '🏠' } }) }));
      await author.until(() => author.inbox.length > before);
      const answer = author.inbox.at(-1)!;
      codes.push(answer.t === 'error' ? answer.code : answer.t);
    }
  }
  expect(codes.slice(0, 21)).toEqual([...Array(20).fill('published'), 'tooFast']);
  expect(codes.slice(21)).toEqual([...Array(10).fill('published'), ...Array(11).fill('tooMany')]);
}, 20_000);

test('a broken file does not take the others along', async () => {
  const dir = { BUILDS_DIR: makeFolder() };
  const first = await startServer(dir);
  const { info } = await (await connectTo(first.url)).ask(publish('Survivor'), 'published');
  await first.stop();
  for (const [name, text] of [['empty', ''], ['half', '{"info":{"id":"ha'], ['other', '{"name":"x"}'], [`${info.id}.votes`, '']]) writeFileSync(join(dir.BUILDS_DIR, `${name}.json`), text);
  const second = await startServer(dir);
  const visitor = await connectTo(second.url);
  expect((await list(visitor, 'new')).builds.filter((b) => b.by.id)).toMatchObject([{ id: info.id, likes: 0 }]);
  expect((await visitor.ask(publish('Neighbour'), 'published')).info.name).toEqual({ en: 'Neighbour' });
  await second.stop();
  deleteFolder(dir.BUILDS_DIR);
});

test('the next server gets to know what is published and deleted while the last one is still running', async () => {
  const author = await connect();
  const [gone, changed] = [(await author.ask(publish('Gone'), 'published')).info, (await author.ask(publish('Before'), 'published')).info];
  const next = await startServer(env);
  const visitor = await connectTo(next.url);
  const ids = async () => (await list(visitor, 'new')).builds.map((b) => b.id);
  expect(await ids()).toEqual(expect.arrayContaining([gone.id, changed.id]));
  await author.ask({ t: 'unpublish', id: gone.id }, 'unpublished');
  await visitor.ask({ t: 'like', id: gone.id, on: true }, 'info'); // this server does not know yet
  await author.ask(publish('After', { replaces: changed.id }), 'published');
  const { info } = await author.ask(publish('Fresh'), 'published');
  await new Promise((done) => setTimeout(done, 1200));
  expect(await ids()).toEqual(expect.arrayContaining([info.id, changed.id]));
  expect(await ids()).not.toContain(gone.id);
  expect((await visitor.ask({ t: 'build', id: changed.id }, 'build'))).toMatchObject({ info: { name: { en: 'After' } }, build: { recipe: { name: { en: 'After' } } } });
  await next.stop();
});

test('everything is still there after a restart', async () => {
  const author = await connect();
  const { info } = await author.ask(publish('Keeper'), 'published');
  await author.ask({ t: 'like', id: info.id, on: true }, 'info');
  await author.ask({ t: 'create', build: info.id }, 'room');
  await author.ask({ t: 'sit', name: 'Nika', color: 'red' }, 'patch');
  await author.ask({ t: 'addBot' }, 'patch');
  await author.ask({ t: 'start' }, 'game');
  await new Promise((done) => setTimeout(done, 300));
  const before = (await list(author, 'new')).total;
  await server.stop();
  server = await startServer(env);
  const back = await connect(author.secret);
  expect((await list(back, 'mine')).builds).toMatchObject([{ id: info.id, likes: 1, liked: true, plays: 1 }]);
  expect((await list(back, 'new')).total).toBe(before);
  expect((await back.ask({ t: 'build', id: info.id }, 'build')).build.recipe.name.en).toBe('Keeper');
}, 20_000);
