// Breaks a tile name into up to three lines so that it can be as large as possible.
// Georgian city names are long; one very long word is hyphenated rather than shrunk to nothing.

/** Width of the text in em, for the condensed cut used on the tiles (measured from the fonts). */
const WIDTHS: [RegExp, number][] = [
  [/ლ/, 0.89], [/[დთ]/, 0.74], [/[ფრღო]/, 0.69], [/[ტც]/, 0.65], [/[ა-ჿ]/, 0.51],
  [/[MWm]/, 0.79], [/[GNOQw]/, 0.68], [/[A-ZÀ-ÞЀ-ӿ]/, 0.57], [/[^\0-\u2fff]|\p{Extended_Pictographic}|№/u, 1.25], [/[Iijl ']/, 0.24], [/[frt\-.,]/, 0.36],
];
const widthOf = (text: string) => [...text].reduce((sum, c) => sum + (WIDTHS.find(([set]) => set.test(c))?.[1] ?? 0.51), 0);

/** Largest type for one, two, three lines, in tile widths: usually, and on small boards. */
const CAPS = [[0.235, 0.3], [0.225, 0.25], [0.175, 0.18]];
const LINE_COST = 0.001;
const HYPHEN_COST = 0.012;

const VOWELS = 'აეიოუaeiouyáéíóúäöü';
/** Splits a long word before a consonant + vowel near its middle. */
function halves(word: string): [string, string] | null {
  if (!/^([ა-ჿ]{8,}|[A-Za-zÀ-ÿ]{9,})(-\d+)?$/.test(word)) return null;
  const vowel = (i: number) => VOWELS.includes(word[i]);
  // Between two vowels is best; inside a cluster of consonants only when nothing else is near.
  const cost = (i: number) => Math.abs(i - word.length / 2) + (vowel(i - 1) ? 0 : 3);
  const spots = Array.from({ length: word.length - 6 }, (_, i) => i + 3)
    .filter((i) => !vowel(i) && vowel(i + 1))
    .sort((a, b) => cost(a) - cost(b));
  return spots.length ? [word.slice(0, spots[0]), word.slice(spots[0])] : null;
}

/** A word no city has, but a player may type: cut into three equal parts. */
function thirds(word: string) {
  const letters = [...word];
  const n = Math.ceil(letters.length / 3);
  return [0, 1, 2].map((i) => letters.slice(i * n, (i + 1) * n).join(''));
}

/** `size` of the type, in tile widths. */
interface Label { lines: string[]; width: number; size: number }
const cache = new Map<string, Label>();

/** `room`: the width it has; `enough`: a comfortable size of type. Both in tile widths. */
export function labelOf(name: string, room = 0.9, enough = 0.19): Label {
  const key = `${name}|${room}|${enough}`;
  const known = cache.get(key);
  if (known) return known;
  // Pieces and what joins each one to the next: a space, nothing (after a hyphen), or a hyphen only when broken there.
  const pieces: { text: string; join: '' | ' ' | '-' }[] = [];
  for (const word of name.split(/\s+/)) {
    const parts = word.split(/(?<=\p{L}{3}-)(?=\p{L}{3})/u);
    parts.forEach((part, i) => {
      const split = part.length > 18 ? thirds(part) : halves(part) ?? [part];
      split.forEach((text, n) => pieces.push({ text, join: n < split.length - 1 ? '-' : i < parts.length - 1 ? '' : ' ' }));
    });
  }
  const fit = (lines: string[]): Label => {
    const width = Math.max(...lines.map(widthOf));
    const [usual, most] = CAPS[lines.length - 1];
    return { lines, width, size: Math.min(room / width, Math.max(usual, Math.min(enough, most))) };
  };
  // Type that is large enough is worth a hyphen; growing beyond that hardly counts.
  const worth = ({ lines, size }: Label, hyphens = 0) => Math.min(size, enough) + Math.max(0, size - enough) * 0.1 - (lines.length - 1) * LINE_COST - hyphens * HYPHEN_COST;
  let best = fit([name]);
  let bestValue = worth(best);
  const gaps = pieces.length - 1;
  for (let breaks = 1; breaks < 2 ** Math.min(gaps, 10); breaks++) {
    const lines = [''];
    let hyphens = 0;
    pieces.forEach(({ text, join }, i) => {
      lines[lines.length - 1] += text;
      if (i === gaps) return;
      if (!(breaks & (1 << i))) { if (join === ' ') lines[lines.length - 1] += ' '; return; }
      if (join === '-') { lines[lines.length - 1] += '-'; hyphens++; }
      lines.push('');
    });
    if (lines.length > 3) continue;
    const label = fit(lines);
    if (worth(label, hyphens) > bestValue) { best = label; bestValue = worth(label, hyphens); }
  }
  cache.set(key, best);
  return best;
}
