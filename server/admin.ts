// The owner's control room, over plain HTTP: /api/admin/* needs the ADMIN_KEY in every request. Without a long key it does not exist at all.
import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { cleanChange, cleanShow, MAX_MEDIA, MEDIA_TYPES, type AdminMedia, type AdminView } from '../shared/admin.ts';
import { cleanString, isObject } from '../shared/validate.ts';
import type { Room } from './room.ts';

const KEY = process.env.ADMIN_KEY ?? '';
const MIN_KEY = 24;
const MAX_ALL_MEDIA = 60 * 1024 * 1024; // the server is small: beyond that the oldest file goes
if (KEY && KEY.length < MIN_KEY) console.error(`ADMIN_KEY is shorter than ${MIN_KEY} characters: /admin stays off`);

const digest = (text: string) => createHash('sha256').update(text).digest();
const isKey = (given: string) => timingSafeEqual(digest(given), digest(KEY));

const media = new Map<string, AdminMedia & { data: Buffer }>();

async function readBody(req: IncomingMessage, max: number): Promise<Buffer | null> {
  if (Number(req.headers['content-length'] ?? 0) > max) return null;
  const parts: Buffer[] = [];
  let size = 0;
  for await (const part of req as AsyncIterable<Buffer>) {
    size += part.length;
    if (size > max) return null;
    parts.push(part);
  }
  return Buffer.concat(parts);
}

/** `tries` counts an attempt and says whether there may be one; `forgive` takes it back when the key was right. */
export async function serveAdmin(req: IncomingMessage, res: ServerResponse, rooms: Map<string, Room>, tries: () => boolean, forgive: () => void) {
  const reply = (code: number, body: object = {}) => {
    // A refused upload is not read to its end.
    res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...(code >= 400 && { Connection: 'close' }) }).end(JSON.stringify(body));
  };
  if (KEY.length < MIN_KEY) return reply(404);
  if (!tries()) return reply(429);
  if (!isKey(/^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1] ?? '')) return reply(401);
  forgive();

  const url = new URL(req.url!, 'http://x');
  const what = `${req.method} ${url.pathname.slice('/api/admin/'.length)}`;
  if (what === 'GET view') {
    const view: AdminView = {
      rooms: [...rooms.values()].map((r) => r.adminView()),
      media: [...media.values()].map(({ id, name, type }) => ({ id, name, type })),
    };
    return reply(200, view);
  }
  if (what === 'POST media') {
    const type = req.headers['content-type'] ?? '';
    if (!MEDIA_TYPES.includes(type)) return reply(415);
    const data = await readBody(req, MAX_MEDIA);
    if (!data) return reply(413);
    const id = randomUUID();
    media.set(id, { id, name: cleanString(url.searchParams.get('name'), 60) || 'file', type, data });
    let all = [...media.values()].reduce((sum, m) => sum + m.data.length, 0);
    for (const old of media.values()) {
      if (all <= MAX_ALL_MEDIA) break;
      all -= old.data.length;
      media.delete(old.id);
    }
    return reply(200, { id });
  }
  if (what !== 'POST change' && what !== 'POST show') return reply(404);
  const raw = await readBody(req, 10_000);
  let body: unknown = null;
  try { body = JSON.parse(String(raw)); } catch { /* answered below */ }
  if (!isObject(body)) return reply(400);
  const room = rooms.get(String(body.code));
  if (!room) return reply(404);
  if (what === 'POST show') {
    const show = cleanShow(body.show);
    if (!show) return reply(400);
    room.show(show);
    return reply(200);
  }
  const change = cleanChange(body.change);
  return reply(!change ? 400 : room.adminChange(change) ? 200 : 409);
}

/** Uploaded files, for the players. Their addresses cannot be guessed. */
export function serveMedia(req: IncomingMessage, res: ServerResponse) {
  const file = media.get((req.url ?? '').split('?')[0].slice('/media/'.length));
  if (!file || (req.method !== 'GET' && req.method !== 'HEAD')) return void res.writeHead(404, { 'Cache-Control': 'no-cache' }).end();
  const size = file.data.length;
  // Safari only plays from servers that answer range requests.
  const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? '');
  const start = range ? Number(range[1]) : 0;
  const end = range?.[2] ? Math.min(size - 1, Number(range[2])) : size - 1;
  if (range && start > end) return void res.writeHead(416, { 'Content-Range': `bytes */${size}` }).end();
  res.writeHead(range ? 206 : 200, {
    'Content-Type': file.type, 'Content-Length': end - start + 1, 'Accept-Ranges': 'bytes', 'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'private, max-age=3600', ...(range && { 'Content-Range': `bytes ${start}-${end}/${size}` }),
  }).end(req.method === 'HEAD' ? undefined : file.data.subarray(start, end + 1));
}
