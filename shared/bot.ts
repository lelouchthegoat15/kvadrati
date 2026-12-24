// Decides one move at a time, for bots and as autopilot for people who are away.
// Everything is judged by one number: what a pile of tiles is worth to its owner (see worthOf).
import {
  alive, buildCost, isTradePossible, LIFT_FEE, maxCash, ownable, ownerOf, ownsSet, redeemCost, rentOf, siblings, tilesOf, whyNotBuild,
  whyNotMortgage, whyNotRedeem, whyNotSell, whyNotTrade, whyNotUnbuild,
} from './queries.ts';
import type { Game, GameAction, PlayerState, TradeSide } from './types.ts';

const FREE_CARD_VALUE = 40;
const SOLID_FLOORS = 3; // the third floor is where rent jumps; higher ones come after every set has it
const OFFER_CHANCE = 0.4;
const MIN_GAIN = 40; // deals below this are not worth anyone's time
const FAIR_SHARE = 0.4; // least part of the other side's gain that makes a deal acceptable
const DANGEROUS_RENT = 350;

// ---------------------------------------------------------------- what things are worth

const families = (game: Game) => [
  ...game.board.groupOrder.map((id) => game.board.groups[id].tiles), game.board.airports, game.board.companies,
];

/** Value of the tiles somebody holds within one set. */
function familyWorth(game: Game, family: number[], has: (i: number) => boolean): number {
  const mine = family.filter(has);
  const n = mine.length;
  if (!n) return 0;
  const { kind } = game.board.tiles[mine[0]];
  let factor: number;
  if (kind === 'airport') factor = Math.min(2.2, 0.75 + 0.25 * n);
  else if (kind === 'company') factor = Math.min(1.6, 0.8 + 0.2 * n);
  else factor = n === family.length ? 2.4 : 1 + (0.3 * (n - 1)) / (family.length - 1);
  return mine.reduce((sum, i) => {
    const tile = ownable(game, i)!;
    return sum + tile.price * factor - (game.state.owned[i]?.mortgaged ? redeemCost(tile) : 0);
  }, 0);
}

/** How much richer the player gets by receiving and giving these tiles. */
function tileGain(game: Game, player: string, get: number[], give: number[]): number {
  const before = (i: number) => ownerOf(game, i) === player;
  const after = (i: number) => (before(i) && !give.includes(i)) || get.includes(i);
  return families(game)
    .filter((family) => family.some((i) => get.includes(i) || give.includes(i)))
    .reduce((sum, family) => sum + familyWorth(game, family, after) - familyWorth(game, family, before), 0);
}

/** What a free tile is worth to the player, including keeping it away from someone who needs it. */
function valueOf(game: Game, player: string, index: number): number {
  const mine = tileGain(game, player, [index], []);
  const rivals = alive(game).filter((id) => id !== player).map((id) => tileGain(game, id, [index], []));
  return mine + 0.3 * Math.max(0, Math.max(...rivals) - mine);
}

const topRent = (game: Game, player: string) =>
  Math.max(0, ...Object.keys(game.state.owned).map(Number)
    .filter((i) => ownerOf(game, i) !== player).map((i) => rentOf(game, i)));

/** Cash to keep at hand: more when the board gets expensive. */
const reserveOf = (game: Game, player: string) => Math.min(700, 60 + Math.round(topRent(game, player) * 0.45));

// ---------------------------------------------------------------- the move

export function botMove(game: Game, player: string, rng: () => number): GameAction | null {
  const { state: s } = game;
  const p = s.players[player];
  if (!p || p.out || s.phase === 'over') return null;
  if (s.phase === 'auction') return bid(game, p);
  const answer = answerOffer(game, p);
  if (answer) return answer;
  if (s.turn !== player) return null;

  if (s.phase === 'buy') return buyOrPass(game, p);
  if (p.cash < 0) return raiseCash(game, p);
  const improvement = redeem(game, p) ?? build(game, p);
  if (improvement) return improvement;
  if (s.phase === 'roll') return withdrawOffer(game, p) ?? leaveLift(game, p) ?? { type: 'roll' };
  return propose(game, p, rng) ?? { type: 'endTurn' };
}

function buyOrPass(game: Game, p: PlayerState): GameAction {
  const { price } = ownable(game, p.pos)!;
  const value = valueOf(game, p.id, p.pos);
  // A tile that completes or breaks a set is worth running low on cash for.
  const keep = value > price * 1.4 ? 0 : reserveOf(game, p.id);
  return p.cash - price >= keep ? { type: 'buy' } : { type: 'pass' };
}

function bid(game: Game, p: PlayerState): GameAction | null {
  const auction = game.state.auction!;
  if (auction.bidder === p.id || auction.passed.includes(p.id)) return null;
  const value = valueOf(game, p.id, auction.tile);
  const limit = Math.floor(Math.min(value * 0.95, p.cash - reserveOf(game, p.id) * 0.4));
  const least = auction.bid + 10;
  if (limit < least) return { type: 'passAuction' };
  const step = Math.floor((limit - least) / 40) * 10;
  return { type: 'bid', amount: least + step };
}

function leaveLift(game: Game, p: PlayerState): GameAction | null {
  if (p.stuck === null || topRent(game, p.id) >= DANGEROUS_RENT) return null;
  if (p.freeCards) return { type: 'useFreeCard' };
  return p.cash >= LIFT_FEE + reserveOf(game, p.id) ? { type: 'payLift' } : null;
}

// ---------------------------------------------------------------- money and floors

const cheapestFirst = (game: Game) => (a: number, b: number) => ownable(game, a)!.price - ownable(game, b)!.price;

function raiseCash(game: Game, p: PlayerState): GameAction {
  if (maxCash(game, p.id) < 0) return { type: 'bankrupt' };
  const mine = tilesOf(game, p.id).sort(cheapestFirst(game));
  const loose = mine.find((i) => !ownsSet(game, p.id, i) && !whyNotMortgage(game, p.id, i));
  if (loose !== undefined) return { type: 'mortgage', tile: loose };
  const floors = mine.find((i) => !whyNotUnbuild(game, p.id, i));
  if (floors !== undefined) return { type: 'unbuild', tile: floors };
  const inSet = mine.find((i) => !whyNotMortgage(game, p.id, i));
  if (inSet !== undefined) return { type: 'mortgage', tile: inSet };
  const sellable = mine.find((i) => !whyNotSell(game, p.id, i));
  return sellable !== undefined ? { type: 'sell', tile: sellable } : { type: 'bankrupt' };
}

function redeem(game: Game, p: PlayerState): GameAction | null {
  const spare = p.cash - reserveOf(game, p.id);
  const affordable = tilesOf(game, p.id).filter((i) =>
    !whyNotRedeem(game, p.id, i) && redeemCost(ownable(game, i)!) <= (ownsSet(game, p.id, i) ? spare : spare / 2));
  if (!affordable.length) return null;
  const tile = affordable.find((i) => ownsSet(game, p.id, i)) ?? affordable[0];
  return { type: 'redeem', tile };
}

function build(game: Game, p: PlayerState): GameAction | null {
  const spare = p.cash - reserveOf(game, p.id);
  const level = (i: number) => game.state.owned[i].level;
  const options = tilesOf(game, p.id).filter((i) =>
    !whyNotBuild(game, p.id, i) && buildCost(game, i) <= spare
    && level(i) === Math.min(...siblings(game, i).map(level)));
  if (!options.length) return null;
  const payback = (i: number) => {
    const tile = game.board.tiles[i];
    if (tile.kind !== 'property') return 0;
    const extra = (tile.rents[level(i) + 1] - tile.rents[level(i)]) / buildCost(game, i);
    return level(i) < SOLID_FLOORS ? extra + 100 : extra;
  };
  return { type: 'build', tile: options.reduce((a, b) => (payback(b) > payback(a) ? b : a)) };
}

// ---------------------------------------------------------------- deals

const sideValue = (side: TradeSide) => side.cash + side.freeCards * FREE_CARD_VALUE;

/** Is this deal good enough for `me`? */
function likes(game: Game, me: string, other: string, get: TradeSide, give: TradeSide): boolean {
  const money = sideValue(get) - sideValue(give);
  const myGain = tileGain(game, me, get.tiles, give.tiles) + money;
  const theirGain = tileGain(game, other, give.tiles, get.tiles) - money;
  return myGain >= Math.max(MIN_GAIN / 2, theirGain * FAIR_SHARE);
}

function answerOffer(game: Game, p: PlayerState): GameAction | null {
  const trade = game.state.trades.find((t) => t.to === p.id);
  if (!trade) return null;
  if (p.isBot && !trade.seen) return { type: 'look', trade: trade.id }; // the answer is its next step
  const yes = p.isBot && isTradePossible(game, trade) && likes(game, p.id, trade.from, trade.give, trade.want);
  return { type: yes ? 'accept' : 'decline', trade: trade.id };
}

/** Offers are made at the end of a turn, so any still open before rolling is a turn old. */
function withdrawOffer(game: Game, p: PlayerState): GameAction | null {
  const old = p.isBot && game.state.trades.find((t) => t.from === p.id);
  return old ? { type: 'decline', trade: old.id } : null;
}

/** What each bot has already tried, so that nobody is asked the same thing twice. Losing it is harmless. */
interface Memory { turnNo: number; sent: Set<string> }
const memories = new WeakMap<Game, Map<string, Memory>>();

function memoryOf(game: Game, player: string): Memory {
  let players = memories.get(game);
  if (!players) memories.set(game, (players = new Map()));
  let memory = players.get(player);
  if (!memory) players.set(player, (memory = { turnNo: 0, sent: new Set() }));
  return memory;
}

const round10 = (n: number) => Math.round(n / 10) * 10;

function propose(game: Game, p: PlayerState, rng: () => number): GameAction | null {
  const { state: s } = game;
  if (!p.isBot || s.trades.some((t) => t.from === p.id)) return null;
  const memory = memoryOf(game, p.id);
  if (memory.turnNo === s.turnNo) return null;
  memory.turnNo = s.turnNo;
  if (rng() > OFFER_CHANCE) return null;

  const budget = Math.max(0, p.cash - Math.round(reserveOf(game, p.id) * 0.5));
  const myTiles = tilesOf(game, p.id).filter((i) => !whyNotTrade(game, p.id, i));
  let best: { gain: number; key: string; action: GameAction } | null = null;

  for (const family of families(game)) {
    if (!family.some((i) => ownerOf(game, i) === p.id)) continue;
    for (const to of alive(game)) {
      if (to === p.id) continue;
      const wanted = family.filter((i) => ownerOf(game, i) === to && !whyNotTrade(game, to, i));
      if (!wanted.length) continue;
      // Pay with cash alone, or swap for one of my tiles from another set.
      for (const mine of [[], ...myTiles.filter((i) => !family.includes(i)).map((i) => [i])]) {
        const myGain = tileGain(game, p.id, wanted, mine);
        const theirGain = tileGain(game, to, mine, wanted);
        if (myGain + theirGain < 2 * MIN_GAIN) continue;
        // Cash evens things out, as far as the purse allows.
        const cash = round10((myGain - theirGain) / 2);
        const pay = Math.min(Math.max(0, cash), Math.floor(budget / 10) * 10);
        const ask = Math.min(Math.max(0, -cash), Math.floor(Math.max(0, s.players[to].cash) / 20) * 10);
        const give = { cash: pay, tiles: mine, freeCards: 0 };
        const want = { cash: ask, tiles: wanted, freeCards: 0 };
        const gain = myGain - pay + ask;
        const key = `${to}|${mine}|${wanted}|${Math.round((pay - ask) / 100)}`;
        if ((best && gain <= best.gain) || memory.sent.has(key)) continue;
        if (!likes(game, p.id, to, want, give) || !likes(game, to, p.id, give, want)) continue;
        best = { gain, key, action: { type: 'offer', to, give, want, note: '' } };
      }
    }
  }
  if (!best) return null;
  memory.sent.add(best.key);
  return best.action;
}
