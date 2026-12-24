import { describe, expect, it } from 'vitest';
import { botMove } from '../shared/bot.ts';
import { applyAction, expire, newGame, removePlayer, setAway, type Ctx, type ServerGame } from '../shared/engine.ts';
import { netWorth, ownsSet, redeemCost, ownable, rentOf } from '../shared/queries.ts';
import {
  DEFAULT_SETTINGS, type DeckId, type GameAction, type GameEvent, type GameSettings, type TradeSide,
} from '../shared/types.ts';
import { dice, seats, testBoard } from './fixture.ts';

const NONE: TradeSide = { cash: 0, tiles: [], freeCards: 0 };
const board = testBoard();
const at = (id: string) => board.tiles.findIndex((t) => t.id === id);
const cardTile = (deck: DeckId) => board.tiles.findLastIndex((t) => t.kind === 'card' && t.deck === deck);
const size = board.tiles.length;
const G1 = board.groups.g1.tiles;
const price = (i: number) => ownable({ board } as ServerGame, i)!.price;

const start = (count = 3, patch: Partial<GameSettings> = {}) =>
  newGame(board, { ...DEFAULT_SETTINGS, randomOrder: false, notices: false, ...patch }, seats(count), dice()).game;

function act(game: ServerGame, player: string, action: GameAction, ctx: Ctx = dice()): GameEvent[] {
  const events = applyAction(game, player, action, ctx);
  if (!events) throw new Error(`illegal: ${player} ${JSON.stringify(action)}`);
  return events;
}
const illegal = (game: ServerGame, player: string, action: unknown, ctx: Ctx = dice()) => {
  const before = JSON.stringify(game);
  expect(applyAction(game, player, action as GameAction, ctx)).toBeNull();
  expect(JSON.stringify(game)).toBe(before);
};
const find = <E extends GameEvent['e']>(events: GameEvent[], e: E) =>
  events.find((ev): ev is Extract<GameEvent, { e: E }> => ev.e === e);
const give = (game: ServerGame, owner: string, ...tiles: number[]) => {
  for (const i of tiles) game.state.owned[i] = { owner, level: 0, mortgaged: false };
};
/** The current player rolls and lands on the tile. */
function landOn(game: ServerGame, tile: number, d: [number, number] = [1, 2]) {
  const id = game.state.turn;
  game.state.players[id].pos = (tile - d[0] - d[1] + size) % size;
  return act(game, id, { type: 'roll' }, dice(...d));
}
function draw(game: ServerGame, deck: DeckId, card: string) {
  game.decks[deck] = [card];
  return landOn(game, cardTile(deck));
}
const me = (game: ServerGame, id = 'p0') => game.state.players[id];

describe('start and turns', () => {
  it('sets up the table', () => {
    const { game, events } = newGame(board, { ...DEFAULT_SETTINGS, randomOrder: true }, seats(6), dice());
    expect(events.map((e) => e.e)).toEqual(['start', 'turn']);
    expect([...game.state.order].sort()).toEqual(seats(6).map((s) => s.id));
    expect(start(6).state.order).toEqual(seats(6).map((s) => s.id));
    expect(game.state).toMatchObject({ round: 1, turnNo: 1, phase: 'roll', deadline: 1000 + 90_000 });
    expect(game.state.history).toHaveLength(1);
    expect(me(game)).toMatchObject({ cash: 1500, pos: 0 });
    expect(game.decks.phone).toHaveLength(8);
    expect(start(2, { turnSeconds: 0 }).state.deadline).toBeNull();
  });

  it('only the current player rolls, and not while in debt', () => {
    const game = start();
    illegal(game, 'p1', { type: 'roll' });
    illegal(game, 'p0', { type: 'endTurn' });
    me(game).cash = -1;
    illegal(game, 'p0', { type: 'roll' });
  });

  it('wraps around into a new round', () => {
    const game = start(2);
    landOn(game, board.corners.lift);
    act(game, 'p0', { type: 'endTurn' });
    expect(game.state).toMatchObject({ turn: 'p1', turnNo: 2, round: 1 });
    landOn(game, board.corners.lift);
    const events = act(game, 'p1', { type: 'endTurn' });
    expect(find(events, 'round')?.n).toBe(2);
    expect(game.state.history).toHaveLength(2);
  });

  it('doubles give another roll, the third in a row sticks the lift', () => {
    const game = start();
    me(game).pos = board.corners.lift - 2;
    act(game, 'p0', { type: 'roll' }, dice(1, 1));
    expect(game.state).toMatchObject({ phase: 'roll', doubles: 1 });
    me(game).pos = board.corners.lift - 2;
    act(game, 'p0', { type: 'roll' }, dice(1, 1));
    const events = act(game, 'p0', { type: 'roll' }, dice(1, 1));
    expect(find(events, 'stuck')?.why).toBe('doubles');
    expect(find(events, 'move')).toMatchObject({ how: 'lift', path: [board.corners.lift] });
    expect(game.state.phase).toBe('end');
    expect(me(game)).toMatchObject({ stuck: 0, pos: board.corners.lift });
  });

  it('pays the salary for passing and 1.5x for landing on Payday', () => {
    const game = start();
    give(game, 'p0', 1, 2, 3);
    me(game).pos = size - 1;
    expect(find(act(game, 'p0', { type: 'roll' }, dice(1, 2)), 'salary')?.amount).toBe(200);
    act(game, 'p0', { type: 'endTurn' });
    expect(find(landOn(game, 0), 'salary')?.amount).toBe(300);
    expect(me(game, 'p1').stats.laps).toBe(1);
    act(game, 'p1', { type: 'endTurn' });
    game.state.notice = 'bonus';
    expect(find(landOn(game, 0), 'salary')?.amount).toBe(600);
  });
});

describe('the lift', () => {
  const stuckGame = (tries = 0) => {
    const game = start();
    Object.assign(me(game), { stuck: tries, pos: board.corners.lift });
    return game;
  };

  it('doubles free you without an extra roll', () => {
    const game = stuckGame();
    const die = [1, 2, 3, 4, 5, 6].find((d) => ownable(game, board.corners.lift + 2 * d))!;
    give(game, 'p0', board.corners.lift + 2 * die);
    const events = act(game, 'p0', { type: 'roll' }, dice(die, die));
    expect(find(events, 'free')?.how).toBe('doubles');
    expect(me(game).pos).toBe(board.corners.lift + 2 * die);
    expect(game.state.phase).toBe('end');
  });

  it('failing keeps you in, the third failure costs the fee and moves you', () => {
    const game = stuckGame();
    expect(find(act(game, 'p0', { type: 'roll' }, dice(1, 2)), 'stillStuck')?.tries).toBe(1);
    expect(game.state.phase).toBe('end');
    const last = stuckGame(2);
    const events = act(last, 'p0', { type: 'roll' }, dice(1, 2));
    expect(find(events, 'free')?.how).toBe('forced');
    expect(last.state.pot).toBe(50);
    expect(me(last)).toMatchObject({ stuck: null, cash: 1450, pos: board.corners.lift + 3 });
  });

  it('can be left by paying or with a card, only before rolling', () => {
    const paid = stuckGame();
    illegal(paid, 'p0', { type: 'useFreeCard' });
    act(paid, 'p0', { type: 'payLift' });
    expect(paid.state).toMatchObject({ phase: 'roll', pot: 50 });
    illegal(paid, 'p0', { type: 'payLift' });
    const card = stuckGame();
    me(card).freeCards = 1;
    act(card, 'p0', { type: 'useFreeCard' });
    expect(me(card)).toMatchObject({ stuck: null, freeCards: 0, cash: 1500 });
  });

  it('the corner sends you in even after doubles', () => {
    const game = start();
    expect(find(landOn(game, board.corners.goToLift, [2, 2]), 'stuck')?.why).toBe('tile');
    expect(game.state.phase).toBe('end');
  });
});

describe('landing', () => {
  it('free tile: buy it', () => {
    const game = start();
    landOn(game, G1[0]);
    expect(game.state.phase).toBe('buy');
    illegal(game, 'p1', { type: 'buy' });
    act(game, 'p0', { type: 'buy' });
    expect(game.state.owned[G1[0]]).toEqual({ owner: 'p0', level: 0, mortgaged: false });
    expect(me(game).cash).toBe(1500 - price(G1[0]));
    expect(game.state.phase).toBe('end');
    expect(game.state.visits[G1[0]]).toBe(1);
  });

  it('too expensive: the choice is still there, buying is not', () => {
    const game = start(3, { auction: false });
    me(game).cash = 5;
    landOn(game, G1[0], [2, 2]);
    expect(game.state.phase).toBe('buy');
    illegal(game, 'p0', { type: 'buy' });
    act(game, 'p0', { type: 'pass' });
    expect(game.state.phase).toBe('roll'); // doubles
  });

  it('rent is paid in full and may leave the player in debt', () => {
    const game = start();
    give(game, 'p1', ...G1);
    game.state.owned[G1[0]].level = 5;
    me(game).cash = 100;
    const amount = rentOf(game, G1[0]);
    expect(find(landOn(game, G1[0]), 'rent')).toMatchObject({ to: 'p1', amount });
    expect(me(game).cash).toBe(100 - amount);
    expect(me(game, 'p1').cash).toBe(1500 + amount);
    illegal(game, 'p0', { type: 'endTurn' });
  });

  it('company rent depends on the dice', () => {
    const game = start();
    give(game, 'p1', board.companies[0]);
    expect(find(landOn(game, board.companies[0], [4, 5]), 'rent')?.amount).toBe(36);
  });

  it('no rent when mortgaged, stuck or switched off by a notice', () => {
    const why = (change: (g: ServerGame) => void, tile = G1[0]) => {
      const game = start(3, { noRentInLift: true });
      give(game, 'p1', tile);
      change(game);
      const events = landOn(game, tile);
      expect(me(game).cash).toBe(1500);
      return find(events, 'noRent')?.why;
    };
    expect(why((g) => { g.state.owned[G1[0]].mortgaged = true; })).toBe('mortgaged');
    expect(why((g) => { me(g, 'p1').stuck = 0; })).toBe('lift');
    expect(why((g) => { g.state.notice = 'outage'; }, board.companies[0])).toBe('notice');
  });

  it('taxes fill the pot and a day off empties it', () => {
    const game = start();
    expect(find(landOn(game, at('flat')), 'tax')?.amount).toBe(75);
    act(game, 'p0', { type: 'endTurn' });
    expect(find(landOn(game, at('percent')), 'tax')?.amount).toBe(150);
    act(game, 'p1', { type: 'endTurn' });
    expect(game.state.pot).toBe(225);
    expect(find(landOn(game, board.corners.holiday, [1, 1]), 'holiday')?.pot).toBe(225);
    expect(me(game, 'p2')).toMatchObject({ cash: 1725, skip: true });
    expect(game.state).toMatchObject({ pot: 0, phase: 'end' });
    act(game, 'p2', { type: 'endTurn' });
    landOn(game, board.corners.lift);
    act(game, 'p0', { type: 'endTurn' });
    landOn(game, board.corners.lift);
    const events = act(game, 'p1', { type: 'endTurn' });
    expect(find(events, 'skip')?.p).toBe('p2');
    expect(me(game, 'p2').skip).toBe(false);
    expect(game.state.turn).toBe('p0');
  });

  it('without the pot rule money just goes', () => {
    const game = start(2, { holidayCash: false });
    landOn(game, at('flat'));
    expect(game.state.pot).toBe(0);
    expect(me(game).stats.taxesPaid).toBe(75);
  });

  it('percent tax is never negative', () => {
    const game = start();
    me(game).cash = 0;
    expect(find(landOn(game, at('percent')), 'tax')?.amount).toBe(0);
  });
});

describe('cards', () => {
  it('money cards', () => {
    const plus = start();
    draw(plus, 'phone', 'plus');
    expect(me(plus).cash).toBe(1600);
    const minus = start();
    expect(find(draw(minus, 'phone', 'minus'), 'cash')?.amount).toBe(-50);
    expect(minus.state.pot).toBe(50);
    const get = start();
    draw(get, 'chat', 'getEach');
    expect(get.state.order.map((id) => me(get, id).cash)).toEqual([1520, 1490, 1490]);
    const pay = start();
    draw(pay, 'chat', 'payEach');
    expect(pay.state.order.map((id) => me(pay, id).cash)).toEqual([1480, 1510, 1510]);
  });

  it('poorest', () => {
    const game = start();
    me(game, 'p2').cash = 10;
    expect(find(draw(game, 'chat', 'poorest'), 'pay')).toMatchObject({ to: 'p2', amount: 40 });
    const self = start();
    me(self).cash = 10;
    expect(find(draw(self, 'chat', 'poorest'), 'pay')).toBeUndefined();
  });

  it('goto walks forward and resolves the new tile', () => {
    const game = start();
    expect(find(draw(game, 'phone', 'start'), 'salary')?.amount).toBe(300);
    const airport = start();
    draw(airport, 'phone', 'airport');
    expect(board.airports).toContain(me(airport).pos);
    expect(airport.state.phase).toBe('buy');
    const company = start();
    draw(company, 'phone', 'company');
    expect(board.companies).toContain(me(company).pos);
    const random = start();
    draw(random, 'phone', 'random');
    expect(random.state.phase).toBe('buy');
    const holiday = start();
    draw(holiday, 'phone', 'holiday');
    expect(me(holiday).skip).toBe(true);
  });

  it('steps back pays no salary', () => {
    const game = start();
    const events = draw(game, 'chat', 'back');
    expect(events.filter((e) => e.e === 'move').map((e) => e.how)).toEqual(['walk', 'back']);
    expect(find(events, 'salary')).toBeUndefined();
    expect(me(game).pos).toBe(cardTile('chat') - 3);
  });

  it('stuck, free card, repairs, reshuffle', () => {
    const stuck = start();
    expect(find(draw(stuck, 'chat', 'stuck'), 'stuck')?.why).toBe('card');
    const free = start();
    draw(free, 'chat', 'free');
    expect(me(free).freeCards).toBe(1);
    const repairs = start();
    give(repairs, 'p0', ...G1);
    repairs.state.owned[G1[0]].level = 5;
    repairs.state.owned[G1[1]].level = 4;
    expect(find(draw(repairs, 'phone', 'repairs'), 'cash')?.amount).toBe(-200);
    const empty = start();
    empty.decks.chat = [];
    expect(find(landOn(empty, cardTile('chat')), 'card')).toBeDefined();
    expect(empty.decks.chat.length).toBeGreaterThanOrEqual(6);
  });

  it('a deck that walks in circles does not hang the game', () => {
    const loop = testBoard();
    const [a, b] = loop.tiles.filter((t) => t.kind === 'card').map((t) => t.index);
    const mk = (steps: number) => [{ id: 'x', from: { en: '' }, text: { en: '' }, effect: { kind: 'steps' as const, steps } }];
    loop.tiles[a] = { ...loop.tiles[a], kind: 'card', deck: 'phone' };
    loop.tiles[b] = { ...loop.tiles[b], kind: 'card', deck: 'chat' };
    loop.decks = { phone: { name: { en: '' }, cards: mk(b - a) }, chat: { name: { en: '' }, cards: mk(a - b) } };
    const { game } = newGame(loop, { ...DEFAULT_SETTINGS, randomOrder: false }, seats(2), dice());
    landOn(game, a);
    expect(game.state.phase).toBe('end');
  });
});

describe('auction', () => {
  const open = (count = 3) => {
    const game = start(count);
    landOn(game, G1[0]);
    act(game, 'p0', { type: 'pass' });
    return game;
  };

  it('bids, passes and the hammer', () => {
    const game = open();
    expect(game.state).toMatchObject({ phase: 'auction', deadline: null, auction: { endsAt: 16_000 } });
    illegal(game, 'p1', { type: 'bid', amount: 9 });
    illegal(game, 'p1', { type: 'bid', amount: 1501 });
    act(game, 'p1', { type: 'bid', amount: 10 }, { ...dice(), now: 12_000 });
    expect(game.state.auction?.endsAt).toBe(20_000);
    illegal(game, 'p1', { type: 'bid', amount: 30 });
    illegal(game, 'p1', { type: 'passAuction' });
    illegal(game, 'p0', { type: 'bid', amount: 19 });
    illegal(game, 'p0', { type: 'mortgage', tile: G1[0] });
    act(game, 'p0', { type: 'bid', amount: 20 });
    act(game, 'p2', { type: 'passAuction' });
    illegal(game, 'p2', { type: 'bid', amount: 100 });
    const events = act(game, 'p1', { type: 'passAuction' });
    expect(find(events, 'sold')).toMatchObject({ p: 'p0', price: 20 });
    expect(game.state).toMatchObject({ phase: 'end', auction: null, deadline: 91_000 });
    expect(me(game).cash).toBe(1480);
  });

  it('times out, sold or unsold', () => {
    const game = open();
    expect(expire(game, { ...dice(), now: 15_999 })).toEqual([]);
    expect(find(expire(game, { ...dice(), now: 16_000 }), 'unsold')).toBeDefined();
    const sold = open();
    act(sold, 'p2', { type: 'bid', amount: 50 });
    expect(find(expire(sold, { ...dice(), now: 16_000 }), 'sold')?.p).toBe('p2');
  });

  it('gives at least 30 seconds after a short turn', () => {
    const game = start(2, { turnSeconds: 15 });
    landOn(game, G1[0]);
    act(game, 'p0', { type: 'pass' });
    expire(game, { ...dice(), now: 16_000 });
    expect(game.state.deadline).toBe(46_000);
  });

  it('ends when nobody can raise', () => {
    const game = start(2);
    me(game, 'p1').cash = 25;
    landOn(game, G1[0]);
    act(game, 'p0', { type: 'pass' });
    expect(find(act(game, 'p0', { type: 'bid', amount: 20 }), 'sold')?.p).toBe('p0');
  });

  it('survives the leader and the current player leaving', () => {
    const game = open(4);
    act(game, 'p1', { type: 'bid', amount: 100 });
    act(game, 'p1', { type: 'bankrupt' });
    expect(game.state.auction).toMatchObject({ bid: 0, bidder: null });
    act(game, 'p0', { type: 'bankrupt' });
    act(game, 'p2', { type: 'bid', amount: 10 });
    act(game, 'p3', { type: 'passAuction' });
    expect(game.state).toMatchObject({ turn: 'p2', phase: 'roll', auction: null });
  });
});

describe('managing property', () => {
  it('builds evenly on a full set, on your own turn', () => {
    const game = start();
    give(game, 'p0', G1[0], G1[1]);
    illegal(game, 'p0', { type: 'build', tile: G1[0] });
    give(game, 'p0', G1[2]);
    give(game, 'p1', ...board.groups.g2.tiles);
    const events = act(game, 'p0', { type: 'build', tile: G1[0] });
    expect(find(events, 'build')).toMatchObject({ level: 1 });
    expect(me(game).stats.built).toBe(1);
    illegal(game, 'p0', { type: 'build', tile: G1[0] });
    illegal(game, 'p1', { type: 'build', tile: board.groups.g2.tiles[0] });
    illegal(game, 'p0', { type: 'mortgage', tile: G1[1] });
    act(game, 'p0', { type: 'unbuild', tile: G1[0] });
    expect(game.state.owned[G1[0]].level).toBe(0);
  });

  it('mortgages, redeems and sells, also on somebody else\'s turn', () => {
    const game = start();
    const [tile] = G1;
    give(game, 'p1', tile);
    act(game, 'p1', { type: 'mortgage', tile });
    expect(me(game, 'p1').cash).toBe(1500 + Math.floor(price(tile) / 2));
    illegal(game, 'p1', { type: 'sell', tile });
    act(game, 'p1', { type: 'redeem', tile });
    expect(me(game, 'p1').cash).toBe(1500 + Math.floor(price(tile) / 2) - redeemCost(ownable(game, tile)!));
    act(game, 'p1', { type: 'sell', tile });
    expect(game.state.owned[tile]).toBeUndefined();
    const off = start(2, { mortgage: false });
    give(off, 'p0', tile);
    illegal(off, 'p0', { type: 'mortgage', tile });
  });
});

describe('trades', () => {
  const offer = (to: string, give: Partial<TradeSide>, want: Partial<TradeSide>, more = {}): GameAction =>
    ({ type: 'offer', to, give: { ...NONE, ...give }, want: { ...NONE, ...want }, note: '', ...more });

  it('swaps cash, tiles, cards and mortgages', () => {
    const game = start();
    give(game, 'p1', G1[0]);
    game.state.owned[G1[0]].mortgaged = true;
    me(game).freeCards = 1;
    act(game, 'p0', offer('p1', { cash: 100, freeCards: 1 }, { tiles: [G1[0]] }, { note: 'x'.repeat(200) }));
    const [trade] = game.state.trades;
    expect(trade.note).toHaveLength(120);
    illegal(game, 'p0', { type: 'accept', trade: trade.id });
    illegal(game, 'p2', { type: 'accept', trade: trade.id });
    illegal(game, 'p2', { type: 'decline', trade: trade.id });
    act(game, 'p1', { type: 'accept', trade: trade.id });
    expect(game.state.owned[G1[0]]).toMatchObject({ owner: 'p0', mortgaged: true });
    expect(me(game)).toMatchObject({ cash: 1400, freeCards: 0 });
    expect(me(game, 'p1')).toMatchObject({ cash: 1600, freeCards: 1 });
    expect(game.state.trades).toEqual([]);
  });

  it('rejects nonsense', () => {
    const game = start();
    give(game, 'p1', ...G1);
    game.state.owned[G1[1]].level = 1;
    illegal(game, 'p0', offer('p1', {}, {}));
    illegal(game, 'p0', offer('p0', { cash: 1 }, {}));
    illegal(game, 'p0', offer('nobody', { cash: 1 }, {}));
    illegal(game, 'p0', offer('__proto__', { cash: 1 }, {}));
    illegal(game, 'p0', offer('p1', { cash: 1501 }, {}));
    illegal(game, 'p0', offer('p1', { cash: -5 }, {}));
    illegal(game, 'p0', offer('p1', { cash: 1.5 }, {}));
    illegal(game, 'p0', offer('p1', { freeCards: 1 }, {}));
    illegal(game, 'p0', offer('p1', { cash: 5 }, { tiles: [G1[0]] }));
    illegal(game, 'p0', offer('p1', { cash: 5 }, { tiles: [0] }));
    illegal(game, 'p0', { type: 'offer', to: 'p1', give: null, want: 3, note: '' });
  });

  it('allows four open offers, counter-offers and withdrawing', () => {
    const game = start();
    for (let i = 1; i <= 4; i++) act(game, 'p0', offer('p1', { cash: i }, {}), dice(i));
    illegal(game, 'p0', offer('p1', { cash: 9 }, {}));
    const [first, second] = game.state.trades;
    illegal(game, 'p2', offer('p0', { cash: 9 }, {}, { replaces: first.id }));
    const events = act(game, 'p1', offer('p0', { cash: 9 }, {}, { replaces: first.id }), dice(6));
    expect(game.state.trades.some((t) => t.id === first.id)).toBe(false);
    const answer = game.state.trades.at(-1)!;
    expect(answer).toMatchObject({ from: 'p1', to: 'p0', replaces: first.id });
    expect(events).toEqual([{ e: 'offer', trade: answer }]); // the old one is answered, not lapsed
    expect(act(game, 'p0', { type: 'decline', trade: second.id })).toEqual([{ e: 'decline', p: 'p0', trade: second }]);
    expect(act(game, 'p0', { type: 'decline', trade: answer.id })).toEqual([{ e: 'decline', p: 'p0', trade: answer }]);
  });

  it('only the receiver looks at an offer, once and at any time; the log keeps it as it was', () => {
    const game = start();
    const offered = find(act(game, 'p0', offer('p1', { cash: 5 }, {})), 'offer')!;
    const { id } = game.state.trades[0];
    expect(offered.trade).toEqual(game.state.trades[0]);
    game.state.trades[0].give.cash = 6;
    landOn(game, G1[0]);
    act(game, 'p0', { type: 'pass' });
    expect(game.state.phase).toBe('auction');
    for (const other of ['p0', 'p2', 'watcher']) illegal(game, other, { type: 'look', trade: id });
    illegal(game, 'p1', { type: 'look', trade: 'x' });
    const events = act(game, 'p1', { type: 'look', trade: id });
    expect(events).toEqual([{ e: 'look', trade: game.state.trades[0] }]);
    illegal(game, 'p1', { type: 'look', trade: id });
    game.state.trades[0].give.cash = 7;
    expect([offered, find(events, 'look')!].map(({ trade }) => [trade.give.cash, trade.seen])).toEqual([[5, undefined], [6, true]]);
  });

  it('logs offers that fall through, right after what caused it', () => {
    const after = (cause: (game: ServerGame) => GameEvent[]) => {
      const game = start();
      give(game, 'p0', ...G1);
      act(game, 'p0', offer('p1', { tiles: [G1[0]] }, { cash: 10 }), dice(1));
      act(game, 'p2', offer('p0', { cash: 20 }, { tiles: [G1[0]] }), dice(2));
      act(game, 'p1', offer('p2', { cash: 30 }, {}), dice(3)); // nothing to do with it
      const [first, second, third] = game.state.trades;
      const events = cause(game);
      expect(events.slice(1, 3)).toEqual([{ e: 'lapsed', trade: first }, { e: 'lapsed', trade: second }]);
      expect(game.state.trades).toEqual([third]);
      return events.map((ev) => ev.e);
    };
    expect(after((game) => act(game, 'p0', { type: 'mortgage', tile: G1[0] }))).toEqual(['mortgage', 'lapsed', 'lapsed']);
    expect(after((game) => act(game, 'p0', { type: 'build', tile: G1[1] }))).toEqual(['build', 'lapsed', 'lapsed']);
    expect(after((game) => act(game, 'p0', { type: 'sell', tile: G1[0] }))).toEqual(['sell', 'lapsed', 'lapsed']);
    expect(after((game) => act(game, 'p0', { type: 'bankrupt' }))).toEqual(['bankrupt', 'lapsed', 'lapsed', 'turn']);
    expect(after((game) => removePlayer(game, 'p0', 'left', dice()))).toEqual(['bankrupt', 'lapsed', 'lapsed', 'turn']);
  });

  it('drops deals that became impossible, and none go through during an auction', () => {
    const game = start();
    give(game, 'p1', G1[0]);
    act(game, 'p0', offer('p1', { cash: 100 }, { tiles: [G1[0]] }), dice(1));
    act(game, 'p2', offer('p1', { cash: 100 }, { tiles: [G1[0]] }), dice(2));
    landOn(game, G1[1]);
    act(game, 'p0', { type: 'pass' });
    const [first, second] = game.state.trades;
    illegal(game, 'p1', { type: 'accept', trade: first.id });
    expire(game, { ...dice(), now: 1e6 });
    expect(act(game, 'p1', { type: 'accept', trade: first.id })).toEqual([{ e: 'trade', trade: first }, { e: 'lapsed', trade: second }]);
    expect(game.state.trades).toEqual([]);
  });

  it('withdraws offers when a square in them is mortgaged, or a new floor locks its set', () => {
    const game = start();
    give(game, 'p0', ...G1);
    act(game, 'p0', offer('p1', { tiles: [G1[0]] }, { cash: 100 }), dice(1));
    act(game, 'p0', offer('p1', { tiles: [G1[1]] }, { cash: 100 }), dice(2));
    act(game, 'p0', { type: 'mortgage', tile: G1[0] });
    expect(game.state.trades.map((t) => t.give.tiles)).toEqual([[G1[1]]]);
    act(game, 'p0', { type: 'redeem', tile: G1[0] });
    act(game, 'p0', { type: 'build', tile: G1[0] });
    expect(game.state.trades).toEqual([]);
  });

  it('a player in debt can sell a tile to somebody', () => {
    const game = start();
    give(game, 'p0', G1[0]);
    me(game).cash = -50;
    act(game, 'p0', offer('p1', { tiles: [G1[0]] }, { cash: 80 }));
    act(game, 'p1', { type: 'accept', trade: game.state.trades[0].id });
    expect(me(game).cash).toBe(30);
  });
});

describe('time', () => {
  it('others can grant five extra minutes per turn', () => {
    const game = start();
    illegal(game, 'p0', { type: 'grantTime' });
    for (let i = 0; i < 5; i++) act(game, 'p1', { type: 'grantTime' });
    illegal(game, 'p2', { type: 'grantTime' });
    expect(game.state.deadline).toBe(91_000 + 300_000);
    illegal(start(2, { turnSeconds: 0 }), 'p1', { type: 'grantTime' });
  });

  it('a missed deadline hands the turn to the autopilot', () => {
    const game = start();
    expect(expire(game, dice())).toEqual([]);
    expect(expire(game, { ...dice(), now: 91_000 })).toEqual([{ e: 'away', p: 'p0' }]);
    expect(game.state.deadline).toBe(181_000);
    expect(botMove(game, 'p0', Math.random)).toEqual({ type: 'roll' });
    expect(setAway(game, 'p0', false)).toEqual([{ e: 'back', p: 'p0' }]);
    expect(setAway(game, 'p0', false)).toEqual([]);
  });
});

describe('leaving and winning', () => {
  it('bankruptcy empties the tiles and passes the turn; the last one wins', () => {
    const game = start();
    give(game, 'p0', ...G1);
    act(game, 'p1', { type: 'offer', to: 'p0', give: { ...NONE, cash: 5 }, want: NONE, note: '' });
    me(game).cash = -10;
    expect(find(act(game, 'p0', { type: 'bankrupt' }), 'bankrupt')?.why).toBe('debt');
    expect(game.state).toMatchObject({ turn: 'p1', owned: {}, trades: [] });
    expect(me(game)).toMatchObject({ out: true, place: 3, outRound: 1 });
    illegal(game, 'p0', { type: 'offer', to: 'p1', give: { ...NONE }, want: { ...NONE, cash: 5 }, note: '' });
    const events = removePlayer(game, 'p2', 'left', dice());
    expect(find(events, 'win')).toEqual({ e: 'win', p: 'p1', why: 'last' });
    expect(game.state).toMatchObject({ phase: 'over', winner: 'p1', endedAt: 1000 });
    expect(game.state.order.map((id) => me(game, id).place)).toEqual([3, 1, 2]);
    expect(removePlayer(game, 'p1', 'left', dice())).toEqual([]);
    illegal(game, 'p1', { type: 'roll' });
  });

  it('after the last round the richest wins', () => {
    const game = start(3, { maxRounds: 1 });
    give(game, 'p1', ...G1);
    me(game, 'p2').cash = 100;
    act(game, 'p0', { type: 'offer', to: 'p1', give: { ...NONE, cash: 5 }, want: NONE, note: '' });
    const open = game.state.trades[0];
    for (const id of ['p0', 'p1', 'p2']) {
      landOn(game, board.corners.lift);
      if (id === 'p2') expect(netWorth(game, 'p1')).toBeGreaterThan(1500);
      const events = act(game, id, { type: 'endTurn' });
      if (id !== 'p2') continue;
      expect(find(events, 'lapsed')).toEqual({ e: 'lapsed', trade: open });
      expect(find(events, 'win')).toEqual({ e: 'win', p: 'p1', why: 'rounds' });
    }
    expect(game.state.trades).toEqual([]);
    expect(game.state.order.map((id) => me(game, id).place)).toEqual([2, 1, 3]);
    expect(game.state.history).toHaveLength(2);
  });

  it('puts up a notice every fourth round for one round, never the same twice', () => {
    const game = start(2, { notices: true });
    const seen: (string | null)[] = [];
    for (let i = 0; i < 80; i++) {
      landOn(game, board.corners.lift);
      const cash = me(game).cash;
      const events = act(game, game.state.turn, { type: 'endTurn' }, { now: 0, rng: Math.random });
      if (!find(events, 'round')) continue;
      expect(game.state.notice !== null).toBe(game.state.round % 4 === 0);
      if (game.state.notice) seen.push(game.state.notice);
      if (game.state.round % 4 === 1) expect(find(events, 'noticeEnd')).toBeDefined();
      if (game.state.notice === 'roof') expect(me(game).cash).toBe(cash - 50);
    }
    expect(seen).toHaveLength(10);
    seen.forEach((id, i) => expect(id).not.toBe(seen[i - 1]));
  });
});

describe('bot', () => {
  const bots = (count = 3) => {
    const game = start(count);
    for (const p of Object.values(game.state.players)) p.isBot = true;
    return game;
  };

  it('looks first, then refuses to give a set away cheaply but takes a fair price', () => {
    const game = bots();
    give(game, 'p0', G1[0], G1[1]);
    give(game, 'p1', G1[2]);
    const ask = (cash: number) => {
      const copy = structuredClone(game);
      act(copy, 'p0', { type: 'offer', to: 'p1', give: { ...NONE, cash }, want: { ...NONE, tiles: [G1[2]] }, note: '' });
      const look = botMove(copy, 'p1', Math.random)!;
      expect(look).toEqual({ type: 'look', trade: copy.state.trades[0].id });
      act(copy, 'p1', look);
      return botMove(copy, 'p1', Math.random)?.type;
    };
    expect(ask(price(G1[2]) + 10)).toBe('decline');
    expect(ask(price(G1[2]) * 3)).toBe('accept');
  });

  it('proposes a deal that completes a set, once per turn', () => {
    const game = bots();
    give(game, 'p0', G1[0], G1[1]);
    give(game, 'p1', G1[2]);
    landOn(game, board.corners.lift);
    const move = botMove(game, 'p0', () => 0)!;
    expect(move).toMatchObject({ type: 'offer', to: 'p1', want: { tiles: [G1[2]] } });
    act(game, 'p0', move);
    act(game, 'p1', botMove(game, 'p1', () => 0)!); // looks
    act(game, 'p1', botMove(game, 'p1', () => 0)!);
    expect(ownsSet(game, 'p0', G1[0])).toBe(true);
    game.state.owned[G1[2]].owner = 'p1';
    expect(botMove(game, 'p0', () => 0)).toEqual({ type: 'endTurn' });
  });

  it('as autopilot it declines offers without looking and starts none', () => {
    const game = start();
    give(game, 'p0', G1[0], G1[1]);
    give(game, 'p1', G1[2]);
    landOn(game, board.corners.lift);
    expect(botMove(game, 'p0', () => 0)?.type).toBe('endTurn');
    act(game, 'p1', { type: 'offer', to: 'p0', give: { ...NONE, cash: 1000 }, want: NONE, note: '' });
    expect(botMove(game, 'p0', () => 0)?.type).toBe('decline');
  });

  it('pays its debts from property before giving up', () => {
    const game = bots();
    give(game, 'p0', ...G1);
    for (const i of G1) game.state.owned[i].level = 1;
    me(game).cash = -120;
    let steps = 0;
    while (me(game).cash < 0) {
      if (++steps > 20) throw new Error('bot is going in circles');
      act(game, 'p0', botMove(game, 'p0', Math.random)!);
    }
    expect(me(game).out).toBe(false);
    me(game).cash = -5000;
    expect(botMove(game, 'p0', Math.random)).toEqual({ type: 'bankrupt' });
  });
});
