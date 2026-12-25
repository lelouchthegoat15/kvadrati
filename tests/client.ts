// A running server and tiny clients for the tests.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import WebSocket from 'ws';
import type { ClientMsg, RoomSnapshot, ServerMsg } from '../shared/protocol.ts';

export const makeFolder = () => mkdtempSync(join(tmpdir(), 'kvadrati-'));
export const deleteFolder = (dir: string) => rmSync(dir, { recursive: true, force: true, maxRetries: 5 });

export async function startServer(env: Record<string, string> = {}) {
  const dir = makeFolder();
  const all = { ...process.env, PORT: '0', KV_FAST: '1', RENDER: 'true', DATABASE_URL: '', BUILDS_DIR: dir, ...env };
  const server = spawn(process.execPath, ['server/index.ts'], { env: all, stdio: ['ignore', 'pipe', 'inherit'] });
  const url = await new Promise<string>((done, fail) => {
    server.on('exit', () => fail(new Error('server stopped')));
    server.stdout.on('data', (data) => {
      const found = /localhost:\d+/.exec(String(data));
      if (found) done(found[0]);
    });
  });
  const stop = () => new Promise<void>((done) => { server.removeAllListeners('exit'); server.on('exit', () => { deleteFolder(dir); done(); }); server.kill(); });
  return { url, stop };
}

type Msg<T extends ServerMsg['t']> = Extract<ServerMsg, { t: T }>;
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** Keeps the room up to date like the real client. */
export class Client {
  ws: WebSocket;
  secret: string;
  me = '';
  room: RoomSnapshot | null = null;
  inbox: ServerMsg[] = [];

  constructor(url: string, secret: string, headers = {}) {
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
export async function connectTo(url: string, secret = `test-secret-number-${++count}`, headers = {}) {
  const client = new Client(url, secret, headers);
  await new Promise((done) => client.ws.once('open', done));
  await client.ask({ t: 'hello', secret }, 'hello');
  return client;
}
