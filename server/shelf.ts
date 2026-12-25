// Where published builds are kept: in the Postgres database of DATABASE_URL, or without one as files in data/builds.
import { mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { Pool } from 'pg';
import type { BuildInfo } from '../shared/builds.ts';

/** What players make of a build. It changes often, and is written on its own. */
export interface Votes {
  fans: string[]; // ids of the players who like it
  reports: string[]; // where complaints came from, one mark for each place
  plays: number;
}
/** What always stays in memory. The board itself (up to 1.5 MB) is only read when somebody opens it. */
export interface Row { id: string; info?: BuildInfo | null; votes?: Votes | null }

export interface Shelf {
  load(): Promise<Row[]>;
  board(id: string): Promise<string | null>;
  put(info: BuildInfo, board: string): Promise<void>;
  vote(id: string, votes: Votes): Promise<void>;
  remove(id: string): Promise<void>;
}

export function files(dir = resolve(import.meta.dirname, '../data/builds')): Shelf {
  const path = (id: string, more = '') => join(dir, `${id}${more}.json`);
  const read = async (file: string) => { // one that a power cut has broken must not take the others along
    try {
      return JSON.parse(await readFile(file, 'utf8'));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') console.error('builds', file, String(error));
      return null;
    }
  };
  const write = async (file: string, content: object) => { // in one step, or a stop in the middle would leave half a file
    await writeFile(`${file}.new`, JSON.stringify(content));
    await rename(`${file}.new`, file);
  };
  return {
    async load() {
      await mkdir(dir, { recursive: true });
      const ids = new Set((await readdir(dir)).flatMap((name) => /^([a-z0-9-]+)(\.votes)?\.json$/.exec(name)?.[1] ?? []));
      const rows: Row[] = [];
      for (const id of ids) rows.push({ id, info: (await read(path(id)))?.info, votes: await read(path(id, '.votes')) });
      return rows;
    },
    board: async (id) => (await read(path(id)))?.board ?? null,
    put: (info, board) => write(path(info.id), { info, board }),
    vote: (id, votes) => write(path(id, '.votes'), votes),
    async remove(id) {
      await rm(path(id), { force: true });
      await rm(path(id, '.votes'), { force: true });
    },
  };
}

export function database(address: string): Shelf {
  const url = new URL(address);
  url.search = ''; // what providers put there is for other clients
  const local = /^(localhost|127\.0\.0\.1|\[?::1\]?)$/.test(url.hostname);
  const pool = new Pool({
    connectionString: String(url), max: 2, idleTimeoutMillis: 20_000, connectionTimeoutMillis: 10_000, query_timeout: 10_000, keepAlive: true,
    ssl: local ? false : { rejectUnauthorized: url.hostname.endsWith('.neon.tech') }, // several other providers sign their certificates themselves
  });
  pool.on('error', (error) => console.error('database', error.message)); // an idle connection that was closed: the next query opens another
  return {
    async load() {
      await pool.query('create table if not exists kvadrati_builds (id text primary key, info jsonb, board text, votes jsonb)');
      return (await pool.query<Row>('select id, info, votes from kvadrati_builds')).rows;
    },
    board: async (id) => (await pool.query<{ board: string }>('select board from kvadrati_builds where id = $1', [id])).rows[0]?.board ?? null,
    async put(info, board) {
      await pool.query(
        'insert into kvadrati_builds (id, info, board) values ($1, $2, $3) on conflict (id) do update set info = excluded.info, board = excluded.board',
        [info.id, JSON.stringify(info), board],
      );
    },
    async vote(id, votes) {
      await pool.query('insert into kvadrati_builds (id, votes) values ($1, $2) on conflict (id) do update set votes = excluded.votes', [id, JSON.stringify(votes)]);
    },
    async remove(id) { await pool.query('delete from kvadrati_builds where id = $1', [id]); },
  };
}
