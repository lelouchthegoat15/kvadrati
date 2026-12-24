// A small neutral board for the rule tests, independent of the real content.
import { buildBoard } from '../shared/board.ts';
import type { Ctx } from '../shared/engine.ts';
import type { BoardRecipe, CardDef, CardEffect, ImageRef, Seat } from '../shared/types.ts';

const text = (en: string) => ({ en });
const image: ImageRef = { type: 'art', id: 'start' };
const card = (id: string, effect: CardEffect): CardDef => ({ id, from: text('Bank'), text: text(id), effect });

export const recipe = (groups = 8): BoardRecipe => ({
  v: 1, id: 'test', name: text('Test'), region: 'custom', image,
  groups: Array.from({ length: groups }, (_, g) => ({
    id: `g${g}`, name: text(`Group ${g}`), color: '#888888', image,
    cities: Array.from({ length: g === 0 || g === groups - 1 ? 2 : 3 }, (_, c) => ({ id: `g${g}-${c}`, name: text(`City ${g}-${c}`) })),
  })),
  airports: Array.from({ length: groups > 10 ? 6 : 4 }, (_, i) => ({ id: `air${i}`, name: text(`Airport ${i}`) })),
  companies: Array.from({ length: groups > 10 ? 3 : 2 }, (_, i) => ({ id: `com${i}`, name: text(`Company ${i}`) })),
  taxes: [
    { id: 'percent', name: text('Percent'), mode: 'percent', amount: 10 },
    { id: 'flat', name: text('Flat'), mode: 'flat', amount: 75 },
  ],
  corners: { start: { name: text('Payday') }, lift: { name: text('Lift') }, holiday: { name: text('Day off') }, goToLift: { name: text('Stuck') } },
  decks: {
    phone: {
      name: text('Phone'),
      cards: [
        card('plus', { kind: 'cash', amount: 100 }), card('minus', { kind: 'cash', amount: -50 }),
        card('start', { kind: 'goto', target: 'start' }), card('holiday', { kind: 'goto', target: 'holiday' }),
        card('airport', { kind: 'goto', target: 'airport' }), card('company', { kind: 'goto', target: 'company' }),
        card('random', { kind: 'goto', target: 'random' }),
        card('repairs', { kind: 'repairs', perFloor: 25, perTower: 100 }),
      ],
    },
    chat: {
      name: text('Chat'),
      cards: [
        card('getEach', { kind: 'cashEach', amount: 10 }), card('payEach', { kind: 'cashEach', amount: -10 }),
        card('poorest', { kind: 'poorest', amount: 40 }), card('back', { kind: 'steps', steps: -3 }),
        card('forward', { kind: 'steps', steps: 2 }), card('stuck', { kind: 'stuck' }),
        card('free', { kind: 'freeCard' }), card('nothing', { kind: 'nothing' }),
      ],
    },
  },
  levels: ['1', '2', '3', '4', 'Tower'].map(text),
});

export const testBoard = (groups = 8) => buildBoard(recipe(groups), groups > 10 ? 15 : 11);

export const seats = (count: number, isBot = false): Seat[] => Array.from({ length: count }, (_, i) => ({
  id: `p${i}`, name: `Player ${i}`, token: 'cat', color: 'red', isBot, connected: true,
}));

export function seeded(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The next rolls are fixed; anything after them is random but repeatable. */
export function dice(...values: number[]): Ctx {
  const queue = values.map((v) => (v - 0.5) / 6);
  const rest = seeded(1);
  return { now: 1000, rng: () => queue.shift() ?? rest() };
}
