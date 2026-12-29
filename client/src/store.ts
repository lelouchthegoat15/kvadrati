// One store for everything the UI shows, plus the WebSocket connection.
import { create } from 'zustand';
import type { Show } from '../../shared/admin.ts';
import { buildBoard } from '../../shared/board.ts';
import type { Build, BuildInfo, BuildSort } from '../../shared/builds.ts';
import { BOT_NAMES } from '../../shared/phrases.ts';
import type { ClientMsg, ErrorCode, RoomSnapshot, RoomSummary, ServerMsg } from '../../shared/protocol.ts';
import type {
  Board, BoardRecipe, CardDef, Currency, DeckId, Game, GameAction, GameSettings, GameState, Lang, LocalText, Trade,
} from '../../shared/types.ts';
import { sfx } from './audio.ts';
import { feel, pushUpdate, resetPlayback } from './playback.ts';
import type { Mood } from './ui/faces.ts';

export type ModalState =
  | { kind: 'trade'; to?: string; counter?: Trade } // counter = answer an existing offer with changes
  | { kind: 'viewTrade'; trade: Trade; sure?: boolean } // a copy, the offer itself may be gone. sure = accepting it needs a second thought
  | { kind: 'maps' }
  | { kind: 'studio'; recipe?: BoardRecipe; rules?: Partial<GameSettings>; build?: string; fresh?: boolean } // starts from the board on the table, or from this one. build = the own published one that is being changed. fresh = this board is nowhere else yet
  | { kind: 'builds'; id?: string; wall?: boolean; last?: string; sort?: BuildSort } // the notice board, or one sheet of it. See BuildsModal
  | { kind: 'ai'; base?: Build; build?: string; wish?: string; made?: Build } // starts from the board on the table, or from this one. build = as above. wish = the text for the AI has been taken along. made = the AI has answered
  | { kind: 'publish'; build: Build; replaces?: string; onTable?: boolean; back?: ModalState } // onTable = the board and the rules of this room. back = where one was before
  | { kind: 'settings' } // read-only room rules during the game
  | { kind: 'help' }
  | { kind: 'stats' };

/** What the animations are doing right now. Components read this next to `room.game`. */
export interface Fx {
  dice: { n: number; d: [number, number]; rolling: boolean };
  pos: Record<string, number>; // where players on the move will arrive; falls back to player.pos
  walk: { id: number; p: string; path: number[]; how: 'walk' | 'back' | 'lift' } | null;
  mood: Record<string, Mood | 'talk'>; // faces, for a moment
  floats: { id: number; p: string; amount: number }[]; // +200 / -50 above a player
  card: { id: number; p: string; deck: DeckId; card: CardDef } | null;
  lit: number | null; // tile that was just bought
}

export type Tab = 'players' | 'rules' | 'property' | 'deals' | 'chat';

interface Store {
  conn: 'connecting' | 'open' | 'lost';
  me: string;
  name: string;
  lang: Lang;
  path: string; // '/' or '/12345'
  rooms: RoomSummary[] | null;
  room: RoomSnapshot | null;
  board: Board | null;
  fx: Fx;
  modal: ModalState | null;
  tile: number | null; // open title deed
  spot: string | null; // the player whose property is lit (Spotlight.tsx)
  wide: boolean; // board only
  tab: Tab | null; // phones: the sheet that is open
  toasts: { id: number; text: LocalText }[];
  shows: Partial<Record<'text' | 'picture' | 'sound', Show>>; // from /admin: one of each at a time
  shelf: { sort: BuildSort; find: string; total: number; builds: BuildInfo[] } | null; // published builds, as last asked for
  best: BuildInfo[]; // the most popular ones, for the home page
  opened: { info: BuildInfo; build: Build } | null;
  published: BuildInfo | null; // what this player has just put up
}

// Where the browser forbids storage or it is full, things are remembered until the page is closed.
const memory = new Map<string, string>();
export function read(key: string) {
  try { return memory.get(key) ?? localStorage.getItem(`kv.${key}`); } catch { return memory.get(key) ?? null; }
}
export function save(key: string, value: string) {
  try { localStorage.setItem(`kv.${key}`, value); memory.delete(key); } catch { memory.set(key, value); }
}

/** On the way to an AI and back. Phones often load the page anew after a look at another app: then the window is there as it was left. */
const errand = (): ModalState | null => { try { return JSON.parse(sessionStorage.getItem('kv.ai')!); } catch { return null; } };
export function keepErrand(modal: ModalState) {
  try { sessionStorage.setItem('kv.ai', JSON.stringify(modal)); } catch { /* no space for it: then one opens it again */ }
  return () => { try { sessionStorage.removeItem('kv.ai'); } catch { /* not allowed */ } };
}

const idleFx: Fx = { dice: { n: 0, d: [3, 5], rolling: false }, pos: {}, walk: null, mood: {}, floats: [], card: null, lit: null };

export const useStore = create<Store>(() => ({
  conn: 'connecting',
  me: '',
  name: read('name') ?? '',
  lang: (read('lang') as Lang) ?? (navigator.language.startsWith('ka') ? 'ka' : 'en'),
  path: location.pathname,
  rooms: null,
  room: null,
  board: null,
  fx: idleFx,
  modal: errand(),
  tile: null,
  spot: null,
  wide: false,
  tab: null,
  toasts: [],
  shows: {},
  shelf: null,
  best: [],
  opened: null,
  published: null,
}));

const { getState: get, setState: set } = useStore;

// ---------------------------------------------------------------- language and money

/** const L = useL(); L('Roll', 'გააგორე') */
export function useL() {
  const lang = useStore((s) => s.lang);
  return (en: string, ka: string) => (lang === 'ka' ? ka : en);
}
/** const T = useT(); T(tile.name) */
export function useT() {
  const lang = useStore((s) => s.lang);
  return (text: LocalText) => pick(text, lang);
}
export const pick = (text: LocalText, lang: Lang) => (lang === 'ka' && text.ka ? text.ka : text.en);
/** const N = useName(); N(player). Bots are called something in the viewer's language. */
export function useName() {
  const T = useT();
  return (p: { name: string; isBot: boolean }) => (p.isBot ? T(BOT_NAMES.find((n) => n.en === p.name) ?? { en: p.name }) : p.name);
}
export const setLang = (lang: Lang) => { save('lang', lang); set({ lang }); };

export const formatMoney = (amount: number, currency: Currency) => {
  const n = Math.abs(Math.round(amount)).toLocaleString('en-US').replaceAll(',', currency === 'GEL' ? ' ' : ',');
  const sign = amount < 0 ? '−' : '';
  return currency === 'GEL' ? `${sign}${n}₾` : `${sign}$${n}`;
};
/** const M = useMoney(); M(1500) -> "$1,500" or "1 500₾". `own`: the currency of something that is not on the table. */
export function useMoney(own?: Currency) {
  const currency = useStore((s) => s.room?.settings.currency ?? 'USD');
  return (amount: number) => formatMoney(amount, own ?? currency);
}

// ---------------------------------------------------------------- game helpers

/** The running game as shared/queries.ts wants it, or null in the lobby. */
export function useGame(): Game | null {
  const board = useStore((s) => s.board);
  const settings = useStore((s) => s.room?.settings);
  const state = useStore((s) => s.room?.game);
  return board && settings && state ? { board, settings, state } : null;
}
export const useIsHost = () => useStore((s) => !!s.room && s.room.host === s.me);
export const useMySeat = () => useStore((s) => s.room?.seats.find((x) => x.id === s.me) ?? null);

export const openModal = (modal: ModalState | null) => set({ modal });
export const openTile = (tile: number | null) => set({ tile });

let toastId = 0;
export function toast(en: string, ka: string) {
  const id = ++toastId;
  set((s) => ({ toasts: [...s.toasts.slice(-2), { id, text: { en, ka } }] }));
  setTimeout(() => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), 3200);
}

function putOn(show: Show) {
  if (show.kind === 'stop') set({ shows: {} });
  else if (show.kind === 'sfx') sfx(show.name, 0, true);
  else set((s) => ({ shows: { ...s.shows, [show.kind === 'text' ? 'text' : show.kind === 'audio' ? 'sound' : 'picture']: show } }));
}
export const endShow = (id: number) => set((s) => ({ shows: Object.fromEntries(Object.entries(s.shows).filter(([, show]) => show.id !== id)) }));

// ---------------------------------------------------------------- connection

/** Kept per browser. Open the site with ?as=2 to get a second, separate player for testing. */
function secret() {
  const key = `secret${new URLSearchParams(location.search).get('as') ?? ''}`;
  if (!read(key)) save(key, Array.from(crypto.getRandomValues(new Uint8Array(18)), (b) => b.toString(16).padStart(2, '0')).join(''));
  return read(key)!;
}

let socket: WebSocket | null = null;
let ahead = 0; // how far the server's clock is ahead of this device
export const serverNow = () => Date.now() + ahead;
let retry = 0;

export function connect() {
  socket = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
  socket.onopen = () => {
    retry = 0;
    send({ t: 'hello', secret: secret() });
  };
  socket.onmessage = (event) => receive(JSON.parse(event.data) as ServerMsg);
  socket.onclose = () => {
    next = null;
    set({ conn: 'lost' });
    setTimeout(connect, Math.min(8000, 500 * 2 ** retry++));
  };
}

export const send = (msg: ClientMsg) => {
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(msg));
};
export const act = (action: GameAction) => send({ t: 'act', action });
/** For what must not get lost. False, with a word about it, while the connection is down. */
export function isOnline() {
  if (get().conn === 'open') return true;
  toast('No connection right now. Try again in a moment.', 'კავშირი ახლა არ არის. ცოტა ხანში ისევ სცადე.');
  return false;
}

export const codeIn = (path: string) => /^\/(\d{5})\/?$/.exec(path)?.[1];

export const linkTo = (build: string) => `${location.origin}/b/${build}`;
/** The published build that a link leads to. */
export const buildIn = (link: string) => /\/b\/([a-z0-9-]+)/.exec(link)?.[1];

/** Asks the server for whatever the address bar points at. */
function enter() {
  const code = codeIn(get().path);
  if (code) return send({ t: 'join', code });
  const id = buildIn(get().path);
  if (id) { // it opens above the home page
    history.replaceState(null, '', `/${location.search}`);
    set({ path: '/', modal: { kind: 'builds', id } });
  }
  send({ t: 'rooms' });
}

/** The rules of a build. Whether strangers may come in is not one of them: that is up to each room. */
export const rulesOf = ({ isPrivate, ...rules }: GameSettings) => rules;

let next: ModalState | null = null; // opens as soon as the new room is there
/** Makes a room, with a published build or with this board in it, and opens something there. */
export function createRoom(what: { build?: string } | Build | Record<string, never> = {}, open: ModalState | null = null) {
  if (!isOnline()) return;
  next = open;
  set({ modal: null });
  send({ t: 'create', ...what });
}

export function go(path: string) {
  if (path !== location.pathname) history.pushState(null, '', path + location.search);
  if (get().room && !codeIn(path)) send({ t: 'leave' });
  set({ path, modal: null, tile: null, ...(codeIn(path) ? {} : { room: null, board: null }) });
  enter();
}
window.addEventListener('popstate', () => {
  const { room, me, path } = get();
  // Leaving a running game means going bankrupt: the back button alone must not do that.
  if (room?.phase === 'playing' && room.seats.some((s) => s.id === me)) {
    history.pushState(null, '', path + location.search);
    toast('To quit the game, use Leave', 'თამაშიდან გასასვლელად დააჭირე „გასვლას“');
  } else {
    go(location.pathname);
  }
});

const ERRORS: Record<ErrorCode, LocalText> = {
  noRoom: { en: 'No room with that code', ka: 'ასეთი კოდით ოთახი არ არსებობს' },
  full: { en: 'The room is full', ka: 'ოთახი სავსეა' },
  started: { en: 'The game has already started. You can watch.', ka: 'თამაში უკვე დაწყებულია. შეგიძლია, უყურო.' },
  notHost: { en: 'Only the host can do that', ka: 'ეს მხოლოდ მასპინძელს შეუძლია' },
  badName: { en: 'Pick a name first', ka: 'ჯერ სახელი აირჩიე' },
  taken: { en: 'Someone already took that one', ka: 'ეს უკვე დაკავებულია' },
  needPlayers: { en: 'You need at least 2 players', ka: 'მინიმუმ 2 მოთამაშეა საჭირო' },
  badRecipe: { en: 'This board cannot be used', ka: 'ამ დაფით თამაში ვერ მოხერხდება' },
  notSeated: { en: 'Take a seat first', ka: 'ჯერ თამაშში ჩაჯექი' },
  tooFast: { en: 'Slow down a little', ka: 'ცოტა ნელა' },
  illegal: { en: 'That move is not possible now', ka: 'ეს სვლა ახლა შეუძლებელია' },
  noBuild: { en: 'This build is no longer there', ka: 'ეს დაფა აღარ არსებობს' },
  noShelf: { en: 'The builds cannot be reached right now. Try again in a minute.', ka: 'დაფებს ახლა ვერ ვუკავშირდებით. ერთ წუთში ისევ სცადე.' },
  tooBig: { en: 'Too many large pictures. Replace a few with flags or drawings.', ka: 'ატვირთული სურათები ძალიან ბევრია. რამდენიმე მათგანი დროშით ან ნახატით შეცვალე.' },
  tooMany: { en: 'You have 30 builds here already. Delete one first.', ka: 'უკვე 30 დაფა გაქვს გამოქვეყნებული. ჯერ ერთი წაშალე.' },
};

function setRoom(room: RoomSnapshot) {
  const old = get().room;
  const same = old?.recipe === room.recipe && old.settings.row === room.settings.row;
  set({ room, board: same ? get().board : buildBoard(room.recipe, room.settings.row) });
}

function receive(msg: ServerMsg) {
  const { room } = get();
  if (msg.t === 'hello') {
    ahead = msg.now - Date.now();
    set({ me: msg.you, conn: 'open' });
    enter();
  } else if (msg.t === 'rooms') {
    set({ rooms: msg.rooms });
  } else if (msg.t === 'room') {
    resetPlayback();
    const { modal } = get();
    // Back after a sleep, and others play here by now: a deal with somebody who is gone cannot be shown.
    if ((modal?.kind === 'trade' || modal?.kind === 'viewTrade') && String(room?.game?.order) !== String(msg.room.game?.order)) set({ modal: null });
    set({ fx: idleFx, tile: null, shows: {} });
    setRoom(msg.room);
    if (next) set({ modal: next });
    next = null;
    if (codeIn(get().path) !== msg.room.code) {
      history.pushState(null, '', `/${msg.room.code}${location.search}`);
      set({ path: `/${msg.room.code}` });
    }
  } else if (msg.t === 'patch' && room) {
    if (msg.patch.phase === 'lobby') { resetPlayback(); set({ fx: idleFx, tile: null, modal: null }); }
    if (msg.patch.phase === 'playing') { // it begins behind whatever is open
      const kind = get().modal?.kind;
      if (kind === 'maps' || kind === 'builds') set({ modal: null });
      else if (kind) toast('The game has started', 'თამაში დაიწყო');
    }
    setRoom({ ...room, ...msg.patch });
  } else if (msg.t === 'game') {
    pushUpdate(msg.game, msg.events);
  } else if (msg.t === 'show' && room) {
    putOn(msg.show);
  } else if (msg.t === 'chat' && room) {
    set({ room: { ...room, chat: [...room.chat.slice(-99), msg.msg] } });
    feel(msg.msg.p, 'talk', 1500);
  } else if (msg.t === 'left') {
    if (msg.why === 'kicked') toast('The host removed you from the room', 'მასპინძელმა ოთახიდან გაგაგდო');
    resetPlayback();
    set({ room: null, board: null, path: '/', modal: null, tile: null, fx: idleFx });
    history.replaceState(null, '', `/${location.search}`);
    send({ t: 'rooms' });
  } else if (msg.t === 'builds') {
    const { sort, find, from, total, builds } = msg;
    const { shelf } = get();
    if (!from) set({ shelf: { sort, find, total, builds }, ...(sort === 'top' && !find && { best: builds.slice(0, 3) }) });
    else if (shelf?.sort === sort && shelf.find === find) { // the next page, which may repeat some if the order has changed since the last one
      set({ shelf: { sort, find, total, builds: [...shelf.builds.filter((b) => !builds.some((x) => x.id === b.id)), ...builds] } });
    }
  } else if (msg.t === 'build') {
    set({ opened: { info: msg.info, build: msg.build } });
  } else if (msg.t === 'info') {
    const { shelf, best, opened } = get();
    const renew = (list: BuildInfo[]) => list.map((b) => (b.id === msg.info.id ? msg.info : b));
    set({
      shelf: shelf && { ...shelf, builds: renew(shelf.builds) },
      best: renew(best),
      opened: opened?.info.id === msg.info.id ? { ...opened, info: msg.info } : opened,
    });
  } else if (msg.t === 'published') {
    set({ published: msg.info, opened: null, shelf: null, best: get().best.map((b) => (b.id === msg.info.id ? msg.info : b)) });
  } else if (msg.t === 'unpublished') {
    toast('Deleted', 'წაშლილია');
    set({ opened: null, modal: { kind: 'builds' } });
  } else if (msg.t === 'error') {
    next = null;
    toast(ERRORS[msg.code].en, ERRORS[msg.code].ka!);
    if (msg.code === 'noBuild' && get().modal?.kind === 'builds') set({ modal: { kind: 'builds' } });
    if (msg.code === 'noShelf') { // whoever followed a link may have woken up the server and its database
      const { modal } = get();
      if (modal?.kind === 'builds' && modal.id) setTimeout(() => { if (get().modal === modal && get().opened?.info.id !== modal.id) send({ t: 'build', id: modal.id! }); }, 4000);
    }
    if (msg.code === 'noRoom') {
      const { modal } = get();
      history.replaceState(null, '', `/${location.search}`); // replaced, or the back button would end up here again
      go('/');
      if (modal?.kind === 'ai') set({ modal }); // the answer of the AI is still to come, and it needs no room
    }
  }
}

/** Shows a new state (called by the playback once the animations are done). */
export function commit(game: GameState) {
  const { room } = get();
  if (room) set({ room: { ...room, game } });
}
