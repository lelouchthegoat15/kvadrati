import { describe, expect, it } from 'vitest';
import { botMove } from '../shared/bot.ts';
import { applyAction, expire, newGame, removePlayer, setAway, type ServerGame } from '../shared/engine.ts';
import { alive, rentOf } from '../shared/queries.ts';
import { DEFAULT_SETTINGS, type GameAction, type GameSettings } from '../shared/types.ts';
import { seats, seeded, testBoard } from './fixture.ts';

const isOver = (game: ServerGame) => game.state.phase === 'over';

function check(game: ServerGame) {
  const { board, state: s } = game;
  const fail = (what: string) => { throw new Error(`${what} in ${JSON.stringify({ ...s, history: undefined })}`); };
  const count = (n: number) => Number.isSafeInteger(n) && n >= 0;
  for (const p of Object.values(s.players)) {
    if (!Number.isSafeInteger(p.cash)) fail(`cash of ${p.id}`);
    if (!count(p.pos) || p.pos >= board.tiles.length) fail(`position of ${p.id}`);
    if (!count(p.freeCards) || (p.stuck !== null && ![0, 1, 2].includes(p.stuck))) fail(`lift of ${p.id}`);
    if (p.out !== (p.place !== null) && s.phase !== 'over') fail(`place of ${p.id}`);
    if (!Object.values(p.stats).every(count)) fail(`stats of ${p.id}`);
  }
  for (const [i, h] of Object.entries(s.owned)) {
    if (!s.players[h.owner] || s.players[h.owner].out) fail(`owner of ${i}`);
    if (!count(h.level) || h.level > 5 || (h.level && h.mortgaged)) fail(`level of ${i}`);
    if (!count(rentOf(game, Number(i)))) fail(`rent of ${i}`);
  }
  if (!count(s.pot)) fail('pot');
  if ((s.phase === 'auction') !== (s.auction !== null)) fail('auction');
  if (s.auction?.bidder && s.players[s.auction.bidder].cash < s.auction.bid) fail('bid');
  if (s.phase === 'over') {
    const places = Object.values(s.players).map((p) => p.place).sort((a, b) => a! - b!);
    if (places.some((place, i) => place !== i + 1) || s.players[s.winner!].place !== 1) fail('places');
  } else if (s.phase !== 'auction' && s.players[s.turn].out) {
    fail('turn');
  }
}

const table = (count: number, seed: number, patch: Partial<GameSettings> = {}, isBot = true) => {
  const rng = seeded(seed);
  const ctx = { now: 0, rng };
  const { game } = newGame(testBoard(count > 6 ? 12 : 8), { ...DEFAULT_SETTINGS, ...patch }, seats(count, isBot), ctx);
  return { game, ctx, rng };
};

/** Bots play until the end; returns the round reached. Throws on any illegal move or stall. */
function play(count: number, seed: number, patch: Partial<GameSettings> = {}, isBot = true, maxRound = 400) {
  const { game, ctx, rng } = table(count, seed, patch, isBot);
  let actions = 0;
  let turnNo = 0;
  while (!isOver(game) && game.state.round < maxRound) {
    let moved = false;
    for (const id of game.state.order) {
      const action = botMove(game, id, rng);
      if (!action) continue;
      if (!applyAction(game, id, action, ctx)) throw new Error(`illegal ${JSON.stringify(action)} by ${id} in ${game.state.phase}`);
      check(game);
      moved = true;
      if (game.state.turnNo !== turnNo) [turnNo, actions] = [game.state.turnNo, 0];
      if (++actions > 1000) throw new Error(`turn ${turnNo} never ends`);
      if (isOver(game)) break;
    }
    if (!moved) throw new Error(`stalled in ${game.state.phase}`);
  }
  return { round: game.state.round, over: isOver(game), game };
}

const average = (list: number[]) => Math.round(list.reduce((a, b) => a + b, 0) / list.length);

describe('bots play whole games', () => {
  it.each([[4, 60], [12, 40]])('%i bots finish in reasonable time', (count, games) => {
    const results = Array.from({ length: games }, (_, i) => play(count, 100 + i));
    const rounds = results.map((r) => r.round).sort((a, b) => a - b);
    console.log(`${count} bots: average ${average(rounds)} rounds, median ${rounds[games >> 1]}, longest ${rounds[games - 1]}`);
    expect(results.filter((r) => r.over).length).toBeGreaterThanOrEqual(games * 0.95);
    expect(average(rounds)).toBeLessThan(150);
  }, 120_000);

  const variants: [string, Partial<GameSettings>][] = [
    ['no extras', {
      doubleRent: false, holidayCash: false, auction: false, mortgage: false, evenBuild: false, notices: false, randomOrder: false,
    }],
    ['poor', { startingCash: 500, salary: 0, noRentInLift: true }],
    ['rich', { startingCash: 5000, salary: 1000, turnSeconds: 0 }],
    ['uneven building', { evenBuild: false, noRentInLift: true }],
    ['30 rounds', { maxRounds: 30 }],
    ['10 rounds, no auction', { maxRounds: 10, auction: false }],
  ];
  it.each(variants)('settings: %s', (_, patch) => {
    for (let count = 2; count <= 12; count++) {
      for (let seed = 0; seed < 3; seed++) {
        const { over, round } = play(count, count * 1000 + seed, patch, true, 80);
        if (!patch.maxRounds) continue;
        expect(over).toBe(true);
        expect(round).toBeLessThanOrEqual(patch.maxRounds);
      }
    }
  }, 120_000);

  it('the autopilot plays for people too', () => {
    for (let seed = 0; seed < 10; seed++) {
      const { game } = play(4, seed, { maxRounds: 40 }, false);
      expect(Object.values(game.state.players).every((p) => p.stats.trades === 0)).toBe(true);
    }
  }, 60_000);
});

describe('fuzz', () => {
  it('random and malformed input never breaks the state', () => {
    let accepted = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const { game, ctx, rng } = table(2 + (seed % 5), seed, { maxRounds: 60 }, false);
      const pick = <T,>(list: T[]) => list[Math.floor(rng() * list.length)];
      const junk = (): unknown => pick<unknown>([
        null, undefined, -1, 1.5, NaN, Infinity, 1e308, '', 'p0', '__proto__', 'constructor', [], {}, [null], true, '3',
      ]);
      const ids = [...game.state.order, 'ghost', '__proto__', 'toString'];
      const int = (max: number) => Math.floor(rng() * max);
      const side = () => (rng() < 0.1 ? junk() : {
        cash: rng() < 0.1 ? junk() : int(200) * int(2),
        tiles: rng() < 0.1 ? junk() : Array.from({ length: int(3) }, () => int(game.board.tiles.length)),
        freeCards: rng() < 0.1 ? junk() : int(2) * int(2),
      });
      const types = [
        'roll', 'roll', 'endTurn', 'endTurn', 'buy', 'pass', 'payLift', 'useFreeCard', 'bid', 'passAuction', 'build', 'unbuild',
        'mortgage', 'redeem', 'sell', 'offer', 'look', 'accept', 'decline', 'grantTime', 'nonsense', '__proto__', null,
      ];
      for (let i = 0; i < 1500 && !isOver(game); i++) {
        const trade = pick(game.state.trades);
        const action = rng() < 0.03 ? junk() : {
          type: rng() < 0.002 ? 'bankrupt' : pick(types),
          tile: rng() < 0.1 ? junk() : int(game.board.tiles.length),
          amount: rng() < 0.1 ? junk() : int(300),
          to: rng() < 0.1 ? junk() : pick(ids), give: side(), want: side(),
          note: rng() < 0.1 ? junk() : 'hi',
          trade: rng() < 0.1 ? junk() : trade?.id,
          ...(rng() < 0.1 ? { replaces: pick<unknown>([trade?.id, junk()]) } : {}),
        };
        const player = rng() < 0.4 ? game.state.turn : pick(ids);
        const before = JSON.stringify(game);
        ctx.now += int(3000);
        if (applyAction(game, player, action as GameAction, ctx)) accepted++;
        else expect(JSON.stringify(game)).toBe(before);
        if (rng() < 0.05) expire(game, ctx);
        if (rng() < 0.01) setAway(game, pick(ids), rng() < 0.5);
        if (rng() < 0.0005) removePlayer(game, pick(ids), 'left', ctx);
        // Someone has to dig the current player out of debt, or random play gets nowhere.
        const { turn, phase, players } = game.state;
        if (!isOver(game) && phase !== 'auction' && players[turn].cash < 0) {
          const move = botMove(game, turn, rng);
          expect(move && applyAction(game, turn, move, ctx)).toBeTruthy();
        }
        check(game);
        expect(JSON.parse(JSON.stringify(game.state))).toEqual(game.state);
      }
      if (!isOver(game)) expect(alive(game).length).toBeGreaterThan(1);
    }
    expect(accepted).toBeGreaterThan(2000);
  }, 60_000);
});
