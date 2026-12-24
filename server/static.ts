// Serves the built client from dist/.
import { createReadStream } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';
import { createGzip } from 'node:zlib';

const DIST = resolve(import.meta.dirname, '../dist');

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.ogg': 'audio/ogg',
  '.opus': 'audio/ogg',
  '.wav': 'audio/wav',
  '.webm': 'audio/webm',
};

const NOT_BUILT = `<!doctype html><meta charset="utf-8"><title>KVADRATI</title>
<body style="font:18px system-ui;max-width:32em;margin:15vh auto;padding:0 1em">
<h1>KVADRATI</h1><p>The server is running, but the site is not built yet. Run <code>npm run build</code> and reload,
or use <code>npm run dev</code> while developing.</p>`;

const isFile = (path: string) => stat(path).then((s) => (s.isFile() ? s : null), () => null);

export async function serveStatic(req: IncomingMessage, res: ServerResponse) {
  const reply = (code: number, body: string, type = 'text/plain; charset=utf-8') => {
    res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-cache' }).end(req.method === 'HEAD' ? '' : body);
  };
  if (req.method !== 'GET' && req.method !== 'HEAD') return reply(405, 'Method not allowed');
  let path: string;
  try {
    path = decodeURIComponent((req.url ?? '/').split('?')[0]);
  } catch {
    return reply(400, 'Bad request');
  }
  if (path.includes('\0')) return reply(400, 'Bad request');

  let file = join(DIST, path);
  if (file !== DIST && !file.startsWith(DIST + sep)) return reply(404, 'Not found');
  if (!extname(file)) file = join(DIST, 'index.html'); // the app's own routes: / and /12345
  const info = await isFile(file);
  if (!info) return file.endsWith('index.html') ? reply(503, NOT_BUILT, TYPES['.html']) : reply(404, 'Not found');

  if (file.endsWith('index.html')) {
    // Link previews need the full address of the picture, and only the request knows under which name we are reached.
    const host = req.headers.host ?? '';
    const origin = /^[\w.:-]+$/.test(host) ? `${req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http'}://${host}` : '';
    return reply(200, (await readFile(file, 'utf8')).replace('content="/share.jpg"', `content="${origin}/share.jpg"`), TYPES['.html']);
  }

  const headers: Record<string, string | number> = {
    'Content-Type': TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream',
    'Cache-Control': path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
    'X-Content-Type-Options': 'nosniff',
    'Accept-Ranges': 'bytes',
  };
  // Safari only plays audio from servers that answer range requests.
  const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? '');
  let start = 0;
  let end = info.size - 1;
  if (range) {
    start = Number(range[1]);
    end = range[2] ? Math.min(end, Number(range[2])) : end;
    if (start > end) {
      res.writeHead(416, { 'Content-Range': `bytes */${info.size}` }).end();
      return;
    }
    headers['Content-Range'] = `bytes ${start}-${end}/${info.size}`;
  }
  if (!range && /\.(js|css|svg)$/.test(file) && /\bgzip\b/.test(String(req.headers['accept-encoding']))) {
    res.writeHead(200, { ...headers, 'Content-Encoding': 'gzip', Vary: 'Accept-Encoding' });
    if (req.method === 'HEAD') res.end();
    else createReadStream(file).on('error', () => res.destroy()).pipe(createGzip()).pipe(res);
    return;
  }
  headers['Content-Length'] = info.size ? end - start + 1 : 0;
  res.writeHead(range ? 206 : 200, headers);
  if (req.method === 'HEAD' || !info.size) {
    res.end();
    return;
  }
  createReadStream(file, { start, end }).on('error', () => res.destroy()).pipe(res);
}
