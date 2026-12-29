// WebSocket messages, JSON encoded, on /ws.
import type { Show } from './admin.ts';
import type { Build, BuildInfo, BuildSort } from './builds.ts';
import type {
  BoardRecipe, ColorId, GameAction, GameSettings, GameState, ImageRef, LocalText, LogItem, Seat, TokenId,
} from './types.ts';

export type ClientMsg =
  | { t: 'hello'; secret: string } // random string kept in the browser; the server derives the public id from it
  | { t: 'rooms' } // send me the public list, and keep me posted until I join a room
  | { t: 'create'; settings?: Partial<GameSettings>; recipe?: BoardRecipe; build?: string } // build = a published one, by its id
  | { t: 'join'; code: string } // enter the room (watching); sit down to play
  | { t: 'sit'; name: string; token?: TokenId; color: ColorId } // omit token for automatic face assignment
  | { t: 'leave' }
  | { t: 'settings'; patch: Partial<GameSettings> } // host, lobby
  | { t: 'recipe'; recipe: BoardRecipe } // host, lobby
  | { t: 'load'; id: string } // host, lobby: a published build, board and rules
  | { t: 'addBot' } // host, lobby
  | { t: 'kick'; player: string } // host
  | { t: 'start' } // host
  | { t: 'again' } // host, when the game is over: back to the lobby with everyone
  | { t: 'act'; action: GameAction }
  | { t: 'back' } // take over from the autopilot
  | { t: 'chat'; text: string }
  | { t: 'quick'; id: string } // quick phrase, see shared/phrases.ts
  // published builds
  | { t: 'builds'; sort: BuildSort; find: string; from: number }
  | { t: 'build'; id: string }
  | { t: 'publish'; name: string; note: string; settings: GameSettings; recipe: BoardRecipe; replaces?: string } // name = the author's; replaces = an own one
  | { t: 'unpublish'; id: string }
  | { t: 'like'; id: string; on: boolean }
  | { t: 'report'; id: string };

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
  build: Pick<BuildInfo, 'id' | 'name' | 'by' | 'at'> | null; // the published build on the table
  game: GameState | null;
  log: LogItem[];
  chat: ChatMsg[];
}

export type ErrorCode =
  | 'noRoom' | 'full' | 'started' | 'notHost' | 'badName' | 'taken' | 'needPlayers' | 'badRecipe'
  | 'notSeated' | 'tooFast' | 'illegal' | 'noBuild' | 'noShelf' | 'tooBig' | 'tooMany';

export type ServerMsg =
  | { t: 'hello'; you: string; now: number } // now = server clock, for the timers
  | { t: 'rooms'; rooms: RoomSummary[] }
  | { t: 'room'; room: RoomSnapshot } // everything, once after create/join
  | { t: 'patch'; patch: Partial<RoomSnapshot> } // only the changed keys (never `game` or `log` while playing)
  | { t: 'game'; game: GameState; events: LogItem[] } // new state plus what happened on the way to it
  | { t: 'chat'; msg: ChatMsg }
  | { t: 'left'; why: 'kicked' | 'left' }
  | { t: 'show'; show: Show } // from /admin
  | { t: 'builds'; sort: BuildSort; find: string; from: number; total: number; builds: BuildInfo[] }
  | { t: 'build'; info: BuildInfo; build: Build }
  | { t: 'info'; info: BuildInfo } // after a like
  | { t: 'published'; info: BuildInfo }
  | { t: 'unpublished'; id: string }
  | { t: 'error'; code: ErrorCode };
