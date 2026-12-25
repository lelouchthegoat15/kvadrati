// Turns raw socket text into a typed message, or null when it is anything else.
import type { ClientMsg } from '../shared/protocol.ts';
import { PLAYER_COLORS, TOKEN_IDS } from '../shared/types.ts';
import type { BoardRecipe, ColorId, GameAction, GameSettings, TokenId, TradeSide } from '../shared/types.ts';
import { cleanSettings, cleanString, isObject } from '../shared/validate.ts';

const isIndex = (x: unknown): x is number => Number.isInteger(x) && (x as number) >= 0 && (x as number) < 100;
const isAmount = (x: unknown): x is number => Number.isInteger(x) && (x as number) >= 0 && (x as number) <= 10_000_000;
const isId = (x: unknown): x is string => typeof x === 'string' && x.length > 0 && x.length <= 80;
const isBuildId = (x: unknown): x is string => typeof x === 'string' && /^[a-z0-9-]{3,30}$/.test(x);

function side(x: unknown): TradeSide | null {
  if (!isObject(x) || !isAmount(x.cash) || !isAmount(x.freeCards) || !Array.isArray(x.tiles)) return null;
  if (x.tiles.length > 100 || !x.tiles.every(isIndex)) return null;
  return { cash: x.cash, freeCards: x.freeCards, tiles: [...new Set(x.tiles)] };
}

function cleanAction(x: unknown): GameAction | null {
  if (!isObject(x)) return null;
  switch (x.type) {
    case 'roll': case 'payLift': case 'useFreeCard': case 'buy': case 'pass': case 'passAuction':
    case 'grantTime': case 'endTurn': case 'bankrupt':
      return { type: x.type };
    case 'bid':
      return isAmount(x.amount) ? { type: 'bid', amount: x.amount } : null;
    case 'build': case 'unbuild': case 'mortgage': case 'redeem': case 'sell':
      return isIndex(x.tile) ? { type: x.type, tile: x.tile } : null;
    case 'look': case 'accept': case 'decline':
      return isId(x.trade) ? { type: x.type, trade: x.trade } : null;
    case 'offer': {
      const give = side(x.give);
      const want = side(x.want);
      if (!isId(x.to) || !give || !want) return null;
      const offer = { type: 'offer' as const, to: x.to, give, want, note: cleanString(x.note, 120) };
      return isId(x.replaces) ? { ...offer, replaces: x.replaces } : offer;
    }
    default:
      return null;
  }
}

/** Pictures make a message long, but nobody's board has this many parts. Taken apart, such a text would only fill the memory. */
const MAX_PARTS = 50_000;
function isShredded(raw: string) {
  let parts = 0;
  for (let i = 0; i < raw.length; i++) {
    const c = raw.charCodeAt(i);
    if (c === 44 || c === 91 || c === 123) parts++; // , [ {
  }
  return parts > MAX_PARTS;
}

/** Recipes, and the settings of a build, are passed on as they are: they are cleaned before use. */
export function parseMessage(raw: string): ClientMsg | null {
  if (isShredded(raw)) return null;
  let x: unknown;
  try {
    x = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isObject(x)) return null;
  switch (x.t) {
    case 'rooms': case 'leave': case 'addBot': case 'start': case 'again': case 'back':
      return { t: x.t };
    case 'hello':
      return typeof x.secret === 'string' && x.secret.length >= 16 && x.secret.length <= 200
        ? { t: 'hello', secret: x.secret } : null;
    case 'create': {
      const recipe = x.recipe as BoardRecipe | undefined;
      return { t: 'create', settings: cleanSettings(x.settings), ...(recipe != null && { recipe }), ...(isBuildId(x.build) && { build: x.build }) };
    }
    case 'join':
      return typeof x.code === 'string' ? { t: 'join', code: x.code.slice(0, 10) } : null;
    case 'sit':
      return typeof x.name === 'string' && (x.token === undefined || TOKEN_IDS.includes(x.token as TokenId))
        && typeof x.color === 'string' && Object.hasOwn(PLAYER_COLORS, x.color)
        ? { t: 'sit', name: x.name, token: x.token as TokenId | undefined, color: x.color as ColorId } : null;
    case 'settings':
      return { t: 'settings', patch: cleanSettings(x.patch) };
    case 'recipe':
      return { t: 'recipe', recipe: x.recipe as BoardRecipe };
    case 'kick':
      return isId(x.player) ? { t: 'kick', player: x.player } : null;
    case 'act': {
      const action = cleanAction(x.action);
      return action && { t: 'act', action };
    }
    case 'chat':
      return typeof x.text === 'string' ? { t: 'chat', text: x.text } : null;
    case 'quick':
      return isId(x.id) ? { t: 'quick', id: x.id } : null;
    case 'builds':
      return (x.sort === 'top' || x.sort === 'new' || x.sort === 'mine') && typeof x.find === 'string' && isAmount(x.from)
        ? { t: 'builds', sort: x.sort, find: x.find.slice(0, 60), from: x.from } : null;
    case 'load': case 'build': case 'unpublish': case 'report':
      return isBuildId(x.id) ? { t: x.t, id: x.id } : null;
    case 'like':
      return isBuildId(x.id) ? { t: 'like', id: x.id, on: x.on === true } : null;
    case 'publish':
      return typeof x.name === 'string' && typeof x.note === 'string' && (x.replaces === undefined || isBuildId(x.replaces))
        ? { t: 'publish', name: x.name, note: x.note, settings: x.settings as GameSettings, recipe: x.recipe as BoardRecipe, replaces: x.replaces } : null;
    default:
      return null;
  }
}
