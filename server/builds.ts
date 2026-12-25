// The notice board: builds that players have published, who likes them, how often they were played.
import { randomInt } from 'node:crypto';
import { infoOf, MAX_BUILD_CHARS, MAX_NOTE, type Build, type BuildInfo, type BuildSort } from '../shared/builds.ts';
import { STARTERS } from '../shared/content/starters.ts';
import type { ErrorCode } from '../shared/protocol.ts';
import { DEFAULT_SETTINGS } from '../shared/types.ts';
import { cleanRecipe, cleanSettings, cleanString } from '../shared/validate.ts';
import { FAST } from './autopilot.ts';
import { database, files, type Shelf, type Votes } from './shelf.ts';

const PAGE = 24;
const PER_AUTHOR = 30;
const MAX_BUILDS = 5000;
const REPORTS = 3; // so many places have to agree, more if many like the build
const PATIENCE = 20_000;
const SOON = FAST ? 50 : 3000;
const LATER = FAST ? 500 : 15_000; // when the shelf cannot be reached

interface Entry { info: BuildInfo; votes: Votes }
const noVotes = (): Votes => ({ fans: [], reports: [], plays: 0 });
const isHidden = ({ info, votes }: Entry) => !!info.by.id && votes.reports.length >= Math.max(REPORTS, votes.fans.length / 4); // never one of the house
const weight = ({ votes }: Entry) => votes.plays + 4 * votes.fans.length;
const wordsOf = ({ id, name, note, by, groups }: BuildInfo) =>
  [name, note, ...groups.map((g) => g.name)].flatMap((t) => [t.en, t.ka]).concat(by.name, id).join('\n').toLowerCase();

const newId = () => Array.from({ length: 6 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[randomInt(31)]).join('');
const tell = (error: NodeJS.ErrnoException) => console.error('builds', error.code ?? '', error.message);

export class Builds {
  isOpen = false; // the list has been read. Until then there are only those of the house
  private shelf: Shelf = process.env.DATABASE_URL ? database(process.env.DATABASE_URL) : files(process.env.BUILDS_DIR);
  private entries = new Map<string, Entry>(STARTERS.map(({ id, at, note, build }) =>
    [id, { info: infoOf(build, { id, at, note, by: { id: '', name: 'KVADRATI' }, plays: 0, likes: 0 }), votes: noVotes() }]));
  private queue: Promise<unknown> = Promise.resolve();
  private changed = new Set<string>(); // builds whose votes are not on the shelf yet
  private timer: NodeJS.Timeout | null = null;
  private covers = new Map<string, Promise<Buffer | null>>(); // the last few hundred uploaded pictures that somebody looked at

  /** Resolves after the first try to read the list, whether it worked or not. */
  readonly ready = this.load();

  private async load() {
    try {
      const rows = await this.inTurn(() => this.shelf.load());
      const there = new Set(rows.flatMap((row) => (row.info ? row.id : []))); // votes alone are no build
      for (const [id, { info }] of this.entries) if (info.by.id && !there.has(id)) this.entries.delete(id);
      for (const { id, info, votes } of rows) {
        const known = this.entries.get(id);
        if (info?.id === id && !(known && known.info.at >= info.at) && !STARTERS.some((s) => s.id === id)) this.entries.set(id, { info, votes: known?.votes ?? noVotes() });
        const mine = this.entries.get(id)?.votes;
        if (!mine || !votes) continue;
        mine.fans = [...new Set([...votes.fans, ...mine.fans])];
        mine.reports = [...new Set([...votes.reports, ...mine.reports])];
        mine.plays = Math.max(votes.plays, mine.plays);
      }
      // After a deploy the server before this one goes on for a minute: once more for what was published or deleted there.
      if (!this.isOpen) setTimeout(() => this.load(), FAST ? 1000 : 2 * 60_000).unref();
      this.isOpen = true;
    } catch (error) {
      tell(error as Error);
      setTimeout(() => this.load(), LATER).unref();
    }
  }

  /** One access to the shelf after the other: many large boards at once would fill the memory. */
  private inTurn<T>(work: () => Promise<T>): Promise<T> {
    const asked = Date.now();
    const done = this.queue.then(() => {
      if (Date.now() - asked > PATIENCE) throw new Error('waited too long');
      return work();
    });
    this.queue = done.catch(() => {});
    return done;
  }

  private view({ info, votes }: Entry, viewer: string): BuildInfo {
    return { ...info, plays: votes.plays, likes: votes.fans.length, ...(votes.fans.includes(viewer) && { liked: true }), ...(isHidden({ info, votes }) && { hidden: true }) };
  }
  info(id: string, viewer: string) {
    const entry = this.entries.get(id);
    return entry && this.view(entry, viewer);
  }

  list(viewer: string, sort: BuildSort, find: string, from: number) {
    const words = find.toLowerCase().split(/\s+/).filter(Boolean);
    const found = [...this.entries.values()].filter((entry) => {
      const mine = entry.info.by.id === viewer;
      if (sort === 'mine' ? !mine : isHidden(entry) && !mine) return false;
      const text = words.length ? wordsOf(entry.info) : '';
      return words.every((word) => text.includes(word));
    });
    found.sort((a, b) => (sort === 'top' ? weight(b) - weight(a) : 0) || b.info.at - a.info.at);
    return { total: found.length, builds: found.slice(from, from + PAGE).map((entry) => this.view(entry, viewer)) };
  }

  /** The whole board with its rules. Null when there is none (any more). */
  async read(id: string): Promise<Build | null> {
    const house = STARTERS.find((s) => s.id === id);
    if (house) return house.build;
    const text = this.entries.has(id) && await this.inTurn(() => this.shelf.board(id));
    if (!text) return null;
    const saved = JSON.parse(text) as Build;
    const recipe = cleanRecipe(saved.recipe); // it may be from an older version of the game
    return recipe && { recipe, settings: { ...DEFAULT_SETTINGS, ...cleanSettings(saved.settings) } };
  }

  async publish(author: string, wish: { name: string; note: string; settings: unknown; recipe: unknown; replaces?: string }): Promise<ErrorCode | BuildInfo> {
    const name = cleanString(wish.name, 16);
    if (!/[\p{L}\p{N}\p{P}\p{S}]/u.test(name)) return 'badName';
    const recipe = cleanRecipe(wish.recipe);
    if (!recipe) return 'badRecipe';
    const old = wish.replaces ? this.entries.get(wish.replaces) : undefined;
    if (wish.replaces && old?.info.by.id !== author) return 'noBuild';
    if (!old && (this.entries.size >= MAX_BUILDS || this.list(author, 'mine', '', 0).total >= PER_AUTHOR)) return 'tooMany';
    let id = old?.info.id ?? newId();
    while (!old && this.entries.has(id)) id = newId();
    recipe.id = id; // a board of its own, also where it began as one of the game
    const build: Build = { recipe, settings: { ...DEFAULT_SETTINGS, ...cleanSettings(wish.settings), isPrivate: false } };
    const board = JSON.stringify(build);
    if (board.length >= MAX_BUILD_CHARS) return 'tooBig';
    const at = Date.now();
    const info = infoOf(build, { id, by: { id: author, name }, note: { en: cleanString(wish.note, MAX_NOTE) }, at, plays: 0, likes: 0 });
    if (info.image.type === 'upload') info.image = { type: 'upload', data: `/cover/${id}?${at}` };
    try {
      await this.inTurn(() => this.shelf.put(info, board));
    } catch (error) {
      tell(error as Error);
      if (!old) this.inTurn(() => this.shelf.remove(id)).catch(tell); // perhaps only the answer got lost, and it would be there twice after the next try
      return 'noShelf';
    }
    if (old && !this.entries.has(id)) return 'noBuild'; // deleted in the meantime
    // On the list only now that it can be opened. A new version keeps the likes, the complaints and the games.
    const entry = { info, votes: this.entries.get(id)?.votes ?? noVotes() };
    this.entries.set(id, entry);
    return this.view(entry, author);
  }

  async remove(author: string, id: string): Promise<ErrorCode | null> {
    const entry = this.entries.get(id);
    if (entry?.info.by.id !== author) return 'noBuild';
    this.entries.delete(id);
    try {
      await this.inTurn(() => this.shelf.remove(id));
      this.entries.delete(id); // the list may have been read again while this one was still on it
      return null;
    } catch (error) {
      tell(error as Error);
      this.entries.set(id, entry);
      return 'noShelf';
    }
  }

  /** `change` alters the votes for a build. They are written a moment later, together, and again until it works. */
  private vote(id: string, change: (votes: Votes) => void) {
    const votes = this.entries.get(id)?.votes;
    if (!votes) return;
    change(votes);
    this.changed.add(id);
    this.timer ??= setTimeout(() => this.save(), SOON);
  }
  private async save() {
    let wait = SOON;
    // Before the list has been read, nobody knows what the votes on the shelf are.
    for (const id of this.isOpen ? [...this.changed] : []) {
      const votes = this.entries.get(id)?.votes;
      this.changed.delete(id);
      try {
        if (votes) await this.inTurn(() => this.shelf.vote(id, votes));
      } catch (error) {
        tell(error as Error);
        this.changed.add(id);
        wait = LATER;
        break;
      }
    }
    this.timer = this.changed.size ? setTimeout(() => this.save(), wait) : null;
  }

  /** Resolves when everything is on the shelf. */
  async close() {
    await this.save();
    await this.queue;
  }

  like(id: string, player: string, on: boolean) {
    this.vote(id, (votes) => { votes.fans = votes.fans.filter((fan) => fan !== player).concat(on ? player : []); });
  }
  /** `place`: where the complaint comes from. */
  report(id: string, place: string) {
    this.vote(id, (votes) => { if (!votes.reports.includes(place)) votes.reports.push(place); });
  }
  /** A game has begun with this build. */
  played(id: string) {
    this.vote(id, (votes) => { votes.plays++; });
  }

  /** The uploaded picture of a build. */
  async cover(id: string): Promise<Buffer | null> {
    const shown = this.entries.get(id)?.info.image;
    if (shown?.type !== 'upload') return null;
    const address = shown.data; // another one for every version
    const known = this.covers.get(address);
    if (known) return known;
    const picture = this.read(id).then((build) => (build?.recipe.image.type === 'upload' ? Buffer.from(build.recipe.image.data.replace(/^.*?,/, ''), 'base64') : null));
    if (this.covers.size >= 300) this.covers.delete(this.covers.keys().next().value!);
    this.covers.set(address, picture);
    picture.catch(() => this.covers.delete(address)); // whoever asks next tries again
    return picture;
  }
}
