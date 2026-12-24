// One store for everything the UI shows, plus the WebSocket connection.
import { create } from 'zustand';
import { buildBoard } from '../../shared/board.ts';
import { BOT_NAMES } from '../../shared/phrases.ts';
import type { ClientMsg, ErrorCode, RoomSnapshot, RoomSummary, ServerMsg } from '../../shared/protocol.ts';
import type {
  Board, BoardRecipe, CardDef, Currency, DeckId, Game, GameAction, GameState, Lang, LocalText, Trade,
} from '../../shared/types.ts';
import { feel, pushUpdate, resetPlayback } from './playback.ts';
import type { Mood } from './ui/faces.ts';

export type ModalState =
  | { kind: 'trade'; to?: string; counter?: Trade } // counter = answer an existing offer with changes
  | { kind: 'viewTrade'; trade: Trade; sure?: boolean } // a copy, the offer itself may be gone. sure = accepting it needs a second thought
  | { kind: 'maps' }
  | { kind: 'studio'; recipe?: BoardRecipe; currency?: Currency } // starts from the board on the table, or from this one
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
  wide: boolean; // board only
  tab: Tab | null; // phones: the sheet that is open
  toasts: { id: number; text: LocalText }[];
}

// Where the browser forbids storage or it is full, things are remembered until the page is closed.
const memory = new Map<string, string>();
export function read(key: string) {
  try { return memory.get(key) ?? localStorage.getItem(`kv.${key}`); } catch { return memory.get(key) ?? null; }
}
export function save(key: string, value: string) {
  try { localStorage.setItem(`kv.${key}`, value); memory.delete(key); } catch { memory.set(key, value); }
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
  modal: null,
  tile: null,
  wide: false,
  tab: null,
  toasts: [],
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
/** const M = useMoney(); M(1500) -> "$1,500" or "1 500₾" */
export function useMoney() {
  const currency = useStore((s) => s.room?.settings.currency ?? 'USD');
  return (amount: number) => formatMoney(amount, currency);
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
    set({ conn: 'lost' });
    setTimeout(connect, Math.min(8000, 500 * 2 ** retry++));
  };
}

export const send = (msg: ClientMsg) => {
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(msg));
};
export const act = (action: GameAction) => send({ t: 'act', action });

export const codeIn = (path: string) => /^\/(\d{5})\/?$/.exec(path)?.[1];

/** Asks the server for whatever the address bar points at. */
function enter() {
  const code = codeIn(get().path);
  if (code) send({ t: 'join', code });
  else send({ t: 'rooms' });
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
    set({ fx: idleFx, tile: null });
    setRoom(msg.room);
    if (codeIn(get().path) !== msg.room.code) {
      history.pushState(null, '', `/${msg.room.code}${location.search}`);
      set({ path: `/${msg.room.code}` });
    }
  } else if (msg.t === 'patch' && room) {
    if (msg.patch.phase === 'lobby') { resetPlayback(); set({ fx: idleFx, tile: null, modal: null }); }
    setRoom({ ...room, ...msg.patch });
  } else if (msg.t === 'game') {
    pushUpdate(msg.game, msg.events);
  } else if (msg.t === 'chat' && room) {
    set({ room: { ...room, chat: [...room.chat.slice(-99), msg.msg] } });
    feel(msg.msg.p, 'talk', 1500);
  } else if (msg.t === 'left') {
    if (msg.why === 'kicked') toast('The host removed you from the room', 'მასპინძელმა ოთახიდან გაგაგდო');
    resetPlayback();
    set({ room: null, board: null, path: '/', modal: null, tile: null, fx: idleFx });
    history.replaceState(null, '', `/${location.search}`);
    send({ t: 'rooms' });
  } else if (msg.t === 'error') {
    toast(ERRORS[msg.code].en, ERRORS[msg.code].ka!);
    if (msg.code === 'noRoom') {
      history.replaceState(null, '', `/${location.search}`); // replaced, or the back button would end up here again
      go('/');
    }
  }
}

/** Shows a new state (called by the playback once the animations are done). */
export function commit(game: GameState) {
  const { room } = get();
  if (room) set({ room: { ...room, game } });
}
