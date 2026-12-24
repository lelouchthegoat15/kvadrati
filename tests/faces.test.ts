import { expect, test } from 'vitest';
import { faceSlot } from '../shared/faces.ts';
import { TOKEN_IDS, type TokenId } from '../shared/types.ts';

test('name seeds handle whitespace, case, canonical Unicode and non-Latin characters', () => {
  expect(faceSlot('  E\u0301LODIE  ')).toBe(faceSlot('Élodie'));
  expect(faceSlot('ანა')).toBe('drill');
  expect(faceSlot('ანა🌙')).toBe('pigeon');
});

test('identical names get distinct faces in a stable order', () => {
  const used: TokenId[] = [];
  for (let i = 0; i < TOKEN_IDS.length; i++) {
    const next = faceSlot('Nika', used);
    expect(used).not.toContain(next);
    expect(faceSlot('Nika', [...used].reverse())).toBe(next);
    used.push(next);
  }
  expect(new Set(used)).toEqual(new Set(TOKEN_IDS));
  expect(faceSlot('Nika', used.slice(1))).toBe(used[0]);
});
