// Rebuilds untrusted settings and recipes (from the network, or a template file) field by field.
import { contentCount, MAX_CONTENT, MAX_ROW, MIN_ROW } from './board.ts';
import { MAX_IMAGE_CHARS, MAX_PLAYERS } from './types.ts';
import type {
  BoardRecipe, CardDef, CardEffect, CityDef, CornerId, DeckId, GameSettings, GroupDef, ImageRef, LocalText, PlaceDef,
  TaxDef,
} from './types.ts';

type Raw = Record<string, unknown>;

export const isObject = (x: unknown): x is Raw => typeof x === 'object' && x !== null && !Array.isArray(x);
const list = (x: unknown, max: number): Raw[] => (Array.isArray(x) ? x.slice(0, max).filter(isObject) : []);

const int = (x: unknown, min: number, max: number): number | undefined =>
  typeof x === 'number' && Number.isFinite(x) ? Math.min(max, Math.max(min, Math.round(x))) : undefined;

/** Single line, no control characters or halves of emojis (a database refuses them), at most `max` characters. */
export const cleanString = (x: unknown, max: number): string =>
  typeof x === 'string'
    ? Array.from(x.slice(0, max * 4).replace(/[\p{Cc}\p{Cs}\u2028\u2029\u202a-\u202e\u2066-\u2069]+/gu, ' ').trim())
      .slice(0, max).join('').trim()
    : '';

// ---------------------------------------------------------------- settings

export const NUMBERS = { maxPlayers: [2, MAX_PLAYERS], row: [MIN_ROW, MAX_ROW], startingCash: [500, 5000], salary: [0, 1000], maxRounds: [0, 200] } as const;
export const SWITCHES = [
  'isPrivate', 'allowBots', 'doubleRent', 'holidayCash', 'auction', 'noRentInLift', 'mortgage', 'evenBuild',
  'randomOrder', 'notices',
] as const;
export const TURN_SECONDS = [0, 30, 60, 90, 120, 180];

export function cleanSettings(input: unknown): Partial<GameSettings> {
  const out: Partial<GameSettings> = {};
  if (!isObject(input)) return out;
  for (const key of Object.keys(NUMBERS) as (keyof typeof NUMBERS)[]) {
    const [min, max] = NUMBERS[key];
    const n = int(input[key], min, max);
    if (n !== undefined) out[key] = n;
  }
  for (const key of SWITCHES) {
    const on = input[key];
    if (typeof on === 'boolean') out[key] = on;
  }
  if (TURN_SECONDS.includes(input.turnSeconds as number)) out.turnSeconds = input.turnSeconds as number;
  if (input.currency === 'GEL' || input.currency === 'USD') out.currency = input.currency;
  return out;
}

// ---------------------------------------------------------------- recipe

const NAME = 40;
const NOTE = 160;
const CARD_TEXT = 240;

function text(x: unknown, max: number): LocalText | undefined {
  if (!isObject(x)) return undefined;
  const en = cleanString(x.en, max);
  const ka = cleanString(x.ka, max);
  if (!en && !ka) return undefined;
  return ka ? { en: en || ka, ka } : { en };
}
const nameOf = (x: unknown): LocalText => text(x, NAME) ?? { en: '—' };

function image(x: unknown): ImageRef | undefined {
  if (!isObject(x)) return undefined;
  const { type, code, id, data, char } = x;
  if (type === 'flag' && typeof code === 'string' && /^[a-z]{2}(-[a-z]{2,4})?$/.test(code)) return { type, code };
  if (type === 'art' && typeof id === 'string' && /^[a-z][\w-]{0,39}$/i.test(id)) return { type, id };
  if (type === 'emoji' && typeof char === 'string' && char.length <= 16 && cleanString(char, 16)) {
    return { type, char: cleanString(char, 16) };
  }
  if (type === 'upload' && typeof data === 'string' && data.length <= MAX_IMAGE_CHARS
    && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(data)) return { type, data };
  return undefined;
}

/** Hands out ids: the given one when it is usable and new, otherwise a fresh one. */
function idPool(prefix: string) {
  const used = new Set<string>();
  return (x: unknown): string => {
    let id = typeof x === 'string' && /^[a-z0-9][\w-]{0,59}$/i.test(x) ? x : `${prefix}-1`;
    for (let n = 2; used.has(id); n++) id = `${prefix}-${n}`;
    used.add(id);
    return id;
  };
}
type Ids = ReturnType<typeof idPool>;

const price = (x: unknown) => int(x, 10, 2000);
/** Drops undefined keys, so that a clean recipe comes out equal to what went in. */
const compact = <T extends object>(x: T): T =>
  Object.fromEntries(Object.entries(x).filter(([, v]) => v !== undefined)) as T;

function city(x: Raw, ids: Ids): CityDef {
  const rents = Array.isArray(x.rents) && x.rents.length === 6 ? x.rents.map((r) => (r === null ? null : int(r, 0, 20_000))) : [];
  return compact({
    id: ids(x.id), name: nameOf(x.name), note: text(x.note, NOTE), price: price(x.price),
    rents: rents.some((r) => r !== null) && rents.every((r) => r !== undefined) ? rents : undefined,
  });
}

const place = (x: Raw, ids: Ids): PlaceDef => compact({
  id: ids(x.id), name: nameOf(x.name), note: text(x.note, NOTE), image: image(x.image), price: price(x.price),
});

const tax = (x: Raw, ids: Ids): TaxDef => {
  const mode = x.mode === 'percent' ? 'percent' : 'flat';
  return compact({
    id: ids(x.id), name: nameOf(x.name), note: text(x.note, NOTE), mode,
    amount: mode === 'percent' ? int(x.amount, 1, 50) ?? 10 : int(x.amount, 0, 2000) ?? 100,
  });
};

function effect(x: unknown): CardEffect {
  if (!isObject(x)) return { kind: 'nothing' };
  switch (x.kind) {
    case 'cash': case 'cashEach': return { kind: x.kind, amount: int(x.amount, -2000, 2000) ?? 0 };
    case 'poorest': return { kind: 'poorest', amount: int(x.amount, 0, 2000) ?? 0 };
    case 'goto': {
      const target = (['start', 'holiday', 'airport', 'company', 'random'] as const).find((t) => t === x.target);
      return target ? { kind: 'goto', target } : { kind: 'nothing' };
    }
    case 'steps': {
      const steps = int(x.steps, -12, 12);
      return steps ? { kind: 'steps', steps } : { kind: 'nothing' };
    }
    case 'repairs': return { kind: 'repairs', perFloor: int(x.perFloor, 0, 500) ?? 0, perTower: int(x.perTower, 0, 1000) ?? 0 };
    case 'stuck': case 'freeCard': return { kind: x.kind };
    default: return { kind: 'nothing' };
  }
}

const card = (x: Raw, ids: Ids): CardDef => ({
  id: ids(x.id), from: nameOf(x.from), text: text(x.text, CARD_TEXT) ?? { en: '—' }, effect: effect(x.effect),
});

/** null = cannot be made playable. */
export function cleanRecipe(input: unknown): BoardRecipe | null {
  if (!isObject(input) || !isObject(input.corners) || !isObject(input.decks)) return null;
  const custom: ImageRef = { type: 'art', id: 'm-custom' };
  const groupIds = idPool('group');
  const tileIds = idPool('tile');
  const cardIds = idPool('msg');

  const groups: GroupDef[] = list(input.groups, 14).map((g) => ({
    id: groupIds(g.id),
    name: nameOf(g.name),
    color: typeof g.color === 'string' && /^#[0-9a-f]{6}$/i.test(g.color) ? g.color : '#6d7f8c',
    image: image(g.image) ?? custom,
    cities: list(g.cities, 4).map((c) => city(c, tileIds)),
  })).filter((g) => g.cities.length);
  if (groups.length < 2) return null;

  const corners = {} as BoardRecipe['corners'];
  for (const id of ['start', 'lift', 'holiday', 'goToLift'] satisfies CornerId[]) {
    const c = input.corners[id];
    if (!isObject(c)) return null;
    corners[id] = compact({ name: nameOf(c.name), image: image(c.image) });
  }

  const decks = {} as BoardRecipe['decks'];
  for (const id of ['phone', 'chat'] satisfies DeckId[]) {
    const deck = input.decks[id];
    if (!isObject(deck)) return null;
    const cards = list(deck.cards, 60).map((c) => card(c, cardIds));
    if (cards.length < 4) return null;
    decks[id] = { name: nameOf(deck.name), cards };
  }

  const levels = list(input.levels, 6).map(nameOf);
  if (levels.length !== 5) return null;

  const recipe: BoardRecipe = {
    v: 1,
    id: idPool('custom')(input.id),
    name: nameOf(input.name),
    region: input.region === 'world' || input.region === 'georgia' ? input.region : 'custom',
    image: image(input.image) ?? custom,
    groups,
    airports: list(input.airports, 8).map((p) => place(p, tileIds)),
    companies: list(input.companies, 8).map((p) => place(p, tileIds)),
    taxes: list(input.taxes, 6).map((t) => tax(t, tileIds)),
    corners,
    decks,
    levels,
  };
  return contentCount(recipe) <= MAX_CONTENT ? recipe : null;
}
