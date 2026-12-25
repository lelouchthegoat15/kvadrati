// Turns a recipe (countries, airports, companies, cards...) into a playable board.
import type { Board, BoardRecipe, CornerId, DeckId, Tile } from './types.ts';

/** Squares in a row of the board, corners included. How many there are is a room setting. */
export const MIN_ROW = 8;
export const MAX_ROW = 17;
/** The most that a recipe may hold: cities, airports, companies and taxes together. */
export const MAX_CONTENT = 56;

/** 14 distinct set colours; the Studio hands out the first unused one. */
export const GROUP_COLORS = [
  '#9bbf3b', '#e85c9c', '#25b5a6', '#f28a30', '#8f5bd6', '#f4cb3a', '#3a5fd9',
  '#df4337', '#59b7e8', '#2f9e5b', '#b4794a', '#d98fb8', '#6d7f8c', '#7a3b52',
];

const round10 = (n: number) => Math.round(n / 10) * 10;
const round5 = (n: number) => Math.round(n / 5) * 5;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** 0 = cheapest city on the board, 1 = most expensive. */
export const autoPrice = (t: number) => round10(70 + 350 * t ** 1.1);

const LOW = [5, 15, 40, 60, 80];
const HIGH = [4, 12, 28, 34, 40];

export function autoRents(price: number): number[] {
  const t = Math.min(1, Math.max(0, (price - 70) / 350));
  const base = Math.max(2, Math.round(price * lerp(0.06, 0.125, t)));
  return [base, ...LOW.map((low, i) => round5(base * lerp(low, HIGH[i], t)))];
}

export const buildCostFor = (price: number) => (price < 120 ? 50 : price < 210 ? 100 : price < 300 ? 150 : 200);

export const cityCount = (recipe: BoardRecipe) => recipe.groups.reduce((n, g) => n + g.cities.length, 0);
export const contentCount = (recipe: BoardRecipe) => cityCount(recipe) + recipe.airports.length + recipe.companies.length + recipe.taxes.length;

/** How many cities, airports, companies and taxes a board has room for. One square in eight is for cards. */
export function roomFor(row: number) {
  const slots = 4 * (row - 2);
  return slots - Math.max(4, Math.round(slots / 8));
}

/** Picks `count` evenly spaced items out of `from`. */
const spread = <T>(from: T[], count: number, offset = 0.5) =>
  Array.from({ length: count }, (_, i) => from[Math.floor(((i + offset) * from.length) / count)]);

/**
 * What of a recipe lies on a board with `row` squares in a row.
 * Too much for it: every set keeps its two dearest cities, and what room is left goes to the dearest sets.
 * Only when that is too much as well, fewer airports, companies and taxes, and whole sets stay in the box.
 */
export function fitRecipe(recipe: BoardRecipe, row: number): BoardRecipe {
  const slots = 4 * (row - 2);
  const room = roomFor(row);
  if (contentCount(recipe) <= room) return recipe;
  let { airports, companies, taxes } = recipe;
  const left = () => room - airports.length - companies.length - taxes.length;
  if (left() < 2 * recipe.groups.length) {
    const fewer = <T>(places: T[], share: number) => spread(places, Math.min(places.length, Math.round(slots / share)));
    [airports, companies, taxes] = [fewer(airports, 10), fewer(companies, 13), fewer(taxes, 20)];
  }
  const count = Math.min(recipe.groups.length, Math.floor(left() / 2));
  const groups = Array.from({ length: count }, (_, i) => recipe.groups[Math.round((i * (recipe.groups.length - 1)) / (count - 1))]);
  const sizes = groups.map((g) => Math.min(2, g.cities.length));
  let spare = left() - sizes.reduce((a, b) => a + b);
  for (const size of [3, 4]) {
    for (let i = count - 1; i >= 0 && spare > 0; i--) if (groups[i].cities.length >= size) { sizes[i] = size; spare--; }
  }
  return { ...recipe, airports, companies, taxes, groups: groups.map((g, i) => ({ ...g, cities: g.cities.slice(-sizes[i]) })) };
}

export function buildBoard(full: BoardRecipe, row: number): Board {
  const recipe = fitRecipe(full, row);
  const side = row - 2;
  const corners: Record<CornerId, number> = {
    start: 0, lift: side + 1, holiday: 2 * (side + 1), goToLift: 3 * (side + 1),
  };
  const tiles: Tile[] = [];
  for (const id of Object.keys(corners) as CornerId[]) {
    tiles[corners[id]] = {
      index: corners[id], id: `corner-${id}`, kind: id, ...recipe.corners[id],
    };
  }

  let free = Array.from({ length: 4 * (side + 1) }, (_, i) => i).filter((i) => !tiles[i]);
  const take = (indexes: number[], make: (index: number, n: number) => Tile) => {
    indexes.forEach((index, n) => { tiles[index] = make(index, n); });
    free = free.filter((i) => !indexes.includes(i));
  };

  const airports = spread(free, recipe.airports.length);
  take(airports, (index, n) => {
    const a = recipe.airports[n];
    return { ...a, index, kind: 'airport', price: a.price ?? 200 };
  });

  // Everything that is not a city is spaced out evenly; the cities fill the gaps in order.
  const fillers = spread(free, free.length - cityCount(recipe));
  const companies = spread(fillers, recipe.companies.length);
  const rest = fillers.filter((i) => !companies.includes(i));
  const taxes = spread(rest, recipe.taxes.length, 0.3);
  const cards = rest.filter((i) => !taxes.includes(i));
  take(companies, (index, n) => {
    const c = recipe.companies[n];
    return { ...c, index, kind: 'company', price: c.price ?? 150 };
  });
  take(taxes, (index, n) => ({ ...recipe.taxes[n], index, kind: 'tax' }));
  take(cards, (index, n) => {
    const deck: DeckId = n % 2 ? 'chat' : 'phone';
    return { index, id: `card-${n}`, kind: 'card', deck, name: recipe.decks[deck].name };
  });

  const groups: Board['groups'] = {};
  let n = 0;
  for (const group of recipe.groups) {
    const t = full.groups.length > 1 ? full.groups.findIndex((g) => g.id === group.id) / (full.groups.length - 1) : 0;
    const { cities, ...info } = group;
    groups[group.id] = { ...info, tiles: [] };
    cities.forEach((city, i) => {
      const index = free[n++];
      const last = i === cities.length - 1 && cities.length > 1;
      const price = city.price ?? autoPrice(t) + (last ? 20 : 0);
      groups[group.id].tiles.push(index);
      tiles[index] = {
        index, id: city.id, kind: 'property', name: city.name, note: city.note, image: group.image,
        group: group.id, price, rents: autoRents(price).map((auto, i) => city.rents?.[i] ?? auto), buildCost: buildCostFor(price),
      };
    });
  }

  return {
    side, tiles, groups, groupOrder: recipe.groups.map((g) => g.id), airports, companies, corners,
    decks: recipe.decks, levels: recipe.levels,
  };
}
