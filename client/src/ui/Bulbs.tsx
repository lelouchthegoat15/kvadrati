// Numbers made of square lamps, like the sign on the roof: door codes, clocks, results.
const FONT: Record<string, string> = {
  0: '.###.#...##...##...##...##...#.###.', 1: '..#...##....#....#....#....#...###.', 2: '.###.#...#....#...#...#...#...#####', 3: '#####...#...#.....#.....##...#.###.',
  4: '...#...##..#.#.#..#.#####...#....#.', 5: '######....####.....#....##...#.###.', 6: '..##..#...#....####.#...##...#.###.', 7: '#####....#...#...#...#....#....#...',
  8: '.###.#...##...#.###.#...##...#.###.', 9: '.###.#...##...#.####....#...#..##..', '-': '...............###.................', ':': '.......#..............#............',
  '₾': '.#.#..###.##.####.###.....#...#####', $: '..#...#####.#...###...#.#####...#..', ',': '...............................#....#'.slice(0, 35), 'x': '..........#...#.#.#...#...#.#.#...#', ' ': '.'.repeat(35),
};

/** `dim` shows the lamps that are off, as on a real display. */
export function Bulbs({ text, height, dim = true, className = '' }: { text: string; height: number; dim?: boolean; className?: string }) {
  const marks = [...text], width = marks.length * 6 - 1;
  const path = (lit: boolean) => marks.flatMap((c, i) => [...(FONT[c] ?? FONT[' '])].map((p, k) => ((p === '#') === lit ? `M${i * 6 + (k % 5) + 0.07} ${Math.floor(k / 5) + 0.07}h.86v.86h-.86z` : ''))).join('');
  return (
    <svg className={`ui-bulbs ${className}`} viewBox={`0 0 ${width} 7`} width={(width / 7) * height} height={height} role="img" aria-label={text}>
      {dim && <path className="off" d={path(false)} />}
      <path d={path(true)} />
    </svg>
  );
}
