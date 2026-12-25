// The board being built: helpers that take a recipe and return a changed copy.
import { MAPS } from '../../../shared/content/maps.ts';
import { COUNTRIES, countryGroup, type Continent } from '../../../shared/content/countries.ts';
import { GEORGIA_REGIONS, TBILISI_DISTRICTS } from '../../../shared/content/georgia.ts';
import { contentCount, fitRecipe, GROUP_COLORS, MAX_CONTENT } from '../../../shared/board.ts';
import type { DragEvent } from 'react';
import { read } from '../store.ts';
import {
  MAX_IMAGE_CHARS, type Board, type BoardRecipe, type CityDef, type CornerId, type DeckId, type GroupDef, type LocalText,
} from '../../../shared/types.ts';

export type Step = 1 | 2 | 3;

/** What the sheet of paper is about. `at`: which of the many card squares was clicked. `made`: the board right after this thing was created. */
export type Sel = { made?: BoardRecipe } & (
  | { kind: 'set' | 'city' | 'airport' | 'company' | 'tax'; id: string }
  | { kind: 'corner'; id: CornerId }
  | { kind: 'deck'; id: DeckId; at?: number }
  | { kind: 'levels' });

/** Everything the panels need; `tag` joins quick edits of one field into a single undo step. */
export interface Desk {
  draft: BoardRecipe;
  board: Board;
  row: number;
  edit: (change: (draft: BoardRecipe) => BoardRecipe, tag?: string) => void;
  sel: Sel | null;
  select: (sel: Sel | null) => void;
  /** Makes something new and opens its sheet. It goes away again if nothing is written on it. */
  create: (sel: Sel, change: (draft: BoardRecipe) => BoardRecipe) => void;
  /** Own countries, kept in this browser for all boards. */
  mine: GroupDef[];
  forget: (id: string) => void;
  /** On the board or off it; one that comes back is as it was, in its old place. On a full board it asks who makes room. */
  toggle: (set: GroupDef, at?: number) => void;
  /** An own country: on the board, with its sheet open. */
  make: (set: GroupDef) => void;
  /** How many sets find a place. */
  most: number;
  /** The set that is being dragged: a card, or one of the board's own. */
  hand: GroupDef | null;
  /** It is a new one: it lands where it is dropped. */
  arriving: boolean;
  take: (set: GroupDef | null) => void;
  /** The set under the mouse: its squares light up on the board. */
  lit: string | null;
  light: (id: string | null) => void;
}

// The limits of cleanRecipe in shared/validate.ts.
const MIN_GROUPS = 2;
const MAX_GROUPS = 14;
export const MAX_CITIES = 4;
export const MAX_TAXES = 6;
export const MAX_CARDS = 60;
export const MIN_CARDS = 4;
export const MAX_PLACES = 8;
export const DECKS: DeckId[] = ['phone', 'chat'];
export const CORNER_IDS: CornerId[] = ['start', 'lift', 'holiday', 'goToLift'];

// crypto.randomUUID is missing on plain http, i.e. when friends join over the local network.
export const uid = () => `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

export const patchIn = <I extends { id: string }>(list: I[], id: string, patch: Partial<I>) =>
  list.map((item) => (item.id === id ? { ...item, ...patch } : item));

export function moved<I>(list: I[], from: number, to: number) {
  const copy = [...list];
  copy.splice(to, 0, ...copy.splice(from, 1));
  return copy;
}

export const patchCity = (draft: BoardRecipe, id: string, patch: Partial<CityDef>): BoardRecipe => ({
  ...draft, groups: draft.groups.map((g) => ({ ...g, cities: patchIn(g.cities, id, patch) })),
});

const nextColor = (groups: GroupDef[]) =>
  GROUP_COLORS.find((c) => !groups.some((g) => g.color === c)) ?? GROUP_COLORS[groups.length % GROUP_COLORS.length];

export const matches = (query: string, ...texts: LocalText[]) => {
  const q = query.trim().toLowerCase();
  return !q || texts.some((t) => t.en.toLowerCase().includes(q) || !!t.ka?.includes(q));
};

// ---------------------------------------------------------------- dragging

/** A set that can be picked up: a card, or its houses on the plan. */
export const setDrag = ({ take }: Desk, set: GroupDef) => ({
  draggable: true,
  onDragStart: (e: DragEvent) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', set.id); take(set); },
  onDragEnd: () => take(null),
});
/** A set on the board makes room for the one that is dragged over it. */
export const dropOn = ({ draft, hand, arriving, take, light, edit, toggle }: Desk, set: GroupDef) => ({
  onDragOver: (e: DragEvent) => e.preventDefault(),
  onDragEnter: (e: DragEvent) => {
    e.stopPropagation();
    if (arriving) return light(set.id);
    if (!hand || hand.id === set.id) return;
    edit((d) => ({ ...d, groups: moved(d.groups, d.groups.findIndex((g) => g.id === hand.id), d.groups.findIndex((g) => g.id === set.id)) }), `drag-${hand.id}`);
  },
  onDrop: (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (arriving) toggle(hand!, draft.groups.findIndex((g) => g.id === set.id));
    take(null);
  },
});
/** Around the sets: a new one that is dropped here comes last. */
export const dropLast = ({ hand, arriving, take, light, toggle }: Desk) => ({
  onDragOver: (e: DragEvent) => { if (hand) e.preventDefault(); },
  onDragEnter: () => { if (arriving) light(null); },
  onDrop: () => { if (arriving) toggle(hand!); take(null); },
});

// ---------------------------------------------------------------- sets

export type Source = 'world' | 'georgia' | 'tbilisi' | 'mine';
export const READY: Record<Exclude<Source, 'mine'>, GroupDef[]> = {
  world: COUNTRIES.map((c) => countryGroup(c, '')), georgia: GEORGIA_REGIONS, tbilisi: TBILISI_DISTRICTS,
};
export const sourceOf = (id: string): Source =>
  (Object.keys(READY) as (keyof typeof READY)[]).find((source) => READY[source].some((g) => g.id === id)) ?? 'mine';
const NOUNS = {
  world: { one: 'country', many: 'countries', ka: 'ქვეყანა', step: ['Countries and cities', 'ქვეყნები და ქალაქები'], short: ['Countries', 'ქვეყნები'] },
  georgia: { one: 'region', many: 'regions', ka: 'მხარე', step: ['Regions and cities', 'მხარეები და ქალაქები'], short: ['Regions', 'მხარეები'] },
  tbilisi: { one: 'district', many: 'districts', ka: 'უბანი', step: ['Districts', 'უბნები'], short: ['Districts', 'უბნები'] },
  mixed: { one: 'set', many: 'sets', ka: 'კომპლექტი', step: ['Sets and cities', 'კომპლექტები და ქალაქები'], short: ['Sets', 'კომპლექტები'] },
};
/** What these sets are called: a region of Georgia is not a country, a district is neither. Own ones go by the name of the others. */
export function nounOf(groups: GroupDef[]) {
  const from = [...new Set(groups.map((g) => sourceOf(g.id)))].filter((s) => s !== 'mine');
  return NOUNS[from.length > 1 ? 'mixed' : from[0] ?? 'world'];
}
export const continentOf = (id: string): Continent | undefined => COUNTRIES.find((c) => c.code === id)?.continent;
/** The sets of a built-in board: a quick start for an empty one. */
export const mapGroups = (id: string) => MAPS.find((m) => m.id === id)!.groups;

const SETS_KEY = 'kv.sets';
export const loadSets = (): GroupDef[] => JSON.parse(read('sets') ?? '[]');
/** False when the browser has no room left. */
export function storeSets(sets: GroupDef[]) {
  try {
    localStorage.setItem(SETS_KEY, JSON.stringify(sets));
    return true;
  } catch {
    return false;
  }
}

const newCity = (n: number): CityDef => ({ id: uid(), name: { en: `City ${n}`, ka: `ქალაქი ${n}` } });

/** Complete as it is: only a name is missing. */
export const newSet = (groups: GroupDef[]): GroupDef => ({
  id: uid(), name: { en: 'New country', ka: 'ახალი ქვეყანა' }, color: nextColor(groups), image: { type: 'art', id: 'm-custom' }, cities: [newCity(1), newCity(2), newCity(3)],
});

/** One more city, at the end, where the dearest ones are: a known one while there are any. */
export function withCity(group: GroupDef): GroupDef {
  const known: Pick<CityDef, 'name' | 'note'>[] = COUNTRIES.find((c) => c.code === group.id)?.cities ?? [...GEORGIA_REGIONS, ...TBILISI_DISTRICTS].find((g) => g.id === group.id)?.cities ?? [];
  const next = known.findLast((c) => !group.cities.some((x) => x.name.en === c.name.en && x.name.ka === c.name.ka));
  return { ...group, cities: [...group.cities, next ? { ...next, id: uid() } : newCity(group.cities.length + 1)] };
}

/** With one more set, in a colour nobody else has. `out`: the one whose place it takes. */
export function withSet(draft: BoardRecipe, set: GroupDef, at: number, out?: string): BoardRecipe {
  const groups = draft.groups.filter((g) => g.id !== out);
  const there = new Set(groups.flatMap((g) => g.cities.map((c) => c.id)));
  const cities = set.cities.map((c) => (there.has(c.id) ? { ...c, id: uid() } : c)); // sets of older boards can have the same ids
  groups.splice(at, 0, { ...set, cities, color: !set.color || groups.some((g) => g.color === set.color) ? nextColor(groups) : set.color });
  return makeRoom({ ...draft, groups }, set.id);
}

/** How many sets find a place on this board, next to everything else. */
export function mostSets(draft: BoardRecipe, row: number) {
  const pair: GroupDef = { id: '', name: { en: '' }, color: '', image: { type: 'emoji', char: '' }, cities: [newCity(1), newCity(2)] };
  return fitRecipe({ ...draft, groups: Array<GroupDef>(MAX_GROUPS).fill(pair) }, row).groups.length;
}

/** A recipe holds a limited number of squares. When something arrives, large sets give their cheapest city, which had no place on the board anyway: ready-made ones first, `safe` last. */
export function makeRoom(draft: BoardRecipe, safe?: string): BoardRecipe {
  let { groups } = draft;
  for (let over = contentCount(draft) - MAX_CONTENT; over > 0; over--) {
    const weight = (g: GroupDef) => (g.cities.length > 2 ? g.cities.length + (g.id === safe ? 0 : sourceOf(g.id) === 'mine' ? 10 : 20) : 0);
    const giver = groups.reduce((a, b) => (weight(b) > weight(a) ? b : a));
    groups = patchIn(groups, giver.id, { cities: giver.cities.slice(1) });
  }
  return { ...draft, groups };
}

/** Rents with one value changed; the others keep following the price. */
export function withRent(rents: CityDef['rents'], level: number, value: number | undefined): CityDef['rents'] {
  const next = Array.from({ length: 6 }, (_, i) => (i === level ? value : rents?.[i]) ?? null);
  return next.some((r) => r !== null) ? next : undefined;
}

// ---------------------------------------------------------------- checking and finishing

/** One language is enough: a missing one falls back to the other. */
function fillTexts<V>(value: V): V {
  if (Array.isArray(value)) return value.map(fillTexts) as V;
  if (!value || typeof value !== 'object') return value;
  if ('en' in value) {
    const { en, ka } = value as unknown as LocalText;
    return { en: en.trim() ? en : ka ?? '', ...(ka?.trim() ? { ka } : {}) } as V;
  }
  return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, fillTexts(v)])) as V;
}

const GEORGIAN = new Set([...GEORGIA_REGIONS, ...TBILISI_DISTRICTS].map((g) => g.id));

export const finish = (draft: BoardRecipe, id: string): BoardRecipe => ({
  ...fillTexts(draft), id, region: draft.groups.every((g) => GEORGIAN.has(g.id)) ? 'georgia' : 'custom',
});
export const preview = (draft: BoardRecipe) => fillTexts(draft);

/** `sel` or `step`: where it can be fixed. */
export interface Problem { en: string; ka: string; sel?: Sel; step?: Step }

const blank = (t: LocalText) => !t.en.trim() && !t.ka?.trim();

/** What stops the board from being played, in words that say how to fix it. */
export function problems(draft: BoardRecipe): Problem[] {
  const list: Problem[] = [];
  const few = MIN_GROUPS - draft.groups.length;
  if (few > 0) {
    const { many, ka } = nounOf(draft.groups);
    list.push({ en: `A board needs at least ${MIN_GROUPS} ${many}. Add ${few} more.`, ka: `დაფას მინიმუმ ${MIN_GROUPS} ${ka} სჭირდება. დაამატე კიდევ ${few}.`, step: 1 });
  }
  const nameless = (name: LocalText, en: string, ka: string, sel: Sel) => {
    if (blank(name)) list.push({ en: `${en} has no name yet.`, ka: `${ka} სახელი აკლია.`, sel });
  };
  for (const g of draft.groups) {
    const { one, ka } = nounOf([g]);
    nameless(g.name, `A ${one}`, `ერთ ${ka.replace(/ი$/, '')}ს`, { kind: 'set', id: g.id });
    for (const c of g.cities) nameless(c.name, 'A city', 'ერთ ქალაქს', { kind: 'city', id: c.id });
  }
  for (const a of draft.airports) nameless(a.name, 'An airport', 'ერთ აეროპორტს', { kind: 'airport', id: a.id });
  for (const c of draft.companies) nameless(c.name, 'A company', 'ერთ კომპანიას', { kind: 'company', id: c.id });
  for (const t of draft.taxes) nameless(t.name, 'A tax', 'ერთ გადასახადს', { kind: 'tax', id: t.id });
  for (const id of CORNER_IDS) nameless(draft.corners[id].name, 'A corner', 'ერთ კუთხეს', { kind: 'corner', id });
  for (const id of DECKS) {
    const deck = draft.decks[id];
    nameless(deck.name, 'A card deck', 'ბარათების ერთ დასტას', { kind: 'deck', id });
    if (deck.cards.some((c) => blank(c.from) || blank(c.text))) {
      list.push({ en: 'A card has no sender or no text yet.', ka: 'ერთ ბარათს გამომგზავნი ან ტექსტი აკლია.', sel: { kind: 'deck', id } });
    }
  }
  if (draft.levels.some(blank)) list.push({ en: 'A floor has no name yet.', ka: 'ერთ სართულს სახელი აკლია.', sel: { kind: 'levels' } });
  if (blank(draft.name)) list.push({ en: 'The board has no name yet.', ka: 'დაფას სახელი აკლია.', step: 3 });
  return list;
}

// ---------------------------------------------------------------- selection

export function selOfTile(board: Board, index: number): Sel {
  const tile = board.tiles[index];
  switch (tile.kind) {
    case 'property': return { kind: 'city', id: tile.id };
    case 'airport': case 'company': case 'tax': return { kind: tile.kind, id: tile.id };
    case 'card': return { kind: 'deck', id: tile.deck, at: index };
    default: return { kind: 'corner', id: tile.kind };
  }
}

export function tileOfSel(board: Board, sel: Sel | null): number | null {
  if (!sel || sel.kind === 'set' || sel.kind === 'levels') return null;
  if (sel.kind === 'corner') return board.corners[sel.id];
  if (sel.kind === 'deck') {
    const isDeck = (i: number) => { const t = board.tiles[i]; return t?.kind === 'card' && t.deck === sel.id; };
    return sel.at !== undefined && isDeck(sel.at) ? sel.at : board.tiles.findIndex((_, i) => isDeck(i));
  }
  const kind = sel.kind === 'city' ? 'property' : sel.kind;
  return board.tiles.find((t) => t.kind === kind && t.id === sel.id)?.index ?? null;
}

// ---------------------------------------------------------------- pictures

/** Crops to a centred square and shrinks it until it fits into the recipe. Null when it is not a picture. */
export async function pictureFrom(file: File): Promise<string | null> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const w = img.naturalWidth || 160;
    const h = img.naturalHeight || 160;
    const crop = Math.min(w, h);
    for (const size of [160, 128, 96, 64]) {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = size;
      const c = canvas.getContext('2d')!;
      c.imageSmoothingQuality = 'high';
      c.drawImage(img, (w - crop) / 2, (h - crop) / 2, crop, crop, 0, 0, size, size);
      for (const quality of [0.9, 0.75, 0.6]) {
        const data = canvas.toDataURL('image/webp', quality); // browsers without webp return png
        if (data.length <= MAX_IMAGE_CHARS) return data;
      }
    }
    return null;
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}
