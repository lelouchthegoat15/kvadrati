// One room: seats, settings, chat, the running game and its timers.
import { randomInt, randomUUID } from 'node:crypto';
import type { WebSocket } from 'ws';
import type { AdminChange, AdminRoom, ShowWhat } from '../shared/admin.ts';
import { buildBoard } from '../shared/board.ts';
import type { Build } from '../shared/builds.ts';
import { adminChange, applyAction, expire, newGame, removePlayer, setAway, type Ctx, type ServerGame } from '../shared/engine.ts';
import { faceSlot } from '../shared/faces.ts';
import { BOT_NAMES, PHRASES } from '../shared/phrases.ts';
import { isOwnable, ownsSet, siblings } from '../shared/queries.ts';
import type { ChatMsg, ErrorCode, RoomPhase, RoomSnapshot, RoomSummary, ServerMsg } from '../shared/protocol.ts';
import { PLAYER_COLORS } from '../shared/types.ts';
import type {
  BoardRecipe, ColorId, GameAction, GameEvent, GameSettings, GameState, LogItem, Seat, TokenId,
} from '../shared/types.ts';
import { cleanRecipe, cleanString } from '../shared/validate.ts';
import { animationTime, autoMove, duties, FAST, thinkTime, type Reason } from './autopilot.ts';

/** One browser tab. A player can have several. */
export interface Conn {
  ws: WebSocket;
  ip: string;
  id: string; // public player id, '' before hello
  room: Room | null;
  browsing: boolean; // on the home page, wants the public list
  alive: boolean; // has answered the last ping
  busyUntil: number; // so long a slow phone may be busy taking in a board full of pictures, and answers nothing
  turn: Promise<void>; // resolves when everything it has sent so far is dealt with
  waiting: number; // bytes of messages that are not
  hits: number[];
  chats: number[];
}

const AWAY_AFTER = FAST ? 300 : 20_000;
const HOST_AFTER = FAST ? 600 : 30_000;
const EMPTY_AFTER = 15 * 60_000; // nobody is there: phones fall asleep, or somebody is looking for a friend or an AI in another app
const MAX_UNREAD = 16 * 1024 * 1024; // that one connection has not taken in yet
const MAX_UNREAD_ALL = 40 * 1024 * 1024; // or a few that never read would fill the memory
const MAX_LOG = 120;
const MAX_CHAT = 100;
const MAX_AUTO_MOVES = 60; // per player and turn, then the autopilot only does what brings the game forward

const pickOne = <T>(from: readonly T[]): T => from[Math.floor(Math.random() * from.length)];

let unread = 0; // of all connections together
function pass(conn: Conn, data: string) {
  const { ws } = conn;
  // Too slow to take what we send. When it is too much for the memory, whoever has more than a little to catch up on has to come again.
  if (ws.bufferedAmount > MAX_UNREAD || (unread > MAX_UNREAD_ALL && ws.bufferedAmount + data.length > 100_000)) ws.terminate();
  if (ws.readyState !== ws.OPEN) return;
  if (data.length > 100_000) conn.busyUntil = Math.max(Date.now(), conn.busyUntil) + data.length / 20; // a board full of pictures: 20 KB a second
  unread += data.length;
  ws.send(data, () => { unread -= data.length; });
}
export const send = (conn: Conn, msg: ServerMsg) => pass(conn, JSON.stringify(msg));

/** Named timers: setting one again replaces it. */
class Timers {
  private map = new Map<string, NodeJS.Timeout>();
  set(key: string, ms: number, run: () => void) {
    this.clear(key);
    this.map.set(key, setTimeout(() => {
      this.map.delete(key);
      try {
        run();
      } catch (error) {
        console.error(key, error);
      }
    }, Math.max(0, ms)));
  }
  has(key: string) { return this.map.has(key); }
  clear(key: string) {
    clearTimeout(this.map.get(key));
    this.map.delete(key);
  }
  clearAll(prefix = '') {
    for (const key of [...this.map.keys()]) if (key.startsWith(prefix)) this.clear(key);
  }
}

export class Room {
  code: string;
  host: string;
  settings: GameSettings;
  recipe!: BoardRecipe;
  weight = 0; // characters of the recipe: uploaded pictures make it long
  build: RoomSnapshot['build'];
  phase: RoomPhase = 'lobby';
  seats: Seat[] = [];
  conns = new Set<Conn>();
  private creator: string; // in the lobby the host whenever they are there
  private kicks: Record<string, number> = {};
  private game: ServerGame | null = null;
  private log: LogItem[] = [];
  private chat: ChatMsg[] = [];
  private nextId = 1;
  private timers = new Timers();
  private animatedUntil = 0; // when clients are done playing what happened so far
  private clock = 0; // the deadline / auction end the 'clock' timer is set for
  private autoMoves: { turn: number; by: Record<string, number> } = { turn: 0, by: {} };
  private onChange: () => void; // something in the public list may differ
  private onEmpty: () => void;
  private onPlayed: (build: string) => void; // a game has begun with a published build

  constructor(init: {
    code: string; creator: string; settings: GameSettings; recipe: BoardRecipe; build: RoomSnapshot['build'];
    onChange: () => void; onEmpty: () => void; onPlayed: (build: string) => void;
  }) {
    this.code = init.code;
    this.host = init.creator;
    this.creator = init.creator;
    this.settings = init.settings;
    this.setBoard(init.recipe);
    this.build = init.build;
    this.onChange = init.onChange;
    this.onEmpty = init.onEmpty;
    this.onPlayed = init.onPlayed;
  }

  // -------------------------------------------------------------- views

  private get state(): GameState | null { return this.game?.state ?? null; }

  private setBoard(recipe: BoardRecipe) {
    this.recipe = recipe;
    this.weight = JSON.stringify(recipe).length;
  }

  private snapshot(): RoomSnapshot {
    return {
      code: this.code, host: this.host, phase: this.phase, seats: this.seats, watchers: this.watchers(),
      settings: this.settings, recipe: this.recipe, build: this.build, game: this.state, log: this.log, chat: this.chat,
    };
  }

  summary(): RoomSummary {
    const { image, name, region } = this.recipe;
    return {
      code: this.code,
      map: name,
      mapImage: image.type === 'upload' ? { type: 'art', id: 'm-custom' } : image,
      region,
      players: this.seats.map((s) => ({ name: s.name, color: s.color, token: s.token })),
      settings: this.settings,
      phase: this.phase,
    };
  }

  isListed() { return !this.settings.isPrivate && this.conns.size > 0; }

  private broadcast(msg: ServerMsg) {
    const data = JSON.stringify(msg);
    for (const conn of this.conns) pass(conn, data);
  }

  private patch(...keys: (keyof RoomSnapshot)[]) {
    const all = this.snapshot();
    this.broadcast({ t: 'patch', patch: Object.fromEntries(keys.map((k) => [k, all[k]])) });
    this.onChange();
  }

  private seat(id: string) { return this.seats.find((s) => s.id === id); }
  private isHere(id: string) { return [...this.conns].some((c) => c.id === id); }
  private watchers() { return new Set([...this.conns].map((c) => c.id).filter((id) => !this.seat(id))).size; }

  // -------------------------------------------------------------- coming and going

  enter(conn: Conn) {
    if (this.kicks[conn.id] > 1) return send(conn, { t: 'left', why: 'kicked' }); // once may be a mistake, twice is for good
    const isNew = !this.isHere(conn.id);
    const { host } = this;
    conn.room = this;
    this.conns.add(conn);
    this.timers.clear('empty');
    this.timers.clear(`away:${conn.id}`);
    if (conn.id === this.creator && this.phase === 'lobby') this.host = conn.id;
    if (conn.id === this.host) this.timers.clear('host');
    const seat = this.seat(conn.id);
    if (seat) seat.connected = true;
    if (this.state?.players[conn.id]) this.state.players[conn.id].connected = true;
    this.findHost();
    send(conn, { t: 'room', room: this.snapshot() });
    if (isNew || this.host !== host) this.patch(seat ? 'seats' : 'watchers', 'host');
    this.wake(conn.id);
  }

  /** The tab closed, or went to another room. */
  drop(conn: Conn) {
    this.conns.delete(conn);
    conn.room = null;
    if (!this.conns.size) this.timers.set('empty', EMPTY_AFTER, () => this.close());
    if (this.isHere(conn.id)) return;
    const seat = this.seat(conn.id);
    if (seat) seat.connected = false;
    const player = this.state?.players[conn.id];
    if (player) player.connected = false;
    if (seat && this.phase === 'playing') this.timers.set(`away:${conn.id}`, AWAY_AFTER, () => this.markAway(conn.id));
    if (conn.id === this.host) this.timers.set('host', HOST_AFTER, () => this.findHost(true));
    this.patch(seat ? 'seats' : 'watchers');
  }

  /** Leaves for good: gives up the seat, or goes bankrupt when a game is running. */
  leave(id: string, why: 'left' | 'kicked') {
    for (const conn of [...this.conns].filter((c) => c.id === id)) {
      this.conns.delete(conn);
      conn.room = null;
      send(conn, { t: 'left', why });
    }
    if (!this.conns.size) this.timers.set('empty', EMPTY_AFTER, () => this.close());
    this.timers.clear(`away:${id}`);
    if (id === this.creator) this.creator = '';
    const wasSeated = !!this.seat(id);
    this.seats = this.seats.filter((s) => s.id !== id);
    const player = this.state?.players[id];
    if (player && wasSeated) {
      player.connected = false;
      if (!player.out && this.state!.phase !== 'over') this.emit(removePlayer(this.game!, id, 'left', this.ctx()));
    }
    if (id === this.host) this.findHost(true);
    this.patch('seats', 'watchers', 'host');
  }

  /** Passes the host role on when the host is gone and the grace period is over. */
  private findHost(tell = false) {
    if (this.isHere(this.host) || this.timers.has('host')) return;
    const here = [...this.conns].map((c) => c.id);
    const next = this.seats.find((s) => here.includes(s.id))?.id ?? here[0];
    if (!next || next === this.host) return;
    this.host = next;
    if (tell) this.patch('host');
  }

  close() {
    this.timers.clearAll();
    this.onEmpty();
  }

  // -------------------------------------------------------------- lobby

  sit(id: string, rawName: string, requested: TokenId | undefined, color: ColorId): ErrorCode | null {
    if (this.phase !== 'lobby') return 'started';
    const name = cleanString(rawName, 16);
    if (!/[\p{L}\p{N}\p{P}\p{S}]/u.test(name)) return 'badName';
    const others = this.seats.filter((s) => s.id !== id);
    if (others.some((s) => s.token === requested || s.color === color)) return 'taken';
    const seat = this.seat(id);
    const token = requested ?? (seat?.name === name ? seat.token : faceSlot(name, others.map((s) => s.token)));
    if (seat) {
      Object.assign(seat, { name, token, color });
      this.patch('seats');
      return null;
    }
    if (this.seats.length >= this.settings.maxPlayers) return 'full';
    this.seats.push({ id, name, token, color, isBot: false, connected: true });
    if (id === this.creator || (!this.seat(this.host) && !this.isHere(this.host))) {
      this.host = id;
      this.timers.clear('host');
    }
    this.patch('seats', 'watchers', 'host');
    return null;
  }

  setSettings(id: string, patch: Partial<GameSettings>): ErrorCode | null {
    const no = this.hostInLobby(id);
    if (no) return no;
    this.change(patch);
    return null;
  }

  private change(settings: Partial<GameSettings>, ...also: (keyof RoomSnapshot)[]) {
    const before = this.seats.length;
    this.settings = { ...this.settings, ...settings };
    if (!this.settings.allowBots) this.seats = this.seats.filter((s) => !s.isBot);
    this.settings.maxPlayers = Math.max(this.settings.maxPlayers, this.seats.length);
    this.patch('settings', ...also, ...(this.seats.length !== before ? ['seats' as const] : []));
  }

  setRecipe(id: string, input: unknown): ErrorCode | null {
    const no = this.hostInLobby(id);
    if (no) return no;
    const recipe = cleanRecipe(input);
    if (!recipe) return 'badRecipe';
    this.setBoard(recipe);
    this.build = null;
    this.patch('recipe', 'build');
    return null;
  }

  /** Board and rules of a published build. Whether strangers may come in stays the decision of this room. */
  load(id: string, { recipe, settings }: Build, build: RoomSnapshot['build']): ErrorCode | null {
    const no = this.hostInLobby(id);
    if (no) return no;
    this.setBoard(recipe);
    this.build = build;
    // Bots that sit here already stay, also when the author likes it better without.
    this.change({ ...settings, isPrivate: this.settings.isPrivate, allowBots: settings.allowBots || this.seats.some((s) => s.isBot) }, 'recipe', 'build');
    return null;
  }

  addBot(id: string): ErrorCode | null {
    const no = this.hostInLobby(id);
    if (no) return no;
    if (!this.settings.allowBots) return 'illegal';
    if (this.seats.length >= this.settings.maxPlayers) return 'full';
    const names = BOT_NAMES.map((n) => n.en); // the client shows them in the viewer's language
    const free = names.filter((n) => !this.seats.some((s) => s.name === n));
    const name = pickOne(free.length ? free : names);
    this.seats.push({
      id: `bot-${randomUUID().slice(0, 8)}`,
      name,
      token: faceSlot(name, this.seats.map((s) => s.token)),
      color: pickOne((Object.keys(PLAYER_COLORS) as ColorId[]).filter((c) => !this.seats.some((s) => s.color === c))),
      isBot: true,
      connected: true,
    });
    this.patch('seats');
    return null;
  }

  kick(id: string, player: string): ErrorCode | null {
    if (id !== this.host) return 'notHost';
    if (player === id || !this.seat(player)) return 'illegal';
    this.kicks[player] = (this.kicks[player] ?? 0) + 1;
    this.leave(player, 'kicked');
    return null;
  }

  private hostInLobby(id: string): ErrorCode | null {
    if (id !== this.host) return 'notHost';
    return this.phase === 'lobby' ? null : 'started';
  }

  // -------------------------------------------------------------- game

  private ctx = (): Ctx => ({ now: Date.now(), rng: () => randomInt(2 ** 32) / 2 ** 32 });

  start(id: string): ErrorCode | null {
    const no = this.hostInLobby(id);
    if (no) return no;
    if (this.seats.length < 2) return 'needPlayers';
    const { game, events } = newGame(buildBoard(this.recipe, this.settings.row), this.settings, structuredClone(this.seats), this.ctx());
    this.game = game;
    this.log = [];
    this.phase = 'playing';
    this.animatedUntil = 0;
    this.clock = 0;
    this.patch('phase', 'game', 'log');
    this.emit(events);
    if (this.build) this.onPlayed(this.build.id);
    for (const s of this.seats) {
      if (!s.connected) this.timers.set(`away:${s.id}`, AWAY_AFTER, () => this.markAway(s.id));
    }
    return null;
  }

  again(id: string): ErrorCode | null {
    if (id !== this.host) return 'notHost';
    if (this.phase !== 'over') return 'illegal';
    this.timers.clearAll('away:');
    this.seats = this.seats.filter((s) => {
      const p = this.state?.players[s.id];
      return s.connected || !(p?.away || p?.out);
    });
    this.phase = 'lobby';
    this.game = null;
    this.log = [];
    this.patch('phase', 'game', 'log', 'seats', 'watchers');
    return null;
  }

  act(id: string, action: GameAction): ErrorCode | null {
    const player = this.state?.players[id];
    if (!this.seat(id) || !player) return 'notSeated';
    if (this.phase !== 'playing') return 'illegal';
    if (action.type === 'offer' && !Object.hasOwn(this.state!.players, action.to)) return 'illegal';
    this.wake(id);
    const events = applyAction(this.game!, id, action, this.ctx());
    if (!events) return 'illegal';
    this.emit(events);
    return null;
  }

  /** Takes a player off the autopilot. */
  wake(id: string) {
    if (this.phase === 'playing' && this.seat(id) && this.state?.players[id]?.away) this.emit(setAway(this.game!, id, false));
  }

  private markAway(id: string) {
    const player = this.state?.players[id];
    if (this.phase === 'playing' && player && !player.out && !player.away) this.emit(setAway(this.game!, id, true));
  }

  /** Tells everyone what happened, then sets the timers for what comes next. */
  private emit(events: GameEvent[]) {
    const state = this.state!;
    const now = Date.now();
    const items = events.map((ev): LogItem => ({ id: this.nextId++, at: now, ev }));
    this.log = [...this.log, ...items].slice(-MAX_LOG);
    this.animatedUntil = Math.max(now, this.animatedUntil) + animationTime(events);
    this.broadcast({ t: 'game', game: state, events: items });
    if (state.phase === 'over') {
      this.timers.clearAll('auto:');
      this.timers.clear('clock');
      // The results come up once everybody has seen the last move.
      if (!this.timers.has('over')) {
        this.timers.set('over', this.animatedUntil - now, () => {
          this.phase = 'over';
          this.patch('phase');
        });
      }
      return;
    }
    this.setClock();
    for (const id of state.order) this.planAuto(id);
  }

  /** The turn limit and the auction hammer, both with grace for the animations before them. */
  private setClock() {
    const limit = () => (this.state!.auction ? this.state!.auction.endsAt : this.state!.deadline);
    const at = limit();
    if (!at) {
      this.timers.clear('clock');
      this.clock = 0;
    } else if (at !== this.clock || !this.timers.has('clock')) {
      this.clock = at;
      const grace = Math.max(0, this.animatedUntil - Date.now());
      this.timers.set('clock', at + grace - Date.now(), () => {
        const events = expire(this.game!, this.ctx());
        if (events.length || limit() !== at) this.emit(events);
        else this.timers.set('clock', 1000, () => this.setClock());
      });
    }
  }

  private planAuto(id: string) {
    const player = this.state!.players[id];
    const jobs = player.isBot || player.away ? duties(this.game!, id) : [];
    for (const why of ['turn', 'auction', 'trade'] satisfies Reason[]) {
      const key = `auto:${id}:${why}`;
      if (!jobs.includes(why)) this.timers.clear(key);
      else if (!this.timers.has(key)) {
        this.timers.set(key, Math.max(0, this.animatedUntil - Date.now()) + thinkTime(why), () => this.runAuto(id, why));
      }
    }
  }

  private runAuto(id: string, why: Reason) {
    const wait = this.animatedUntil - Date.now();
    if (wait > 0) { // something else happened meanwhile
      this.timers.set(`auto:${id}:${why}`, wait + 300, () => this.runAuto(id, why));
      return;
    }
    const { turnNo } = this.state!;
    if (this.autoMoves.turn !== turnNo) this.autoMoves = { turn: turnNo, by: {} };
    const count = this.autoMoves.by[id] = (this.autoMoves.by[id] ?? 0) + 1;
    const events = autoMove(this.game!, id, why, count > MAX_AUTO_MOVES, this.ctx());
    if (events) {
      this.timers.clearAll(`auto:${id}:`); // turn and offers have a timer each: without this the next step could come at once
      this.emit(events);
    }
    // Nothing possible right now (waiting for somebody else): look again in a moment.
    else this.timers.set(`auto:${id}:${why}`, 1000, () => this.runAuto(id, why));
  }

  // -------------------------------------------------------------- the owner of the site, see admin.ts

  adminView(): AdminRoom {
    const { game } = this;
    return {
      code: this.code, map: this.recipe.name, phase: this.phase, currency: this.settings.currency,
      players: this.seats.map(({ id, name, color, token }) => {
        const p = this.state?.players[id];
        return { id, name, color, token, cash: p?.cash ?? null, stuck: (p?.stuck ?? null) !== null, out: !!p?.out };
      }),
      tiles: !game ? [] : game.board.tiles.filter(isOwnable).map((tile) => {
        const { index, name } = tile;
        const held = game.state.owned[index];
        return {
          index, name, color: tile.kind === 'property' ? game.board.groups[tile.group].color : null, owner: held?.owner ?? null, level: held?.level ?? 0,
          canBuild: !!held && tile.kind === 'property' && ownsSet(game, held.owner, index) && !siblings(game, index).some((i) => game.state.owned[i].mortgaged),
        };
      }),
    };
  }

  /** False when it is not possible right now. */
  adminChange(change: AdminChange): boolean {
    const events = this.phase === 'playing' && adminChange(this.game!, change, this.ctx());
    if (events) this.emit(events);
    return !!events;
  }

  show(what: ShowWhat) { this.broadcast({ t: 'show', show: { ...what, id: this.nextId++ } }); }

  // -------------------------------------------------------------- chat

  say(id: string, what: { text?: string; quick?: string }): ErrorCode | null {
    const seat = this.seat(id);
    if (!seat) return 'notSeated';
    const text = what.text === undefined ? undefined : cleanString(what.text, 200);
    if (text === '' || (what.quick && !PHRASES.some((p) => p.id === what.quick))) return null;
    const msg: ChatMsg = {
      id: this.nextId++, at: Date.now(), p: id, name: seat.name, color: seat.color, ...(text ? { text } : { quick: what.quick }),
    };
    this.chat = [...this.chat, msg].slice(-MAX_CHAT);
    this.broadcast({ t: 'chat', msg });
    return null;
  }
}
