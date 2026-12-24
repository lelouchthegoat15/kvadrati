// WebSocket messages, JSON encoded, on /ws.
import type {
  BoardRecipe, ColorId, GameAction, GameSettings, GameState, ImageRef, LocalText, LogItem, Seat, TokenId,
} from './types.ts';

export type ClientMsg =
  | { t: 'hello'; secret: string } // random string kept in the browser; the server derives the public id from it
  | { t: 'rooms' } // send me the public list, and keep me posted until I join a room
  | { t: 'create'; settings?: Partial<GameSettings>; recipe?: BoardRecipe }
  | { t: 'join'; code: string } // enter the room (watching); sit down to play
  | { t: 'sit'; name: string; token?: TokenId; color: ColorId } // omit token for automatic face assignment
  | { t: 'leave' }
  | { t: 'settings'; patch: Partial<GameSettings> } // host, lobby
  | { t: 'recipe'; recipe: BoardRecipe } // host, lobby
  | { t: 'addBot' } // host, lobby
  | { t: 'kick'; player: string } // host
  | { t: 'start' } // host
  | { t: 'again' } // host, when the game is over: back to the lobby with everyone
  | { t: 'act'; action: GameAction }
  | { t: 'back' } // take over from the autopilot
  | { t: 'chat'; text: string }
  | { t: 'quick'; id: string }; // quick phrase, see shared/phrases.ts

export interface ChatMsg { id: number; at: number; p: string; name: string; color: ColorId; text?: string; quick?: string }

export interface RoomSummary {
  code: string;
  map: LocalText;
  mapImage: ImageRef;
  region: BoardRecipe['region'];
  players: { name: string; color: ColorId; token: TokenId }[];
  settings: GameSettings;
  phase: RoomPhase;
}

export type RoomPhase = 'lobby' | 'playing' | 'over';

export interface RoomSnapshot {
  code: string;
  host: string;
  phase: RoomPhase;
  seats: Seat[];
  watchers: number;
  settings: GameSettings;
  recipe: BoardRecipe;
  game: GameState | null;
  log: LogItem[];
  chat: ChatMsg[];
}

export type ErrorCode =
  | 'noRoom' | 'full' | 'started' | 'notHost' | 'badName' | 'taken' | 'needPlayers' | 'badRecipe'
  | 'notSeated' | 'tooFast' | 'illegal';

export type ServerMsg =
  | { t: 'hello'; you: string; now: number } // now = server clock, for the timers
  | { t: 'rooms'; rooms: RoomSummary[] }
  | { t: 'room'; room: RoomSnapshot } // everything, once after create/join
  | { t: 'patch'; patch: Partial<RoomSnapshot> } // only the changed keys (never `game` or `log` while playing)
  | { t: 'game'; game: GameState; events: LogItem[] } // new state plus what happened on the way to it
  | { t: 'chat'; msg: ChatMsg }
  | { t: 'left'; why: 'kicked' | 'left' }
  | { t: 'error'; code: ErrorCode };
