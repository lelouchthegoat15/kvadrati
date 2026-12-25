// Breaks a tile name into up to three or four lines so that it can be as large as possible.
// Georgian city names are long; one very long word is hyphenated rather than shrunk to nothing.
import { COUNTRIES } from '../../../shared/content/countries.ts';
import { GEORGIA_REGIONS, TBILISI_DISTRICTS } from '../../../shared/content/georgia.ts';
import type { Tile } from '../../../shared/types.ts';

/** "ბათუმის": of Batumi. Leads back to the city. */
const CITIES = new Map([...COUNTRIES, ...GEORGIA_REGIONS, ...TBILISI_DISTRICTS].flatMap((place) => [place, ...place.cities])
  .map(({ name: { ka = '' } }) => [/[აე]$/.test(ka) ? `${ka.slice(0, -1)}ის` : `${ka}ს`, ka]));

/** Names that would be too small on a square. The whole name is in the deed. */
const SHORT: Record<string, string> = {
  'Stuck in the lift': 'Lift', 'ლიფტში გაიჭედე': 'ლიფტი', 'Building chat': 'Chat', 'კორპუსის ჩატი': 'ჩატი', 'ქონების გადასახადი': 'გადასახადი',
  'ლიფტის სამსახური': 'ლიფტები', 'სადგურის მოედანი': 'სადგური', 'ვაგზლის მოედანი': 'ვაგზალი', 'ორთაჭალის ავტოსადგური': 'ორთაჭალა', 'პუნტა-კანას აეროპორტი': 'პუნტა-კანა',
};

/** The name as it stands on a square. The picture already says that it is an airport: "Chopin Airport" is just "Chopin" there. */
export function shortOf(tile: Tile, name: string): string {
  let short = name;
  if (tile.kind === 'airport' && tile.image?.type !== 'upload' && tile.image?.type !== 'emoji') {
    const city = CITIES.get(/^(.+) (?:აეროპორტი|ავტოსადგური)$/.exec(name)?.[1] ?? '');
    short = city ?? (name.replace(/^მეტრო | (Airport|Metro|Bus Station)$/g, '') || name);
  }
  return Object.hasOwn(SHORT, short) ? SHORT[short] : short;
}

/** Width of the text in em, for the handwriting on the tiles and what stands in for the letters it lacks (measured from the fonts). */
const WIDTHS: [RegExp, number][] = [
  [/[ЩЮЖШМЫᲚ]/, 1], [/[щюжшыФЦᲗ]/, 0.87], [/[ИЙДНПОмфᲝᲓᲤᲠᲦ]/, 0.78], [/[ЛЧЪАХᲢᲪ]/, 0.71], [/[Ѐ-ӿᲐ-Ჿ]/, 0.6],
  [/ლ/, 0.98], [/[დთ]/, 0.8], [/ფ/, 0.78], [/[რღოტ]/, 0.72], [/[ა-ჿ]/, 0.56],
  [/[MWm]/, 0.81], [/[DGHNOQUw]/, 0.7], [/[aceksvxyzEFLTXY]/, 0.5], [/[^\0-\u2fff]|\p{Extended_Pictographic}|№/u, 1.25], [/[Iijl ']/, 0.25], [/[frt\-.,]/, 0.36],
];
const widthOf = (text: string) => [...text].reduce((sum, c) => sum + (WIDTHS.find(([set]) => set.test(c))?.[1] ?? 0.57), 0);

/** Largest type for one, two, three lines, in tile widths: usually, and on small boards. The cards of the rows have the height for more. */
const CAPS = [[0.235, 0.3], [0.225, 0.25], [0.175, 0.18]];
const TALL = [...CAPS.slice(0, 2), [0.2, 0.23], [0.18, 0.2]];
const LINE_COST = 0.001;
const HYPHEN_COST = 0.012;

const VOWELS = 'აეიოუaeiouyáéíóúäöü';
/** Splits a long word before a consonant + vowel near its middle. */
function halves(word: string): [string, string] | null {
  const small = word.toLowerCase();
  if (!/^([ა-ჿ]{7,}|[a-zß-ÿ]{9,})(-\d+)?$/.test(small)) return null;
  const vowel = (i: number) => VOWELS.includes(small[i]);
  // Between two vowels is best; inside a cluster of consonants only when nothing else is near.
  const cost = (i: number) => Math.abs(i - word.length / 2) + (vowel(i - 1) ? 0 : 3);
  const least = word.length > 7 ? 3 : 2; // letters on each line
  const spots = Array.from({ length: word.length - 2 * least }, (_, i) => i + least)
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
export function labelOf(name: string, room = 0.9, enough = 0.19, tall = false): Label {
  const key = `${name}|${room}|${enough}|${tall}`, caps = tall ? TALL : CAPS;
  const known = cache.get(key);
  if (known) return known;
  // Pieces and what joins each one to the next: a space, nothing (after a hyphen), or a hyphen only when broken there.
  const pieces: { text: string; join: '' | ' ' | '-' }[] = [];
  for (const word of name.split(/\s+/)) {
    const parts = word.split(/(?<=\p{L}{2}-)(?=\p{L}{2})/u);
    parts.forEach((part, i) => {
      const split = part.length > 18 ? thirds(part) : halves(part) ?? [part];
      split.forEach((text, n) => pieces.push({ text, join: n < split.length - 1 ? '-' : i < parts.length - 1 ? '' : ' ' }));
    });
  }
  const fit = (lines: string[]): Label => {
    const width = Math.max(...lines.map(widthOf));
    const [usual, small] = caps[lines.length - 1];
    return { lines, width, size: Math.min(room / width, Math.max(usual, Math.min(enough, small))) };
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
    if (lines.length > caps.length) continue;
    const label = fit(lines);
    if (worth(label, hyphens) > bestValue) { best = label; bestValue = worth(label, hyphens); }
  }
  cache.set(key, best);
  return best;
}
