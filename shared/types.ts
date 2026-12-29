// The contract between engine, server and client. Everything here is plain JSON.
import type { AdminChange } from './admin.ts';

export type Lang = 'en' | 'ka';
export interface LocalText { en: string; ka?: string }

export type ImageRef =
  | { type: 'flag'; code: string } // public/flags/{code}.svg, ISO 3166-1 alpha-2, lowercase
  | { type: 'art'; id: string } // built-in illustration, see client/src/art
  | { type: 'upload'; data: string } // square data: URL made by the Studio, at most MAX_IMAGE_CHARS
  | { type: 'emoji'; char: string };

export const MAX_IMAGE_CHARS = 60_000;
export const MAX_PLAYERS = 12;

// ---------------------------------------------------------------- players

export const TOKEN_IDS = [
  'pigeon', 'cat', 'dog', 'ac', 'dish', 'cone', 'scooter', 'washer',
  'chair', 'cart', 'drill', 'router', 'cactus', 'tv', 'umbrella', 'key',
] as const;
export type TokenId = (typeof TOKEN_IDS)[number];

export const PLAYER_COLORS = {
  red: '#f0473e',
  orange: '#ff8a24',
  yellow: '#ffd53d',
  lime: '#a6dd34',
  green: '#27b35f',
  aqua: '#2fd6c3',
  sky: '#4cb8ff',
  blue: '#3f63f2',
  violet: '#9a62f5',
  pink: '#ff74bd',
  brown: '#a8693c',
  white: '#f2f4ee',
} as const;
export type ColorId = keyof typeof PLAYER_COLORS;

/** Someone with a seat in the room. */
export interface Seat {
  id: string;
  name: string;
  token: TokenId;
  color: ColorId;
  isBot: boolean;
  connected: boolean;
}

// ---------------------------------------------------------------- settings

export type Currency = 'GEL' | 'USD';

export interface GameSettings {
  maxPlayers: number; // 2..12
  isPrivate: boolean; // reachable by code/link only
  allowBots: boolean;
  currency: Currency;
  row: number; // 8..17 squares in a row of the board, corners included
  startingCash: number; // 500..5000
  salary: number; // 0..1000, for passing Payday; landing on it exactly pays 1.5x
  turnSeconds: number; // 0 = no limit
  maxRounds: number; // 0 = until one player is left, otherwise richest wins
  doubleRent: boolean; // x2 base rent on a full set
  holidayCash: boolean; // taxes and fees pile up on Day off
  auction: boolean;
  noRentInLift: boolean; // stuck players collect no rent
  mortgage: boolean;
  evenBuild: boolean;
  randomOrder: boolean;
  notices: boolean; // every 4th round a notice changes the rules for one round
}

export const DEFAULT_SETTINGS: GameSettings = {
  maxPlayers: 12,
  isPrivate: false,
  allowBots: true,
  currency: 'USD',
  row: 12,
  startingCash: 1500,
  salary: 200,
  turnSeconds: 90,
  maxRounds: 0,
  doubleRent: true,
  holidayCash: true,
  auction: true,
  noRentInLift: false,
  mortgage: true,
  evenBuild: true,
  randomOrder: true,
  notices: true,
};

// ---------------------------------------------------------------- board recipe (Studio edits this, templates store it)

export interface CityDef {
  id: string;
  name: LocalText;
  note?: LocalText; // one dry line on the title deed
  price?: number; // unset = priced by its position on the board
  rents?: (number | null)[]; // [bare, 1, 2, 3, 4 floors, tower]; null or unset = derived from the price
}
export interface GroupDef { id: string; name: LocalText; color: string; image: ImageRef; cities: CityDef[] }
export interface PlaceDef { id: string; name: LocalText; note?: LocalText; image?: ImageRef; price?: number }
export interface TaxDef { id: string; name: LocalText; note?: LocalText; mode: 'flat' | 'percent'; amount: number }

export type CardEffect =
  | { kind: 'cash'; amount: number } // >0 the bank pays you, <0 you pay the bank
  | { kind: 'cashEach'; amount: number } // >0 every other player pays you, <0 you pay each of them
  | { kind: 'poorest'; amount: number } // you pay the player with the least cash
  | { kind: 'goto'; target: 'start' | 'holiday' | 'airport' | 'company' | 'random' } // walks forward
  | { kind: 'steps'; steps: number } // negative walks back
  | { kind: 'stuck' } // straight to the lift
  | { kind: 'freeCard' } // keep it: leaves the lift for free
  | { kind: 'repairs'; perFloor: number; perTower: number }
  | { kind: 'nothing' };

/** A card is a message on your phone: who sent it, what it says, what it does. */
export interface CardDef { id: string; from: LocalText; text: LocalText; effect: CardEffect }

export type DeckId = 'phone' | 'chat';
export type CornerId = 'start' | 'lift' | 'holiday' | 'goToLift';

export interface BoardRecipe {
  v: 1;
  id: string;
  name: LocalText;
  region: 'world' | 'georgia' | 'custom';
  image: ImageRef;
  groups: GroupDef[]; // cheapest first
  airports: PlaceDef[]; // or any other transport
  companies: PlaceDef[];
  taxes: TaxDef[];
  corners: Record<CornerId, { name: LocalText; image?: ImageRef }>;
  decks: Record<DeckId, { name: LocalText; cards: CardDef[] }>;
  levels: LocalText[]; // names of the 5 building levels
}

/** What a saved template holds. */
export interface Template { id: string; name: string; savedAt: number; settings: GameSettings; recipe: BoardRecipe }

// ---------------------------------------------------------------- built board

interface TileBase { index: number; id: string; name: LocalText; note?: LocalText; image?: ImageRef }
export type PropertyTile = TileBase & {
  kind: 'property'; group: string; price: number; rents: number[]; buildCost: number;
};
export type AirportTile = TileBase & { kind: 'airport'; price: number };
export type CompanyTile = TileBase & { kind: 'company'; price: number };
export type OwnableTile = PropertyTile | AirportTile | CompanyTile;
export type Tile =
  | OwnableTile
  | (TileBase & { kind: CornerId })
  | (TileBase & { kind: 'tax'; mode: 'flat' | 'percent'; amount: number })
  | (TileBase & { kind: 'card'; deck: DeckId });

export interface BoardGroup { id: string; name: LocalText; color: string; image: ImageRef; tiles: number[] }

export interface Board {
  side: number; // tiles per side, corners not counted
  tiles: Tile[];
  groups: Record<string, BoardGroup>;
  groupOrder: string[];
  airports: number[];
  companies: number[];
  corners: Record<CornerId, number>;
  decks: Record<DeckId, { name: LocalText; cards: CardDef[] }>;
  levels: LocalText[];
}

// ---------------------------------------------------------------- game state

export type Phase =
  | 'roll' // the current player rolls (or, when stuck: roll / pay / use a card)
  | 'buy' // standing on a free tile: buy or pass
  | 'auction'
  | 'end' // done moving: build, trade, then end the turn
  | 'over';

export interface PlayerStats {
  turns: number;
  laps: number;
  rentPaid: number;
  rentEarned: number;
  taxesPaid: number;
  bought: number;
  built: number;
  trades: number;
  timesStuck: number;
}

export interface PlayerState extends Seat {
  cash: number; // may be negative: then the player must raise money or go bankrupt
  pos: number;
  stuck: number | null; // null = free, otherwise failed attempts to get out of the lift (0..2)
  freeCards: number;
  skip: boolean; // on a day off: loses the next turn
  out: boolean;
  outRound: number | null;
  place: number | null; // final ranking, 1 = winner
  away: boolean; // autopilot is playing for them
  stats: PlayerStats;
}

export interface Holding { owner: string; level: number /* 0..5, 5 = tower */; mortgaged: boolean }

export interface TradeSide { cash: number; tiles: number[]; freeCards: number }
export interface Trade {
  id: string;
  from: string;
  to: string;
  give: TradeSide; // what `from` hands over
  want: TradeSide; // what `from` asks for
  note: string;
  at: number;
  replaces?: string; // the offer this one answers or updates
  seen?: boolean; // the receiver has opened it
}

export interface Auction { tile: number; bid: number; bidder: string | null; endsAt: number; passed: string[] }

export interface NoticeEffect {
  rent?: number; // multipliers
  airports?: number;
  companies?: number;
  salary?: number;
  build?: number;
  cashAll?: number; // everyone receives (or pays) this once
}

export interface GameState {
  phase: Phase;
  turn: string; // player id
  order: string[];
  round: number; // starts at 1
  turnNo: number;
  dice: [number, number] | null;
  doubles: number; // doubles rolled in a row this turn
  players: Record<string, PlayerState>;
  owned: Record<number, Holding>; // by tile index
  pot: number; // day-off jackpot
  auction: Auction | null;
  trades: Trade[];
  notice: string | null; // active notice id, see shared/notices.ts
  deadline: number | null; // when the current turn times out
  granted: number; // extra minutes given this turn
  history: { round: number; worth: Record<string, number> }[];
  visits: Record<number, number>;
  winner: string | null;
  startedAt: number;
  endedAt: number | null;
}

export interface Game { board: Board; settings: GameSettings; state: GameState }

export type GameAction =
  | { type: 'roll' }
  | { type: 'payLift' }
  | { type: 'useFreeCard' }
  | { type: 'buy' }
  | { type: 'pass' } // do not buy: auction, or nothing
  | { type: 'bid'; amount: number } // the new total bid
  | { type: 'passAuction' }
  | { type: 'build'; tile: number }
  | { type: 'unbuild'; tile: number }
  | { type: 'mortgage'; tile: number }
  | { type: 'redeem'; tile: number }
  | { type: 'sell'; tile: number } // back to the bank for half the price
  | { type: 'offer'; to: string; give: TradeSide; want: TradeSide; note: string; replaces?: string } // replaces = counter-offer
  | { type: 'look'; trade: string } // the receiver opens an offer for the first time
  | { type: 'accept'; trade: string }
  | { type: 'decline'; trade: string } // by either side
  | { type: 'grantTime' } // anyone but the current player gives them a minute
  | { type: 'endTurn' }
  | { type: 'bankrupt' };

// ---------------------------------------------------------------- events (drive the log, animations and sounds)

export type GameEvent =
  | { e: 'start'; random: boolean }
  | { e: 'round'; n: number }
  | { e: 'turn'; p: string }
  | { e: 'dice'; p: string; d: [number, number] }
  | { e: 'move'; p: string; path: number[]; how: 'walk' | 'back' | 'lift' } // path = tiles stepped on, last = destination
  | { e: 'salary'; p: string; amount: number }
  | { e: 'buy'; p: string; tile: number; price: number }
  | { e: 'auction'; tile: number }
  | { e: 'bid'; p: string; tile: number; amount: number }
  | { e: 'sold'; p: string; tile: number; price: number } // auction won
  | { e: 'unsold'; tile: number }
  | { e: 'rent'; p: string; to: string; tile: number; amount: number }
  | { e: 'noRent'; p: string; to: string; tile: number; why: 'mortgaged' | 'lift' | 'notice' }
  | { e: 'tax'; p: string; tile: number; amount: number }
  | { e: 'card'; p: string; deck: DeckId; card: CardDef }
  | { e: 'cash'; p: string; amount: number } // bank <-> player because of a card or a notice
  | { e: 'pay'; p: string; to: string; amount: number } // player -> player because of a card
  | { e: 'stuck'; p: string; why: 'tile' | 'card' | 'doubles' }
  | { e: 'stillStuck'; p: string; tries: number }
  | { e: 'free'; p: string; how: 'doubles' | 'paid' | 'card' | 'forced' }
  | { e: 'holiday'; p: string; pot: number }
  | { e: 'skip'; p: string }
  | { e: 'build'; p: string; tile: number; level: number; cost: number }
  | { e: 'unbuild'; p: string; tile: number; level: number; refund: number }
  | { e: 'mortgage'; p: string; tile: number; amount: number }
  | { e: 'redeem'; p: string; tile: number; amount: number }
  | { e: 'sell'; p: string; tile: number; amount: number }
  // Deals are copies from that moment: the log can show them long after they are gone.
  | { e: 'offer'; trade: Trade }
  | { e: 'look'; trade: Trade } // the receiver has opened it
  | { e: 'trade'; trade: Trade }
  | { e: 'decline'; p: string; trade: Trade } // p = the receiver who said no, or the sender who took it back
  | { e: 'lapsed'; trade: Trade } // no longer possible, or one of the two is out of the game
  | { e: 'notice'; id: string }
  | { e: 'noticeEnd' }
  | { e: 'grant'; p: string; to: string }
  | { e: 'away'; p: string }
  | { e: 'back'; p: string }
  | { e: 'bankrupt'; p: string; why: 'debt' | 'resigned' | 'left' }
  | { e: 'win'; p: string; why: 'last' | 'rounds' }
  | { e: 'admin'; change: AdminChange };

export interface LogItem { id: number; at: number; ev: GameEvent }
