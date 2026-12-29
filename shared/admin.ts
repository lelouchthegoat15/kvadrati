// What the owner of the site can do from /admin: step into a running game, and put something on everybody's screen.
import type { ColorId, Currency, LocalText, TokenId } from './types.ts';
import { cleanString, isObject } from './validate.ts';

export type AdminChange =
  | { type: 'cash'; player: string; amount: number } // negative takes, at most what is there
  | { type: 'owner'; tile: number; player: string | null } // null = back to the bank
  | { type: 'level'; tile: number; level: number }
  | { type: 'lift'; player: string; stuck: boolean };

export type ShowWhat =
  | { kind: 'text'; text: string; seconds: number }
  | { kind: 'image'; src: string; seconds: number }
  | { kind: 'youtube'; video: string; seconds: number }
  | { kind: 'video'; src: string } // until its end, like audio
  | { kind: 'audio'; src: string }
  | { kind: 'sfx'; name: (typeof BOARD_SOUNDS)[number] }
  | { kind: 'stop' };
export type Show = ShowWhat & { id: number };

/** Sounds of the game that are fun out of place. */
export const BOARD_SOUNDS = ['win', 'bankrupt', 'cash', 'auction', 'stuck', 'phone', 'holiday', 'dice', 'decline', 'turn'] as const;

export interface AdminRoom {
  code: string;
  map: LocalText;
  phase: 'lobby' | 'playing' | 'over';
  currency: Currency;
  players: { id: string; name: string; color: ColorId; token: TokenId; cash: number | null; stuck: boolean; out: boolean }[];
  tiles: { index: number; name: LocalText; color: string | null; owner: string | null; level: number; canBuild: boolean }[];
}
export interface AdminMedia { id: string; name: string; type: string }
export interface AdminView { rooms: AdminRoom[]; media: AdminMedia[] }

/** What may be uploaded. Nothing that can carry a script, such as SVG. */
export const MEDIA_TYPES = [
  'image/png', 'image/jpeg', 'image/gif', 'image/webp', 'audio/mpeg', 'audio/mp4', 'audio/x-m4a', 'audio/ogg', 'audio/wav', 'video/mp4', 'video/webm',
];
export const MAX_MEDIA = 20 * 1024 * 1024;

const isId = (x: unknown): x is string => typeof x === 'string' && x.length > 0 && x.length <= 80;
const isWhole = (x: unknown, min: number, max: number): x is number => Number.isInteger(x) && (x as number) >= min && (x as number) <= max;

export function cleanChange(x: unknown): AdminChange | null {
  if (!isObject(x)) return null;
  const { type, player, tile, amount, level, stuck } = x;
  if (type === 'cash' && isId(player) && isWhole(amount, -1_000_000, 1_000_000)) return { type, player, amount };
  if (type === 'owner' && isWhole(tile, 0, 99) && (player === null || isId(player))) return { type, tile, player };
  if (type === 'level' && isWhole(tile, 0, 99) && isWhole(level, 0, 5)) return { type, tile, level };
  if (type === 'lift' && isId(player) && typeof stuck === 'boolean') return { type, player, stuck };
  return null;
}

/** An uploaded file, or anything on the web behind https. */
function source(x: unknown): string | null {
  if (typeof x !== 'string' || x.length > 2000) return null;
  if (/^\/media\/[a-f0-9-]{36}$/.test(x)) return x;
  return URL.canParse(x) && new URL(x).protocol === 'https:' ? new URL(x).href : null;
}

export function cleanShow(x: unknown): ShowWhat | null {
  if (!isObject(x)) return null;
  const { kind } = x;
  const seconds = isWhole(x.seconds, 1, 600) ? x.seconds : 8;
  const src = source(x.src);
  const text = cleanString(x.text, 200);
  const name = BOARD_SOUNDS.find((s) => s === x.name);
  if (kind === 'stop') return { kind };
  if (kind === 'text' && text) return { kind, text, seconds };
  if (kind === 'image' && src) return { kind, src, seconds };
  if ((kind === 'video' || kind === 'audio') && src) return { kind, src };
  if (kind === 'youtube' && typeof x.video === 'string' && /^[\w-]{11}$/.test(x.video)) return { kind, video: x.video, seconds };
  if (kind === 'sfx' && name) return { kind, name };
  return null;
}
