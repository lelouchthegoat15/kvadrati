// The signature: KVADRATI spelled by lit windows on the facade of an apartment block.
import { memo, type CSSProperties } from 'react';
import { PLAYER_COLORS, type Lang } from '../../../shared/types.ts';
import { useStore } from '../store.ts';
import './brand.css';

const LATIN = {
  K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  I: ['###', '.#.', '.#.', '.#.', '.#.', '.#.', '###'],
};
// Rows 0-1 are for ascenders, 2-7 the body of the letter, 8-10 for descenders.
const GEORGIAN = {
  კ: ['.....', '.....', '..##.', '....#', '....#', '..##.', '....#', '#...#', '#...#', '#...#', '.###.'],
  ვ: ['.....', '.....', '.###.', '#...#', '....#', '..##.', '....#', '#...#', '#...#', '#...#', '.###.'],
  ა: ['.....', '.....', '.##..', '...#.', '....#', '#...#', '#...#', '.###.'],
  დ: ['.......', '.......', '.##.##.', '#..#..#', '#..#..#', '#..#..#', '#..#..#', '.#..##.', '..##...', '.#..##.', '......#'],
  რ: ['...####', '.##....', '#.#.##.', '##.#..#', '#..#..#', '#..#..#', '#.....#', '#.....#'],
  ტ: ['.......', '...#...', '..###..', '.#.#.#.', '#..#..#', '#..#..#', '#..#..#', '#.....#', '#.....#', '.#...#.', '..###..'],
  ი: ['.....', '.....', '.###.', '#...#', '#...#', '#...#', '#...#', '#...#'],
};

/** Lit pixels of the word as [column, row]. */
function spell(letters: string[][]) {
  const pixels: [number, number][] = [];
  let left = 0;
  for (const letter of letters) {
    letter.forEach((row, y) => [...row].forEach((c, x) => c === '#' && pixels.push([left + x, y])));
    left += letter[0].length + 1;
  }
  return { pixels, width: left - 1, height: Math.max(...letters.map((l) => l.length)) };
}
const WORDS: Record<Lang, ReturnType<typeof spell>> = {
  en: spell([...'KVADRATI'].map((c) => LATIN[c as keyof typeof LATIN])),
  ka: spell([...'კვადრატი'].map((c) => GEORGIAN[c as keyof typeof GEORGIAN])),
};

const TONES = ['#ffc23d', '#ffc23d', '#ffb629', '#ffcf66', '#ffdc8f'];
/** The same "random" number for the same window on every render. */
const noise = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

const COLS = 64;
const ROWS = 16;
const CELL = 10;
const PANE = 7.2;
const LIT = 8.4;

// Neighbours who are still up: [column, row, colour]. Placed clear of both words.
const NEIGHBOURS: [number, number, keyof typeof PLAYER_COLORS][] = [
  [2, 3, 'aqua'], [61, 6, 'pink'], [1, 9, 'red'], [22, 0, 'sky'], [60, 12, 'lime'], [6, 0, 'orange'], [55, 14, 'blue'], [45, 14, 'yellow'],
];

const POSTS = [0.07, 0.29, 0.51, 0.73, 0.95]; // of the rack behind the small sign
const pane = (x: number, y: number, size: number) => ({ x: x * CELL + (CELL - size) / 2, y: y * CELL + (CELL - size) / 2, width: size, height: size, rx: 0.8 });

/** A large window over 2 x 2 cells with somebody's silhouette in it. */
function BigWindow({ x, y, fill, d }: { x: number; y: number; fill: string; d: string }) {
  return (
    <g transform={`translate(${x * CELL} ${y * CELL})`}>
      <rect className="lb-wall" width={2 * CELL} height={2 * CELL} />
      <rect x={1.4} y={1.4} width={17.2} height={17.2} rx={1} fill={fill} />
      <path className="lb-shape" d={d} />
    </g>
  );
}
const CAT = 'M4.6 18.6c-1-4 .2-7 2.600-8.400L6.900 6l1.900 1.500h2.200L12.900 6l.2 3.600c.2 1.200-.4 2-1.200 2.500 1.500 1.700 2 4 1.700 5 1.300.1 2.200-.6 2.300-1.700.1-.9 1.300-.8 1.300.1 0 2-1.600 3.100-3.600 3.100z';
const PLANT = 'M6.500 13.800h7l-.9 4.800H7.400zM9.500 13.800C9 10 7 8.600 4.200 8.500c.2 3 2.300 4.300 4.800 4.200C8.500 9 8.700 6 10 3.600c1.700 2.500 1.700 5.500.900 8.700.8-2.600 2.300-4 5-4.100-.1 3-2 4.900-5.200 5.600z';

export const Logo = memo(function Logo({ size }: { size: 'hero' | 'small' }) {
  const lang = useStore((s) => s.lang);
  const word = WORDS[lang];
  const hero = size === 'hero';
  const left = hero ? Math.floor((COLS - word.width) / 2) : 0;
  const top = hero ? (lang === 'ka' ? 2 : 4) : 0;
  const lit = word.pixels.map(([x, y], i) => (
    <rect
      key={i} {...(hero ? pane(left + x, top + y, LIT) : { x: x * CELL, y: y * CELL, width: 8.6, height: 8.6 })} fill={hero ? TONES[Math.floor(noise(i) * TONES.length)] : undefined}
      className={hero && i % 41 === 20 ? 'lb-lit lb-flicker' : 'lb-lit'}
      style={{ '--d': `${(noise(i + 500) * 1.1).toFixed(2)}s`, '--f': `${11 + (i % 7) * 3}s` } as CSSProperties}
    />
  ));
  if (!hero) {
    // The sign on the roof in small: square lamps on a rack. brand.css sets the size of a lamp.
    const [w, h] = [word.width * CELL, word.height * CELL];
    return (
      <svg key={lang} className="lb-logo" viewBox={`0 0 ${w} ${h}`} role="img" aria-label="Kvadrati" style={{ '--cols': word.width, '--rows': word.height } as CSSProperties}>
        <path className="lb-rack" d={`M-14 ${h * 0.36}H${w + 10}M-14 ${h * 0.74}H${w + 10}${POSTS.map((x) => `M${w * x} ${h * 0.2}V${h}`).join('')}`} />
        <path className="lb-legs" d={POSTS.map((x) => `M${w * x} ${h}v60`).join('')} />
        <g className="lb-lamps">{lit}</g>
      </svg>
    );
  }
  return (
    <svg key={lang} className="lb-facade" viewBox={`0 0 ${COLS * CELL} ${ROWS * CELL}`} preserveAspectRatio="xMidYMid slice" role="img" aria-label="Kvadrati">
      <defs>
        <pattern id="lb-panes" width={CELL} height={CELL} patternUnits="userSpaceOnUse">
          <rect className="lb-dark" {...pane(0, 0, PANE)} />
        </pattern>
        <pattern id="lb-seams" width={8 * CELL} height={4 * CELL} patternUnits="userSpaceOnUse">
          <path className="lb-seam" d={`M0 0H${8 * CELL}M0 0V${4 * CELL}`} />
        </pattern>
      </defs>
      <rect className="lb-wall" width="100%" height="100%" />
      <rect fill="url(#lb-seams)" width="100%" height="100%" />
      <rect fill="url(#lb-panes)" width="100%" height="100%" />
      {NEIGHBOURS.map(([x, y, color], i) => (
        <rect key={color} {...pane(x, y, PANE)} className="lb-lit" fill={PLAYER_COLORS[color]} style={{ '--d': `${1 + i * 0.12}s` } as CSSProperties} />
      ))}
      <BigWindow x={12} y={14} fill="#ffcf66" d={CAT} />
      <BigWindow x={35} y={14} fill={PLAYER_COLORS.aqua} d={PLANT} />
      {lit}
    </svg>
  );
});
