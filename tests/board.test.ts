// Every board has exactly as many squares in a row as the room settings say.
import { describe, expect, it } from 'vitest';
import { buildBoard, cityCount, contentCount, fitRecipe, MAX_CONTENT, MAX_ROW, MIN_ROW } from '../shared/board.ts';
import { MAPS } from '../shared/content/maps.ts';
import { DEFAULT_SETTINGS, type BoardRecipe } from '../shared/types.ts';
import { cleanSettings } from '../shared/validate.ts';
import { recipe } from './fixture.ts';

const ROWS = Array.from({ length: MAX_ROW - MIN_ROW + 1 }, (_, i) => MIN_ROW + i);
const huge: BoardRecipe = { ...recipe(12), id: 'huge' };
const tiny: BoardRecipe = { ...recipe(2), id: 'tiny', airports: [], companies: [], taxes: [] };

describe('board size', () => {
  it('is 12 in a row unless the settings say otherwise', () => {
    expect(DEFAULT_SETTINGS.row).toBe(12);
    for (const map of MAPS) expect(buildBoard(map, DEFAULT_SETTINGS.row).tiles).toHaveLength(44);
    expect(cleanSettings({ row: 14 })).toEqual({ row: 14 });
    expect(cleanSettings({ row: 99 })).toEqual({ row: MAX_ROW });
    expect(cleanSettings({ row: 1 })).toEqual({ row: MIN_ROW });
    expect(cleanSettings({ row: '12' })).toEqual({});
  });

  it.each([...MAPS, huge, tiny].map((map) => [map.id, map] as const))('%s fills every row length', (_, map) => {
    for (const row of ROWS) {
      const board = buildBoard(map, row);
      const { tiles } = board;
      expect(tiles).toHaveLength(4 * (row - 1));
      tiles.forEach((tile, i) => expect(tile?.index).toBe(i));
      expect(board.corners).toEqual({ start: 0, lift: row - 1, holiday: 2 * (row - 1), goToLift: 3 * (row - 1) });
      expect(new Set(tiles.map((t) => t.id)).size).toBe(tiles.length);
      const cards = tiles.filter((t) => t.kind === 'card').length;
      expect(cards).toBeGreaterThanOrEqual(Math.max(4, Math.round((4 * (row - 2)) / 8)));
      const sizes = board.groupOrder.map((id) => board.groups[id].tiles.length);
      expect(Math.min(...sizes)).toBeGreaterThanOrEqual(2);
      expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(2);
      const prices = board.groupOrder.map((id) => { const t = tiles[board.groups[id].tiles[0]]; return t.kind === 'property' ? t.price : 0; });
      expect(prices).toEqual([...prices].sort((a, b) => a - b));
    }
  });

  it('leaves out as little as possible, and nothing where there is room', () => {
    for (const map of [...MAPS, huge]) {
      let last = 0;
      for (const row of ROWS) {
        const fitted = fitRecipe(map, row);
        expect(contentCount(fitted)).toBeGreaterThanOrEqual(last);
        last = contentCount(fitted);
      }
      expect(contentCount(map)).toBeLessThanOrEqual(MAX_CONTENT);
    }
    const georgia = MAPS.find((m) => m.id === 'georgia')!;
    expect(fitRecipe(georgia, 12).groups).toHaveLength(georgia.groups.length);
    expect(cityCount(fitRecipe(georgia, 12))).toBe(26);
    expect(fitRecipe(georgia, 15)).toBe(georgia);
    // The price of a city does not depend on how many others lie on the board.
    const priceOf = (row: number) => buildBoard(georgia, row).tiles.find((t) => t.id === 'tbilisi-2');
    expect(priceOf(8)).toMatchObject({ price: 440 });
    expect(priceOf(17)).toMatchObject({ price: 440 });
  });
});
