import { describe, expect, it } from 'vitest';
import { standing, type Ground, type Group, type Stand } from '../client/src/board/crowd.ts';
import { spanOf, tileBox } from '../client/src/board/geometry.ts';

const grounds: Ground[] = [10, 7, 13].flatMap((side) => [
  { side, wide: 1.53, lift: side + 1, ball: 0.54, small: false }, { side, wide: 1, lift: side + 1, ball: 0.54, small: false }, { side, wide: 1, lift: side + 1, ball: 0.56, small: true },
]);
const group = ({ small, side }: Ground, tile: number, count: number, stuck = false): Group => ({ tile, count, stuck, reach: small ? 0.4 : Math.floor(tile / (side + 1)) % 2 ? 0.27 : 0.33 });
const gap = (a: Stand, b: Stand, same: boolean) => Math.min(...a.spots.flatMap((p, i) => b.spots.map((q, j) => (same && i === j ? Infinity : Math.hypot(p.x - q.x, p.y - q.y) / a.size))));
/** How far somebody stands from a square, in tile widths. */
const off = ({ side, wide }: Ground, tile: number, { x, y }: { x: number; y: number }) => { const b = tileBox(side, tile, wide); return Math.hypot(Math.max(b.x - x, 0, x - b.x - b.w), Math.max(b.y - y, 0, y - b.y - b.h)); };

describe('people on the board', () => {
  it('finds a free place for everybody on every square, in one size', () => {
    for (const ground of grounds) for (let tile = 0; tile < 4 * (ground.side + 1); tile++) for (let count = 1; count <= 12; count++) {
      const [stand] = standing(ground, [group(ground, tile, count)]), where = `${count} on ${tile}, side ${ground.side}, ${ground.small ? 'small' : ground.wide}`;
      expect(stand.spots, where).toHaveLength(count);
      expect(gap(stand, stand, true), where).toBeGreaterThan(1.1);
      expect(stand.size, where).toBeGreaterThan(0.19);
      for (const spot of stand.spots) expect(off(ground, tile, spot), where).toBeLessThan(2.2);
    }
  });

  it('keeps small groups at full size on a wide board', () => {
    for (const ground of grounds.filter((g) => g.wide > 1)) for (let tile = 1; tile <= ground.side; tile++) for (const count of [1, 2, 3, 4]) {
      expect(standing(ground, [group(ground, tile, count)])[0].size).toBe(ground.ball);
      expect(standing(ground, [group(ground, tile + ground.side + 1, count)])[0].size).toBe(ground.ball);
    }
  });

  it('keeps the people of two neighbouring squares well apart, around the corners too', () => {
    for (const ground of grounds) { const tiles = 4 * (ground.side + 1); for (let tile = 1; tile < tiles; tile++) for (const a of [1, 3, 6, 9]) for (const b of [1, 12 - a]) {
      const next = (tile + 1) % (ground.side + 1) ? tile + 1 : (tile + 2) % tiles;
      if (tile % (ground.side + 1) === 0 || (tile % 3 && tile % (ground.side + 1) < ground.side)) continue; // every corner, and a third of the rest
      const [one, other] = standing(ground, [group(ground, tile, a), group(ground, next, b)]), where = `${a} on ${tile} and ${b} on ${next}, side ${ground.side}, ${ground.small ? 'small' : ground.wide}`;
      expect(gap(one, other, false), where).toBeGreaterThan(1.77);
      expect(one.size, where).toBe(other.size);
      expect(one.size, where).toBeGreaterThan(0.2);
    } }
  });

  it('gives the people in the lift and on the stairs room of their own', () => {
    for (const ground of grounds) for (let stuck = 1; stuck <= 6; stuck++) for (let guests = 1; guests <= 6; guests++) {
      const [inside, outside] = standing(ground, [group(ground, ground.lift, stuck, true), group(ground, ground.lift, guests)]);
      for (const p of inside.spots) for (const q of outside.spots) expect(Math.hypot(p.x - q.x, p.y - q.y), `${stuck} stuck, ${guests} on the stairs, ${ground.small ? 'small' : ground.wide}`).toBeGreaterThan((inside.size + outside.size) / 2);
    }
  });

  it('comes to an end on a board of any size, even one squeezed to a few pixels', () => {
    for (const side of [6, 10, 15]) for (const height of [1, 10, 30, 54, 120, 300]) for (const count of [1, 2, 4, 6, 12]) for (const tile of [1, 7, side + 2, 2 * side + 3]) {
      const ground: Ground = { side, wide: 1, lift: side + 1, ball: Math.max(0.54, 14 / (height / spanOf(side))), small: true };
      const stands = standing(ground, [group(ground, tile, count), group(ground, tile + 1, 2)]);
      expect(stands.map((s) => s.spots.length)).toEqual([count, 2]);
      expect(stands.every((s) => s.size > 0 && s.spots.every((p) => Number.isFinite(p.x + p.y)))).toBe(true);
    }
  });

  it('finds places for twelve people on twelve squares in a row', () => {
    for (const ground of grounds) {
      const tiles = 4 * (ground.side + 1), groups = Array.from({ length: 14 }, (_, i) => (tiles - 6 + i) % tiles).filter((t) => t % (ground.side + 1)).slice(0, 12).map((t) => group(ground, t, 1));
      const stands = standing(ground, groups);
      stands.forEach((s, i) => { expect(s.size).toBe(ground.ball); expect(off(ground, groups[i].tile, s.spots[0])).toBeLessThan(0.3); });
    }
  });
});
