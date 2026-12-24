// What a deal is worth to both sides, and whether somebody is being talked into a bad one.
import { isOwnable, LIFT_FEE, mortgageValue, ownable, ownerOf, redeemCost, siblings } from '../../../shared/queries.ts';
import type { Board, Game, LocalText, Trade, TradeSide } from '../../../shared/types.ts';

export type Deal = Pick<Trade, 'from' | 'to' | 'give' | 'want'>;

export const MAX_OFFERS = 4; // open ones of one player. shared/engine.ts refuses more, deal.test.ts compares the two

const sum = <T>(list: T[], of: (x: T) => number) => list.reduce((n, x) => n + of(x), 0);

/** Tiles sorted into their sets, in board order. */
export function bySet(board: Board, tiles: number[]) {
  const sets = [
    ...board.groupOrder.map((id) => ({ id, name: board.groups[id].name as LocalText, tiles: board.groups[id].tiles })),
    { id: 'airports', name: { en: 'Transport', ka: 'ტრანსპორტი' }, tiles: board.airports },
    { id: 'companies', name: { en: 'Companies', ka: 'კომპანიები' }, tiles: board.companies },
  ];
  return sets.map((s) => ({ ...s, size: s.tiles.length, tiles: s.tiles.filter((i) => tiles.includes(i)) })).filter((s) => s.tiles.length);
}

export const isEmpty = (side: TradeSide) => !side.cash && !side.freeCards && !side.tiles.length;

/** By the prices of the squares; a mortgaged one is worth what is not borrowed yet. */
export const sideValue = (game: Game, side: TradeSide) => side.cash + side.freeCards * LIFT_FEE + sum(side.tiles, (i) => {
  const tile = game.board.tiles[i];
  return isOwnable(tile) ? tile.price - (game.state.owned[i]?.mortgaged ? mortgageValue(tile) : 0) : 0;
});

/** Whole sets that this deal makes or breaks: who had all of it before, and who has it afterwards. */
export function movedSets(game: Game, deal: Deal) {
  const before = (i: number) => ownerOf(game, i);
  const after = (i: number) => (deal.give.tiles.includes(i) ? deal.to : deal.want.tiles.includes(i) ? deal.from : before(i));
  return bySet(game.board, [...deal.give.tiles, ...deal.want.tiles]).map((set) => {
    const all = siblings(game, set.tiles[0]);
    const whole = (owner: typeof before) => (all.length > 1 && all.every((i) => owner(i) === owner(all[0])) ? owner(all[0]) : null);
    return { id: set.id, name: set.name, price: sum(all, (i) => ownable(game, i)!.price), had: whole(before), has: whole(after) };
  }).filter((set) => set.had !== set.has);
}

// ---------------------------------------------------------------- is it a trap?

/** How much more a whole set is worth than its squares one by one. */
const WHOLE = { airports: 0.5, companies: 0.3 } as Record<string, number>;
const CITY_SET = 0.9;
const BIG_LOSS = 1 / 3; // of everything given
const FAIR_SHARE = 0.2; // of what the other one gains from a set

export type Doubt =
  | { kind: 'nothing' } // in return
  | { kind: 'less'; amount: number } // than is given
  | { kind: 'theirs'; sets: LocalText[]; city: boolean } // the other one completes these
  | { kind: 'mine'; sets: LocalText[] } // broken up or handed over for this
  | { kind: 'mortgaged'; tiles: number[]; cost: number }; // what comes is in pawn

/** Why the one who got this offer should think twice before accepting it. Empty if it looks fair. */
export function doubts(game: Game, deal: Deal): Doubt[] {
  const give = sideValue(game, deal.want), get = sideValue(game, deal.give);
  if (!give) return [];
  const moved = movedSets(game, deal);
  const extra = (sets: typeof moved) => sum(sets, (s) => s.price * (WHOLE[s.id] ?? CITY_SET));
  const theirs = moved.filter((s) => s.has === deal.from), lost = moved.filter((s) => s.had === deal.to);
  const mine = get - give + extra(moved.filter((s) => s.has === deal.to)) - extra(lost);
  const other = give - get + extra(theirs) - extra(moved.filter((s) => s.had === deal.from));
  // Small change is nobody's trap: a quarter of an average square.
  const squares = game.board.tiles.filter(isOwnable), small = sum(squares, (t) => t.price) / squares.length / 4;
  const change = Math.min(deal.give.cash, deal.want.cash); // money that only goes back and forth
  const cheated = -mine >= Math.max(small, (give - change) * BIG_LOSS);
  // Only a deal that makes a new set has a gain to share; sets that are swapped whole have none.
  const outplayed = mine + other > 1 && mine < other * FAIR_SHARE && other - mine >= small;
  if (get && !cheated && !outplayed) return [];
  const fresh = theirs.filter((s) => !s.had);
  const pawned = deal.give.tiles.filter((i) => game.state.owned[i]?.mortgaged);
  return [
    ...(!get ? [{ kind: 'nothing' } as const] : give > get ? [{ kind: 'less', amount: give - get } as const] : []),
    ...(fresh.length ? [{ kind: 'theirs', sets: fresh.map((s) => s.name), city: fresh.every((s) => !(s.id in WHOLE)) } as const] : []),
    ...(lost.length ? [{ kind: 'mine', sets: lost.map((s) => s.name) } as const] : []),
    ...(pawned.length ? [{ kind: 'mortgaged', tiles: pawned, cost: sum(pawned, (i) => redeemCost(ownable(game, i)!)) } as const] : []),
  ];
}
