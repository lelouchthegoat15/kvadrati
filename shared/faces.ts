import { TOKEN_IDS, type TokenId } from './types.ts';

/** A name has a stable preference order, independent of the order of the other seats. */
export function faceSlot(name: string, taken: readonly TokenId[] = []): TokenId {
  let seed = 0x811c9dc5;
  for (const char of name.trim().normalize('NFC').toLowerCase()) {
    seed = Math.imul(seed ^ char.codePointAt(0)!, 0x01000193);
  }

  // Draw without replacement from the original list so unrelated arrivals keep the preview stable.
  const slots = [...TOKEN_IDS];
  while (slots.length) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const index = Math.floor(seed / 2 ** 32 * slots.length);
    const [slot] = slots.splice(index, 1);
    if (!taken.includes(slot)) return slot;
  }
  throw new RangeError('All face slots are taken'); // Rooms allow 12 players for 16 slots.
}
