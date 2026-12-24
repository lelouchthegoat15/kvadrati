// Read-only questions about a game. The engine enforces with them, the UI and the bots ask them.
import { NOTICES } from './notices.ts';
import type { Game, NoticeEffect, OwnableTile, Tile, Trade, TradeSide } from './types.ts';

export const LIFT_FEE = 50;
export const MIN_RAISE = 10; // auction
export const MAX_GRANTS = 5; // extra minutes per turn
export const MAX_LIFT_TRIES = 3;
export const TOWER = 5;

export const isOwnable = (tile: Tile): tile is OwnableTile =>
  tile.kind === 'property' || tile.kind === 'airport' || tile.kind === 'company';

export const mortgageValue = (tile: OwnableTile) => Math.floor(tile.price / 2);
export const redeemCost = (tile: OwnableTile) => Math.ceil(tile.price * 0.55);
export const sellValue = (tile: OwnableTile) => Math.floor(tile.price / 2);

export const noticeEffect = (game: Game): NoticeEffect =>
  NOTICES.find((n) => n.id === game.state.notice)?.effect ?? {};

export const ownable = (game: Game, index: number): OwnableTile | null => {
  const tile = game.board.tiles[index];
  return tile && isOwnable(tile) ? tile : null;
};

export const ownerOf = (game: Game, index: number) => game.state.owned[index]?.owner ?? null;

export const tilesOf = (game: Game, player: string) =>
  Object.keys(game.state.owned).map(Number).filter((i) => game.state.owned[i].owner === player);

/** Other tiles of the same set (countries, airports or companies), the tile included. */
export const siblings = (game: Game, index: number): number[] => {
  const tile = game.board.tiles[index];
  if (tile.kind === 'property') return game.board.groups[tile.group].tiles;
  if (tile.kind === 'airport') return game.board.airports;
  if (tile.kind === 'company') return game.board.companies;
  return [];
};

export const ownsSet = (game: Game, player: string, index: number) =>
  siblings(game, index).every((i) => ownerOf(game, i) === player);

/** Rent for owning n airports: 25, 50, 100, 200, then +100 each. */
export const airportRent = (n: number) => (n <= 4 ? 25 * 2 ** (n - 1) : 200 + 100 * (n - 4));
/** Companies charge dice x this. */
export const companyRate = (n: number) => [4, 10, 16, 20][Math.min(n, 4) - 1];

/** What landing here costs right now. `dice` is the sum rolled (for companies). */
export function rentOf(game: Game, index: number, dice = 7): number {
  const tile = ownable(game, index);
  const holding = game.state.owned[index];
  if (!tile || !holding || holding.mortgaged) return 0;
  const fx = noticeEffect(game);
  const count = siblings(game, index).filter((i) => ownerOf(game, i) === holding.owner).length;
  if (tile.kind === 'airport') return Math.round(airportRent(count) * (fx.airports ?? 1));
  if (tile.kind === 'company') return Math.round(companyRate(count) * dice * (fx.companies ?? 1));
  let rent = tile.rents[holding.level];
  if (!holding.level && game.settings.doubleRent && ownsSet(game, holding.owner, index)) rent *= 2;
  return Math.round(rent * (fx.rent ?? 1));
}

export const buildCost = (game: Game, index: number) => {
  const tile = game.board.tiles[index];
  return tile.kind === 'property' ? Math.round(tile.buildCost * (noticeEffect(game).build ?? 1)) : 0;
};
export const unbuildRefund = (game: Game, index: number) => {
  const tile = game.board.tiles[index];
  return tile.kind === 'property' ? Math.floor(tile.buildCost / 2) : 0;
};

export type Block =
  | 'notYours' | 'notYourTurn' | 'notBuildable' | 'needSet' | 'setMortgaged' | 'maxLevel' | 'uneven'
  | 'noCash' | 'hasFloors' | 'noFloors' | 'mortgaged' | 'notMortgaged' | 'ruleOff' | 'gameOver';

const base = (game: Game, player: string, index: number): Block | null => {
  if (game.state.phase === 'over') return 'gameOver';
  if (ownerOf(game, index) !== player) return 'notYours';
  return null;
};
const levels = (game: Game, index: number) => siblings(game, index).map((i) => game.state.owned[i]?.level ?? 0);

/** Each returns null when the move is allowed, otherwise the reason it is not. */
export function whyNotBuild(game: Game, player: string, index: number): Block | null {
  const blocked = base(game, player, index);
  if (blocked) return blocked;
  if (game.board.tiles[index].kind !== 'property') return 'notBuildable';
  if (!ownsSet(game, player, index)) return 'needSet';
  if (siblings(game, index).some((i) => game.state.owned[i].mortgaged)) return 'setMortgaged';
  const { level } = game.state.owned[index];
  if (level >= TOWER) return 'maxLevel';
  if (game.settings.evenBuild && level > Math.min(...levels(game, index))) return 'uneven';
  if (game.state.turn !== player) return 'notYourTurn';
  if (game.state.players[player].cash < buildCost(game, index)) return 'noCash';
  return null;
}

export function whyNotUnbuild(game: Game, player: string, index: number): Block | null {
  const blocked = base(game, player, index);
  if (blocked) return blocked;
  const { level } = game.state.owned[index];
  if (!level) return 'noFloors';
  if (game.settings.evenBuild && level < Math.max(...levels(game, index))) return 'uneven';
  return null;
}

const setHasFloors = (game: Game, index: number) =>
  game.board.tiles[index].kind === 'property' && levels(game, index).some((l) => l > 0);

export function whyNotMortgage(game: Game, player: string, index: number): Block | null {
  const blocked = base(game, player, index);
  if (blocked) return blocked;
  if (!game.settings.mortgage) return 'ruleOff';
  if (game.state.owned[index].mortgaged) return 'mortgaged';
  if (setHasFloors(game, index)) return 'hasFloors';
  return null;
}

export function whyNotRedeem(game: Game, player: string, index: number): Block | null {
  const blocked = base(game, player, index);
  if (blocked) return blocked;
  if (!game.state.owned[index].mortgaged) return 'notMortgaged';
  if (game.state.players[player].cash < redeemCost(ownable(game, index)!)) return 'noCash';
  return null;
}

export function whyNotSell(game: Game, player: string, index: number): Block | null {
  const blocked = base(game, player, index);
  if (blocked) return blocked;
  if (game.state.owned[index].mortgaged) return 'mortgaged';
  if (setHasFloors(game, index)) return 'hasFloors';
  return null;
}

export function whyNotTrade(game: Game, player: string, index: number): Block | null {
  return base(game, player, index) ?? (setHasFloors(game, index) ? 'hasFloors' : null);
}

const canGive = (game: Game, id: string, side: TradeSide) => {
  const p = game.state.players[id];
  // A player in debt can still sell something: no cash asked, no cash needed.
  return (side.cash === 0 || side.cash <= p.cash) && side.freeCards <= p.freeCards
    && side.tiles.every((i) => whyNotTrade(game, id, i) === null);
};

/** Could this deal go through right now? */
export const isTradePossible = (game: Game, trade: Pick<Trade, 'from' | 'to' | 'give' | 'want'>) =>
  canGive(game, trade.from, trade.give) && canGive(game, trade.to, trade.want);

/** Cash + property at price (mortgaged at half) + buildings at cost. */
export function netWorth(game: Game, player: string): number {
  return tilesOf(game, player).reduce((sum, i) => {
    const tile = ownable(game, i)!;
    const { level, mortgaged } = game.state.owned[i];
    const floors = tile.kind === 'property' ? level * tile.buildCost : 0;
    return sum + (mortgaged ? tile.price - mortgageValue(tile) : tile.price) + floors;
  }, game.state.players[player].cash);
}

/** How much cash the player could end up with by selling everything to the bank. */
export function maxCash(game: Game, player: string): number {
  return tilesOf(game, player).reduce((sum, i) => {
    const { level, mortgaged } = game.state.owned[i];
    return sum + level * unbuildRefund(game, i) + (mortgaged ? 0 : sellValue(ownable(game, i)!));
  }, game.state.players[player].cash);
}

export const alive = (game: Game) => game.state.order.filter((id) => !game.state.players[id].out);
