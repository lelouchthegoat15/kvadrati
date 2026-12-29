// The rules. Pure logic on plain JSON: the server calls it, nothing here knows about sockets or time.
import type { AdminChange } from './admin.ts';
import { NOTICE_EVERY, NOTICES } from './notices.ts';
import {
  alive, buildCost, isOwnable, LIFT_FEE, isTradePossible, MAX_GRANTS, MAX_LIFT_TRIES, MIN_RAISE, mortgageValue, netWorth, noticeEffect, ownable, ownerOf, ownsSet,
  redeemCost, rentOf, sellValue, siblings, tilesOf, TOWER, unbuildRefund, whyNotBuild, whyNotMortgage, whyNotRedeem, whyNotSell,
  whyNotUnbuild,
} from './queries.ts';
import type {
  Board, CardEffect, DeckId, Game, GameAction, GameEvent, GameSettings, PlayerState, Seat, Trade, TradeSide,
} from './types.ts';

export interface Ctx { now: number; rng: () => number }

export interface ServerGame extends Game {
  decks: Record<DeckId, string[]>; // card ids still to be drawn; secret
  lastNotice: string | null;
}

const AUCTION_MS = 15_000;
const AFTER_BID_MS = 8_000;
const AFTER_AUCTION_S = 30;
const GRANT_MS = 60_000;
const MAX_OFFERS = 4;
const MAX_NOTE = 120;
// Custom decks can send a player back and forth between two card tiles forever.
const MAX_CARD_CHAIN = 10;

function shuffle<T>(items: T[], rng: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const pick = <T>(items: T[], rng: () => number) => items[Math.floor(rng() * items.length)];

const freshDeck = (board: Board, deck: DeckId, rng: () => number) =>
  shuffle(board.decks[deck].cards.map((c) => c.id), rng);

export function newGame(board: Board, settings: GameSettings, seats: Seat[], ctx: Ctx): { game: ServerGame; events: GameEvent[] } {
  const ids = seats.map((s) => s.id);
  const order = settings.randomOrder ? shuffle(ids, ctx.rng) : ids;
  const players: Record<string, PlayerState> = {};
  for (const seat of seats) {
    players[seat.id] = {
      ...seat, cash: settings.startingCash, pos: board.corners.start, stuck: null, freeCards: 0, skip: false,
      out: false, outRound: null, place: null, away: false,
      stats: { turns: 0, laps: 0, rentPaid: 0, rentEarned: 0, taxesPaid: 0, bought: 0, built: 0, trades: 0, timesStuck: 0 },
    };
  }
  const game: ServerGame = {
    board, settings,
    decks: { phone: freshDeck(board, 'phone', ctx.rng), chat: freshDeck(board, 'chat', ctx.rng) },
    lastNotice: null,
    state: {
      phase: 'roll', turn: order[0], order, round: 1, turnNo: 0, dice: null, doubles: 0, players, owned: {}, pot: 0,
      auction: null, trades: [], notice: null, deadline: null, granted: 0, history: [], visits: {},
      winner: null, startedAt: ctx.now, endedAt: null,
    },
  };
  const run: Run = { g: game, ctx, events: [{ e: 'start', random: settings.randomOrder }], cards: 0 };
  snapshot(run);
  startTurn(run, order[0]);
  return { game, events: run.events };
}

/** One change in progress: a private copy of the game plus the events so far. */
interface Run { g: ServerGame; ctx: Ctx; events: GameEvent[]; cards: number }

/** Works on a copy and keeps it only when `change` says it was legal. */
function attempt(game: ServerGame, ctx: Ctx, change: (run: Run) => boolean): GameEvent[] | null {
  const run: Run = {
    g: { ...game, state: structuredClone(game.state), decks: { ...game.decks } }, ctx, events: [], cards: 0,
  };
  if (!change(run)) return null;
  Object.assign(game, run.g);
  return run.events;
}

// ---------------------------------------------------------------- turns and rounds

const turnDeadline = (run: Run, atLeast = 0) => {
  const { turnSeconds } = run.g.settings;
  return turnSeconds ? run.ctx.now + Math.max(turnSeconds, atLeast) * 1000 : null;
};

function snapshot({ g }: Run) {
  const worth = Object.fromEntries(g.state.order.map((id) => [id, netWorth(g, id)]));
  g.state.history.push({ round: g.state.round, worth });
}

function startTurn(run: Run, id: string) {
  const s = run.g.state;
  s.turn = id;
  s.turnNo++;
  s.phase = 'roll';
  s.dice = null;
  s.doubles = 0;
  s.granted = 0;
  s.deadline = turnDeadline(run);
  s.players[id].stats.turns++;
  run.events.push({ e: 'turn', p: id });
}

function nextTurn(run: Run) {
  const s = run.g.state;
  for (let i = s.order.indexOf(s.turn) + 1; ; i++) {
    if (i === s.order.length) {
      startRound(run);
      if (s.phase === 'over') return;
      i = 0;
    }
    const p = s.players[s.order[i]];
    if (p.out) continue;
    if (!p.skip) return startTurn(run, p.id);
    p.skip = false;
    run.events.push({ e: 'skip', p: p.id });
  }
}

function startRound(run: Run) {
  const { g, ctx, events } = run;
  const s = g.state;
  const { maxRounds, notices } = g.settings;
  if (maxRounds > 0 && s.round >= maxRounds) return finish(run, 'rounds');
  s.round++;
  events.push({ e: 'round', n: s.round });
  snapshot(run);
  if (s.notice) {
    s.notice = null;
    events.push({ e: 'noticeEnd' });
  }
  if (!notices || s.round % NOTICE_EVERY) return;
  const notice = pick(NOTICES.filter((n) => n.id !== g.lastNotice), ctx.rng);
  s.notice = g.lastNotice = notice.id;
  events.push({ e: 'notice', id: notice.id });
  const { cashAll } = notice.effect;
  if (!cashAll) return;
  for (const id of alive(g)) {
    s.players[id].cash += cashAll;
    events.push({ e: 'cash', p: id, amount: cashAll });
  }
}

function finish(run: Run, why: 'last' | 'rounds') {
  const { g, ctx, events } = run;
  const s = g.state;
  const ranking = alive(g).sort((a, b) => netWorth(g, b) - netWorth(g, a));
  ranking.forEach((id, i) => { s.players[id].place = i + 1; });
  s.winner = ranking[0];
  s.phase = 'over';
  s.auction = null;
  dropDeadTrades(run, () => true);
  s.deadline = null;
  s.endedAt = ctx.now;
  snapshot(run);
  events.push({ e: 'win', p: ranking[0], why });
}

/** The tile is dealt with: roll again after doubles, otherwise wrap up the turn. */
function settle({ g }: Run) {
  const s = g.state;
  const p = s.players[s.turn];
  s.phase = s.doubles > 0 && p.stuck === null && !p.skip ? 'roll' : 'end';
}

// ---------------------------------------------------------------- moving and landing

/** Taxes, fines and fees. */
function payBank({ g }: Run, p: PlayerState, amount: number) {
  p.cash -= amount;
  p.stats.taxesPaid += amount;
  if (g.settings.holidayCash) g.state.pot += amount;
}

function roll(run: Run, p: PlayerState) {
  const { g, ctx, events } = run;
  const s = g.state;
  const die = () => 1 + Math.floor(ctx.rng() * 6);
  const d: [number, number] = [die(), die()];
  const same = d[0] === d[1];
  s.dice = d;
  s.phase = 'end';
  events.push({ e: 'dice', p: p.id, d });

  if (p.stuck === null) {
    s.doubles = same ? s.doubles + 1 : 0;
    if (s.doubles === 3) return getStuck(run, p, 'doubles');
  } else if (same) {
    p.stuck = null;
    events.push({ e: 'free', p: p.id, how: 'doubles' });
  } else if (++p.stuck < MAX_LIFT_TRIES) {
    events.push({ e: 'stillStuck', p: p.id, tries: p.stuck });
    return;
  } else {
    p.stuck = null;
    payBank(run, p, LIFT_FEE);
    events.push({ e: 'free', p: p.id, how: 'forced' });
  }
  walk(run, p, d[0] + d[1]);
  if (s.phase === 'end') settle(run);
}

function getStuck({ g, events }: Run, p: PlayerState, why: 'tile' | 'card' | 'doubles') {
  const { lift } = g.board.corners;
  p.pos = lift;
  p.stuck = 0;
  p.stats.timesStuck++;
  g.state.doubles = 0;
  g.state.visits[lift] = (g.state.visits[lift] ?? 0) + 1;
  events.push({ e: 'stuck', p: p.id, why }, { e: 'move', p: p.id, path: [lift], how: 'lift' });
}

function walk(run: Run, p: PlayerState, steps: number) {
  const { g, events } = run;
  const size = g.board.tiles.length;
  const { start } = g.board.corners;
  const dir = Math.sign(steps);
  const path = Array.from({ length: Math.abs(steps) }, (_, i) => (((p.pos + dir * (i + 1)) % size) + size) % size);
  if (!path.length) return;
  p.pos = path[path.length - 1];
  events.push({ e: 'move', p: p.id, path, how: dir > 0 ? 'walk' : 'back' });
  if (dir > 0 && path.includes(start)) {
    p.stats.laps++;
    const base = g.settings.salary * (noticeEffect(g).salary ?? 1);
    const amount = Math.round(p.pos === start ? base * 1.5 : base);
    if (amount) {
      p.cash += amount;
      events.push({ e: 'salary', p: p.id, amount });
    }
  }
  land(run, p);
}

function land(run: Run, p: PlayerState) {
  const { g, events } = run;
  const s = g.state;
  const tile = g.board.tiles[p.pos];
  s.visits[p.pos] = (s.visits[p.pos] ?? 0) + 1;

  if (isOwnable(tile)) {
    const owner = ownerOf(g, p.pos);
    if (!owner) s.phase = 'buy';
    else if (owner !== p.id) payRent(run, p, s.players[owner]);
  } else if (tile.kind === 'tax') {
    const amount = tile.mode === 'flat' ? tile.amount : Math.round((Math.max(0, p.cash) * tile.amount) / 100);
    payBank(run, p, amount);
    events.push({ e: 'tax', p: p.id, tile: tile.index, amount });
  } else if (tile.kind === 'card') {
    drawCard(run, p, tile.deck);
  } else if (tile.kind === 'holiday') {
    const pot = g.settings.holidayCash ? s.pot : 0;
    p.cash += pot;
    s.pot -= pot;
    p.skip = true;
    events.push({ e: 'holiday', p: p.id, pot });
  } else if (tile.kind === 'goToLift') {
    getStuck(run, p, 'tile');
  }
}

function payRent({ g, events }: Run, p: PlayerState, owner: PlayerState) {
  const s = g.state;
  const tile = p.pos;
  const noRent = (why: 'mortgaged' | 'lift' | 'notice') => events.push({ e: 'noRent', p: p.id, to: owner.id, tile, why });
  if (s.owned[tile].mortgaged) return noRent('mortgaged');
  if (g.settings.noRentInLift && owner.stuck !== null) return noRent('lift');
  const amount = rentOf(g, tile, s.dice![0] + s.dice![1]);
  if (!amount) return s.notice && noRent('notice');
  p.cash -= amount;
  owner.cash += amount;
  p.stats.rentPaid += amount;
  owner.stats.rentEarned += amount;
  events.push({ e: 'rent', p: p.id, to: owner.id, tile, amount });
}

function drawCard(run: Run, p: PlayerState, deck: DeckId) {
  const { g, ctx, events } = run;
  const { cards } = g.board.decks[deck];
  if (!cards.length || ++run.cards > MAX_CARD_CHAIN) return;
  const [id, ...rest] = g.decks[deck].length ? g.decks[deck] : freshDeck(g.board, deck, ctx.rng);
  g.decks[deck] = rest;
  const card = cards.find((c) => c.id === id)!;
  events.push({ e: 'card', p: p.id, deck, card });
  applyCard(run, p, card.effect);
}

function applyCard(run: Run, p: PlayerState, effect: CardEffect) {
  const { g, ctx, events } = run;
  const { board, state: s } = g;
  const others = alive(g).filter((id) => id !== p.id).map((id) => s.players[id]);
  const pay = (from: PlayerState, to: PlayerState, amount: number) => {
    from.cash -= amount;
    to.cash += amount;
    events.push({ e: 'pay', p: from.id, to: to.id, amount });
  };
  const fine = (amount: number) => {
    if (!amount) return;
    payBank(run, p, amount);
    events.push({ e: 'cash', p: p.id, amount: -amount });
  };

  switch (effect.kind) {
    case 'cash':
      if (effect.amount < 0) return fine(-effect.amount);
      p.cash += effect.amount;
      events.push({ e: 'cash', p: p.id, amount: effect.amount });
      return;
    case 'cashEach':
      for (const other of others) {
        if (effect.amount > 0) pay(other, p, effect.amount);
        else pay(p, other, -effect.amount);
      }
      return;
    case 'poorest': {
      const poorest = others.reduce((a, b) => (b.cash < a.cash ? b : a));
      if (poorest.cash < p.cash) pay(p, poorest, effect.amount);
      return;
    }
    case 'goto': {
      const size = board.tiles.length;
      const ahead = (to: number) => (to - p.pos + size) % size;
      const targets = {
        start: [board.corners.start], holiday: [board.corners.holiday], airport: board.airports, company: board.companies,
        random: board.tiles.filter(isOwnable).map((t) => t.index),
      }[effect.target];
      if (!targets.length) return;
      return walk(run, p, effect.target === 'random' ? ahead(pick(targets, ctx.rng)) : Math.min(...targets.map(ahead)));
    }
    case 'steps':
      return walk(run, p, effect.steps);
    case 'stuck':
      return getStuck(run, p, 'card');
    case 'freeCard':
      p.freeCards++;
      return;
    case 'repairs':
      return fine(tilesOf(g, p.id).reduce((sum, i) => {
        const { level } = s.owned[i];
        return sum + (level === TOWER ? effect.perTower : level * effect.perFloor);
      }, 0));
    case 'nothing':
  }
}

// ---------------------------------------------------------------- auction

const minBid = (bid: number) => bid + MIN_RAISE;

function acquire({ g }: Run, id: string, tile: number, price: number) {
  const p = g.state.players[id];
  p.cash -= price;
  p.stats.bought++;
  g.state.owned[tile] = { owner: id, level: 0, mortgaged: false };
}

function startAuction(run: Run, tile: number) {
  const s = run.g.state;
  s.phase = 'auction';
  s.deadline = null;
  s.auction = { tile, bid: 0, bidder: null, endsAt: run.ctx.now + AUCTION_MS, passed: [] };
  run.events.push({ e: 'auction', tile });
  endAuctionIfDecided(run);
}

function endAuctionIfDecided(run: Run) {
  const s = run.g.state;
  const { bid, bidder, passed } = s.auction!;
  const canStillBid = alive(run.g).some((id) =>
    id !== bidder && !passed.includes(id) && s.players[id].cash >= minBid(bid));
  if (!canStillBid) endAuction(run);
}

function endAuction(run: Run) {
  const s = run.g.state;
  const { tile, bid, bidder } = s.auction!;
  s.auction = null;
  if (bidder) {
    acquire(run, bidder, tile, bid);
    run.events.push({ e: 'sold', p: bidder, tile, price: bid });
  } else {
    run.events.push({ e: 'unsold', tile });
  }
  // The player whose turn it is may have gone bankrupt while the others were bidding.
  if (s.players[s.turn].out) return nextTurn(run);
  s.deadline = turnDeadline(run, AFTER_AUCTION_S);
  settle(run);
}

// ---------------------------------------------------------------- trades

const isCount = (n: unknown): n is number => Number.isSafeInteger(n) && (n as number) >= 0;

const isSide = (side: unknown): side is TradeSide => {
  const { cash, tiles, freeCards } = (side ?? {}) as Partial<TradeSide>;
  return isCount(cash) && isCount(freeCards) && Array.isArray(tiles) && tiles.every(isCount)
    && new Set(tiles).size === tiles.length;
};

const isEmpty = (side: TradeSide) => !side.cash && !side.tiles.length && !side.freeCards;

/** Offers that something else put an end to. Call it after logging what that was. */
function dropDeadTrades({ g, events }: Run, isDead = (t: Trade) => !isTradePossible(g, t)) {
  const { trades } = g.state;
  g.state.trades = trades.filter((t) => !isDead(t));
  for (const trade of trades) if (isDead(trade)) events.push({ e: 'lapsed', trade });
}

function offer(run: Run, from: string, a: Extract<GameAction, { type: 'offer' }>): boolean {
  const { g, ctx, events } = run;
  const s = g.state;
  const { to, note, replaces } = a;
  if (typeof to !== 'string' || typeof note !== 'string' || !isSide(a.give) || !isSide(a.want)) return false;
  if (to === from || !Object.hasOwn(s.players, to) || s.players[to].out) return false;
  if (isEmpty(a.give) && isEmpty(a.want)) return false;
  const copy = ({ cash, tiles, freeCards }: TradeSide): TradeSide => ({ cash, tiles: [...tiles], freeCards });
  const trade: Trade = {
    id: `${ctx.now.toString(36)}-${Math.floor(ctx.rng() * 1e9).toString(36)}`,
    from, to, give: copy(a.give), want: copy(a.want), note: note.slice(0, MAX_NOTE), at: ctx.now,
  };
  if (!isTradePossible(g, trade)) return false;
  if (replaces !== undefined) {
    const old = s.trades.find((t) => t.id === replaces);
    if (!old || (old.from !== from && old.to !== from)) return false;
    s.trades = s.trades.filter((t) => t !== old);
    trade.replaces = replaces;
  }
  if (s.trades.filter((t) => t.from === from).length >= MAX_OFFERS) return false;
  s.trades.push(trade);
  events.push({ e: 'offer', trade: structuredClone(trade) });
  return true;
}

function accept(run: Run, id: string, tradeId: string): boolean {
  const { g, events } = run;
  const s = g.state;
  const trade = s.trades.find((t) => t.id === tradeId);
  if (!trade || trade.to !== id || s.phase === 'auction' || !isTradePossible(g, trade)) return false;
  const hand = (from: PlayerState, to: PlayerState, side: TradeSide) => {
    from.cash -= side.cash;
    to.cash += side.cash;
    from.freeCards -= side.freeCards;
    to.freeCards += side.freeCards;
    for (const i of side.tiles) s.owned[i].owner = to.id;
  };
  const from = s.players[trade.from];
  const to = s.players[trade.to];
  hand(from, to, trade.give);
  hand(to, from, trade.want);
  from.stats.trades++;
  to.stats.trades++;
  s.trades = s.trades.filter((t) => t !== trade);
  events.push({ e: 'trade', trade });
  dropDeadTrades(run);
  return true;
}

// ---------------------------------------------------------------- leaving the game

function eliminate(run: Run, id: string, why: 'debt' | 'resigned' | 'left') {
  const { g, ctx, events } = run;
  const s = g.state;
  const p = s.players[id];
  p.place = alive(g).length;
  for (const i of tilesOf(g, id)) delete s.owned[i];
  Object.assign(p, { out: true, outRound: s.round, cash: 0, freeCards: 0, stuck: null, skip: false, away: false });
  events.push({ e: 'bankrupt', p: id, why });
  dropDeadTrades(run, (t) => t.from === id || t.to === id);

  if (alive(g).length === 1) return finish(run, 'last');
  if (s.auction) {
    if (s.auction.bidder === id) {
      // Start over: those who gave up did so at a price that no longer stands.
      s.auction = { ...s.auction, bid: 0, bidder: null, passed: [], endsAt: Math.max(s.auction.endsAt, ctx.now + AFTER_BID_MS) };
    }
    return endAuctionIfDecided(run);
  }
  if (s.turn === id) nextTurn(run);
}

// ---------------------------------------------------------------- actions

function act(run: Run, id: string, a: GameAction): boolean {
  const { g, ctx, events } = run;
  const s = g.state;
  const p = s.players[id];
  const myTurn = s.turn === id;
  const inLift = myTurn && s.phase === 'roll' && p.stuck !== null;

  switch (a.type) {
    case 'roll':
      if (!myTurn || s.phase !== 'roll' || p.cash < 0) return false;
      roll(run, p);
      return true;

    case 'payLift':
      if (!inLift || p.cash < LIFT_FEE) return false;
      p.stuck = null;
      payBank(run, p, LIFT_FEE);
      events.push({ e: 'free', p: id, how: 'paid' });
      return true;

    case 'useFreeCard':
      if (!inLift || !p.freeCards) return false;
      p.stuck = null;
      p.freeCards--;
      events.push({ e: 'free', p: id, how: 'card' });
      return true;

    case 'buy': {
      if (!myTurn || s.phase !== 'buy') return false;
      const { price } = ownable(g, p.pos)!;
      if (p.cash < price) return false;
      acquire(run, id, p.pos, price);
      events.push({ e: 'buy', p: id, tile: p.pos, price });
      settle(run);
      return true;
    }

    case 'pass':
      if (!myTurn || s.phase !== 'buy') return false;
      if (g.settings.auction) startAuction(run, p.pos);
      else settle(run);
      return true;

    case 'bid': {
      const { auction } = s;
      if (!auction || !isCount(a.amount) || auction.bidder === id || auction.passed.includes(id)) return false;
      if (a.amount < minBid(auction.bid) || a.amount > p.cash) return false;
      auction.bid = a.amount;
      auction.bidder = id;
      auction.endsAt = Math.max(auction.endsAt, ctx.now + AFTER_BID_MS);
      events.push({ e: 'bid', p: id, tile: auction.tile, amount: a.amount });
      endAuctionIfDecided(run);
      return true;
    }

    case 'passAuction': {
      const { auction } = s;
      if (!auction || auction.bidder === id || auction.passed.includes(id)) return false;
      auction.passed.push(id);
      endAuctionIfDecided(run);
      return true;
    }

    case 'build':
    case 'unbuild':
    case 'mortgage':
    case 'redeem':
    case 'sell':
      return isCount(a.tile) && s.phase !== 'auction' && manage(run, p, a.type, a.tile);

    case 'offer':
      return offer(run, id, a);

    case 'look': {
      const trade = s.trades.find((t) => t.id === a.trade);
      if (!trade || trade.to !== id || trade.seen) return false;
      trade.seen = true;
      events.push({ e: 'look', trade: structuredClone(trade) });
      return true;
    }

    case 'accept':
      return accept(run, id, a.trade);

    case 'decline': {
      const trade = s.trades.find((t) => t.id === a.trade);
      if (!trade || (trade.from !== id && trade.to !== id)) return false;
      s.trades = s.trades.filter((t) => t !== trade);
      events.push({ e: 'decline', p: id, trade });
      return true;
    }

    case 'grantTime':
      if (myTurn || s.deadline === null || s.granted >= MAX_GRANTS) return false;
      s.deadline += GRANT_MS;
      s.granted++;
      events.push({ e: 'grant', p: id, to: s.turn });
      return true;

    case 'endTurn':
      if (!myTurn || s.phase !== 'end' || p.cash < 0) return false;
      nextTurn(run);
      return true;

    case 'bankrupt':
      eliminate(run, id, p.cash < 0 ? 'debt' : 'resigned');
      return true;

    default:
      return false;
  }
}

function manage(run: Run, p: PlayerState, type: 'build' | 'unbuild' | 'mortgage' | 'redeem' | 'sell', index: number): boolean {
  const { g, events } = run;
  const whyNot = {
    build: whyNotBuild, unbuild: whyNotUnbuild, mortgage: whyNotMortgage, redeem: whyNotRedeem, sell: whyNotSell,
  }[type];
  if (whyNot(g, p.id, index)) return false;
  const tile = ownable(g, index)!;
  const holding = g.state.owned[index];
  switch (type) {
    case 'build': {
      const cost = buildCost(g, index);
      p.cash -= cost;
      p.stats.built++;
      holding.level++;
      events.push({ e: 'build', p: p.id, tile: index, level: holding.level, cost });
      dropDeadTrades(run);
      return true;
    }
    case 'unbuild': {
      const refund = unbuildRefund(g, index);
      p.cash += refund;
      holding.level--;
      events.push({ e: 'unbuild', p: p.id, tile: index, level: holding.level, refund });
      return true;
    }
    case 'mortgage': {
      const amount = mortgageValue(tile);
      p.cash += amount;
      holding.mortgaged = true;
      events.push({ e: 'mortgage', p: p.id, tile: index, amount });
      // Nobody accepts a full price and gets a mortgaged square: offers with it are withdrawn.
      dropDeadTrades(run, (t) => [...t.give.tiles, ...t.want.tiles].includes(index));
      return true;
    }
    case 'redeem': {
      const amount = redeemCost(tile);
      p.cash -= amount;
      holding.mortgaged = false;
      events.push({ e: 'redeem', p: p.id, tile: index, amount });
      return true;
    }
    case 'sell': {
      const amount = sellValue(tile);
      p.cash += amount;
      delete g.state.owned[index];
      events.push({ e: 'sell', p: p.id, tile: index, amount });
      dropDeadTrades(run);
      return true;
    }
  }
}

/** The owner of the site steps in. Everybody reads about it in the log. */
function stepIn(run: Run, c: AdminChange): boolean {
  const { g, events } = run;
  const s = g.state;
  const isPlaying = (id: string) => Object.hasOwn(s.players, id) && !s.players[id].out;
  if (s.phase === 'over' || (c.type !== 'level' && c.player !== null && !isPlaying(c.player))) return false;
  switch (c.type) {
    case 'cash': {
      const p = s.players[c.player];
      const amount = Math.max(c.amount, -Math.max(0, p.cash));
      if (!amount) return false;
      p.cash += amount;
      events.push({ e: 'admin', change: { ...c, amount } });
      break;
    }
    case 'owner': {
      const owner = ownerOf(g, c.tile);
      if (!ownable(g, c.tile) || owner === c.player || s.auction?.tile === c.tile) return false;
      for (const i of siblings(g, c.tile)) if (s.owned[i]) s.owned[i].level = 0; // floors only stand on a whole set
      if (c.player === null) delete s.owned[c.tile];
      else s.owned[c.tile] = { owner: c.player, level: 0, mortgaged: s.owned[c.tile]?.mortgaged ?? false };
      events.push({ e: 'admin', change: c });
      if (s.phase === 'buy' && s.players[s.turn].pos === c.tile) settle(run); // it is no longer for sale
      break;
    }
    case 'level': {
      const owner = ownerOf(g, c.tile);
      if (!owner || g.board.tiles[c.tile].kind !== 'property' || !ownsSet(g, owner, c.tile)) return false;
      if (siblings(g, c.tile).some((i) => s.owned[i].mortgaged) || s.owned[c.tile].level === c.level) return false;
      s.owned[c.tile].level = c.level;
      events.push({ e: 'admin', change: c });
      break;
    }
    case 'lift': {
      const p = s.players[c.player];
      if ((p.stuck !== null) === c.stuck) return false;
      events.push({ e: 'admin', change: c });
      if (!c.stuck) {
        p.stuck = null;
        break;
      }
      const { doubles } = s;
      getStuck(run, p, 'card');
      if (s.turn !== p.id) s.doubles = doubles;
      else if (s.phase === 'buy') settle(run);
    }
  }
  dropDeadTrades(run);
  return true;
}

export const adminChange = (game: ServerGame, change: AdminChange, ctx: Ctx) => attempt(game, ctx, (run) => stepIn(run, change));

const canAct = (game: Game, player: string) =>
  game.state.phase !== 'over' && Object.hasOwn(game.state.players, player) && !game.state.players[player].out;

/** null = not allowed, and nothing changed. */
export function applyAction(game: ServerGame, player: string, action: GameAction, ctx: Ctx): GameEvent[] | null {
  if (!canAct(game, player) || !action) return null;
  return attempt(game, ctx, (run) => act(run, player, action));
}

/** Call it when a deadline may have passed; does nothing otherwise. */
export function expire(game: ServerGame, ctx: Ctx): GameEvent[] {
  return attempt(game, ctx, (run) => {
    const s = run.g.state;
    if (s.auction) {
      if (ctx.now < s.auction.endsAt) return false;
      endAuction(run);
      return true;
    }
    if (s.deadline === null || ctx.now < s.deadline) return false;
    s.deadline = turnDeadline(run);
    const p = s.players[s.turn];
    if (!p.isBot && !p.away) {
      p.away = true;
      run.events.push({ e: 'away', p: p.id });
    }
    return true;
  }) ?? [];
}

export function removePlayer(game: ServerGame, player: string, why: 'left' | 'resigned', ctx: Ctx): GameEvent[] {
  if (!canAct(game, player)) return [];
  return attempt(game, ctx, (run) => {
    eliminate(run, player, why);
    return true;
  }) ?? [];
}

export function setAway(game: ServerGame, player: string, away: boolean): GameEvent[] {
  if (!canAct(game, player) || game.state.players[player].away === away) return [];
  game.state.players[player].away = away;
  return [{ e: away ? 'away' : 'back', p: player }];
}
