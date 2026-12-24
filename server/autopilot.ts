// When and what bots (and the autopilot of away players) do.
import { botMove } from '../shared/bot.ts';
import { applyAction, type Ctx, type ServerGame } from '../shared/engine.ts';
import type { GameAction, GameEvent } from '../shared/types.ts';

/** KV_FAST=1 (tests) removes the waiting. */
export const FAST = process.env.KV_FAST === '1';

/** How long clients need to play these events, see client/src/playback.ts. */
export const animationTime = (events: GameEvent[]) => (FAST ? 0 : events.reduce((ms, ev) => {
  switch (ev.e) {
    case 'dice': return ms + 1250;
    case 'move': return ms + (ev.how === 'lift' ? 850 : Math.min(2400, ev.path.length * 190));
    case 'card': return ms + 1700;
    case 'bankrupt': return ms + 500;
    case 'notice': return ms + 400;
    case 'rent': case 'pay': case 'tax': case 'cash': case 'holiday': case 'stuck': case 'buy': case 'sold': case 'build':
      return ms + 300;
    default: return ms;
  }
}, 0));

export type Reason = 'turn' | 'auction' | 'trade';

const THINK: Record<Reason, [number, number]> = {
  turn: [700, 1400], auction: [700, 2600], trade: [2000, 4000],
};
export const thinkTime = (why: Reason) => (FAST ? 0 : THINK[why][0] + Math.random() * (THINK[why][1] - THINK[why][0]));

/** What the game waits for this player to do. */
export function duties({ state }: ServerGame, id: string): Reason[] {
  const player = state.players[id];
  if (state.phase === 'over' || player.out) return [];
  if (state.auction) { // everything else has to wait
    return state.auction.bidder !== id && !state.auction.passed.includes(id) ? ['auction'] : [];
  }
  const list: Reason[] = [];
  if (state.turn === id) list.push('turn');
  if (state.trades.some((t) => t.to === id)) list.push('trade');
  return list;
}

/** Legal moves that always bring the game forward, best first. */
function safeActions({ state }: ServerGame, id: string, why: Reason): GameAction[] {
  if (why === 'trade') return state.trades.filter((t) => t.to === id).map((t) => ({ type: 'decline', trade: t.id }));
  if (why === 'auction') return [{ type: 'passAuction' }];
  return [
    { type: 'roll' }, { type: 'pass' }, { type: 'endTurn' },
    ...(state.players[id].cash < 0
      ? [
        ...Object.keys(state.owned).map(Number).filter((i) => state.owned[i].owner === id)
          .flatMap((tile): GameAction[] => [{ type: 'unbuild', tile }, { type: 'mortgage', tile }, { type: 'sell', tile }]),
        { type: 'bankrupt' } as const,
      ]
      : []),
  ];
}

/** Makes one move; `tired` = it already made suspiciously many this turn, so only bring the game forward. */
export function autoMove(game: ServerGame, id: string, why: Reason, tired: boolean, ctx: Ctx): GameEvent[] | null {
  if (!tired) {
    try {
      const action = botMove(game, id, ctx.rng);
      const events = action && applyAction(game, id, action, ctx);
      if (events) return events;
    } catch (error) {
      console.error('bot', error);
    }
  }
  for (const action of safeActions(game, id, why)) {
    const events = applyAction(game, id, action, ctx);
    if (events) return events;
  }
  return null;
}
