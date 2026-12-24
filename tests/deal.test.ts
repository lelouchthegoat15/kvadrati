import { describe, expect, it } from 'vitest';
import { doubts, MAX_OFFERS, movedSets } from '../client/src/panels/worth.ts';
import { applyAction, newGame } from '../shared/engine.ts';
import { ownable } from '../shared/queries.ts';
import { DEFAULT_SETTINGS, type Game, type TradeSide } from '../shared/types.ts';
import { dice, seats, testBoard } from './fixture.ts';

/** p0 offers, p1 has to answer. */
const table = (own: Record<string, number[]>) => {
  const { game } = newGame(testBoard(), DEFAULT_SETTINGS, seats(2), dice());
  for (const [owner, tiles] of Object.entries(own)) for (const tile of tiles) game.state.owned[tile] = { owner, level: 0, mortgaged: false };
  return game;
};
const side = (tiles: number[], cash = 0): TradeSide => ({ tiles, cash, freeCards: 0 });
const offer = (game: Game, give: TradeSide, want: TradeSide) => doubts(game, { from: 'p0', to: 'p1', give, want }).map((d) => d.kind);
const { groups } = testBoard();
const [a, b] = [groups.g2.tiles, groups.g4.tiles]; // three squares each
const price = (game: Game, i: number) => ownable(game, i)!.price;

describe('is the offer a trap?', () => {
  it('something for nothing', () => {
    const game = table({ p1: [a[0]] });
    expect(offer(game, side([]), side([a[0]]))).toEqual(['nothing']);
    expect(offer(game, side([]), side([], 5))).toEqual(['nothing']);
    expect(offer(game, side([], 5), side([]))).toEqual([]); // a present for me
  });

  it('far too little', () => {
    const game = table({ p1: [b[0]] }), p = price(game, b[0]);
    expect(doubts(game, { from: 'p0', to: 'p1', give: side([], p / 2), want: side([b[0]]) })).toEqual([{ kind: 'less', amount: p / 2 }]);
    expect(offer(game, side([], p), side([b[0]]))).toEqual([]);
    expect(offer(game, side([], p * 0.8), side([b[0]]))).toEqual([]); // haggling is fine
  });

  it('completes a set of the other one', () => {
    const game = table({ p0: [b[0], b[1]], p1: [b[2]] }), p = price(game, b[2]);
    expect(offer(game, side([], p), side([b[2]]))).toEqual(['theirs']);
    expect(offer(game, side([], p * 2), side([b[2]]))).toEqual([]); // well paid
  });

  it('is fine when both complete a set', () => {
    const game = table({ p0: [b[0], b[1], a[0]], p1: [a[1], a[2], b[2]] });
    expect(movedSets(game, { from: 'p0', to: 'p1', give: side([a[0]]), want: side([b[2]]) }).map((s) => s.has).sort()).toEqual(['p0', 'p1']);
    expect(offer(game, side([a[0]]), side([b[2]]))).toEqual([]);
  });

  it('breaks up or gives away my own set', () => {
    const game = table({ p1: b });
    expect(offer(game, side([], price(game, b[0])), side([b[0]]))).toEqual(['mine']);
    expect(offer(game, side([], b.reduce((n, i) => n + price(game, i), 0)), side(b))).toEqual(['mine']); // rent there was already doubled
  });

  it('lets whole sets be swapped, whichever side the dearer one is on', () => {
    const worth = (tiles: number[]) => tiles.reduce((n, i) => n + price(table({}), i), 0), near = groups.g3.tiles, gap = worth(b) - worth(near);
    expect(gap).toBeGreaterThan(0);
    expect(offer(table({ p0: near, p1: b }), side(near, gap), side(b))).toEqual([]);
    expect(offer(table({ p0: b, p1: near }), side(b), side(near, gap))).toEqual([]);
  });

  it('sees through money that goes back and forth', () => {
    const game = table({ p0: [a[0]], p1: [b[0]] });
    expect(offer(game, side([], 1000), side([], 1499))).toEqual(['less']);
    expect(offer(game, side([a[0]], 1000), side([b[0]], 1499))).toEqual(['less']);
    expect(offer(game, side([], 1000), side([], 1010))).toEqual([]);
  });

  it('knows how many offers may be open', () => {
    const game = table({ p1: [b[0]] }), send = () => applyAction(game, 'p0', { type: 'offer', to: 'p1', give: side([], 5), want: side([b[0]]), note: '' }, dice());
    for (let n = 0; n < MAX_OFFERS; n++) expect(send()).toBeTruthy();
    expect(game.state.trades).toHaveLength(MAX_OFFERS);
    send();
    expect(game.state.trades).toHaveLength(MAX_OFFERS);
  });

  it('says what is mortgaged', () => {
    const game = table({ p0: [b[0]], p1: [b[1]] });
    expect(offer(game, side([b[0]]), side([b[1]]))).toEqual([]);
    game.state.owned[b[0]].mortgaged = true;
    expect(offer(game, side([b[0]]), side([b[1]]))).toEqual(['less', 'mortgaged']);
  });
});
