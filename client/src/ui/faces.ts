// The characters' faces: drawn by hand in lamps on the curved screen of the toy. A face is written the way you would type it, '^_^':
// left eye, mouth, right eye. A fourth sign turns it: '<' left, '>' right, '^' up, 'v' down.
import { PLAYER_COLORS, type TokenId } from '../../../shared/types.ts';

export type Look = string;
/** What plays one after the other: a look and how long it stays, in ms. */
export type Scene = [look: Look, ms: number][];

const turn = (rows: string[]) => rows.map((_, x) => rows.map((row) => row[x]).reverse().join('')); // a quarter turn to the right
const mirror = (rows: string[]) => rows.map((row) => [...row].reverse().join(''));

// Eyes are 5 by 5 lamps.
const EYES: Record<string, string[]> = {
  '•': ['.###.', '#.###', '#####', '#####', '.###.'],
  '0': ['.###.', '.#.#.', '.###.', '.###.', '.###.'],
  'O': ['.###.', '#...#', '#.#.#', '#...#', '.###.'],
  '°': ['.....', '.###.', '.#.#.', '.###.', '.....'],
  '□': ['#####', '#...#', '#.#.#', '#...#', '#####'],
  '^': ['.....', '.###.', '##.##', '#...#', '.....'],
  '-': ['.....', '.....', '#####', '.....', '.....'],
  'u': ['.....', '.....', '#...#', '##.##', '.###.'],
  '>': ['##...', '.##..', '..##.', '.##..', '##...'],
  'x': ['#...#', '##.##', '.###.', '##.##', '#...#'],
  'T': ['#####', '..#..', '..#..', '.....', '..#..'],
  't': ['#####', '..#..', '.....', '..#..', '..#..'],
  '$': ['.####', '#.#..', '.###.', '..#.#', '####.'],
  '★': ['..#..', '..#..', '#####', '.###.', '#...#'],
  '+': ['.....', '..#..', '.###.', '..#..', '.....'],
  '♥': ['##.##', '#####', '#####', '.###.', '..#..'],
  '♪': ['..##.', '..#.#', '..#..', '###..', '##...'],
  '■': ['#####', '#.###', '#####', '.###.', '.....'],
  '¬': ['#####', '..###', '..###', '.....', '.....'],
  '/': ['##...', '####.', '.####', '.###.', '.....'],
  '`': ['...##', '.####', '####.', '.###.', '.....'],
  '@': ['####.', '....#', '.##.#', '#...#', '.###.'],
  '(': ['.###.', '#....', '#....', '#....', '.###.'],
};
EYES['<'] = mirror(EYES['>']); EYES['\\'] = mirror(EYES['/']); EYES['´'] = mirror(EYES['`']); EYES['⌐'] = mirror(EYES['¬']);
// Quarter turns of the spiral and of the loading ring.
[EYES['a'], EYES['b'], EYES['c']] = [turn(EYES['@']), turn(turn(EYES['@'])), turn(turn(turn(EYES['@'])))];
[EYES['n'], EYES[')'], EYES['U']] = [turn(EYES['(']), turn(turn(EYES['('])), turn(turn(turn(EYES['('])))];

// Mouths are 5 by 3 lamps.
const MOUTHS: Record<string, string[]> = {
  '_': ['.....', '.###.', '.....'],
  '.': ['.....', '..#..', '.....'],
  '-': ['.....', '#####', '.....'],
  'v': ['.###.', '..#..', '.....'],
  'w': ['#.#.#', '.#.#.', '.....'],
  'u': ['#...#', '.###.', '.....'],
  'D': ['#####', '#####', '.###.'],
  'o': ['.###.', '.#.#.', '.###.'],
  'n': ['.###.', '#...#', '.....'],
  '~': ['.#..#', '#.##.', '.....'],
  's': ['....#', '.###.', '.....'],
  'P': ['#####', '..##.', '..##.'],
  'p': ['#####', '..##.', '.....'],
  'E': ['#####', '#.#.#', '#####'],
  'e': ['.....', '#####', '#.#.#'],
};

interface Character { face: Look; idle: Scene }
/** The sixteen of the building: everybody has a face of their own and something they do when nothing happens. */
export const CREW: Record<TokenId, Character> = {
  pigeon: { face: '•v•', idle: [['•v•<', 340], ['•v•', 70], ['•v•>', 340], ['•v•', 70], ['•v•>', 260]] },
  cat: { face: '0w0', idle: [['-w-', 420], ['^w^', 900], ['-w-', 120]] },
  dog: { face: '^P^', idle: [['^p^', 150], ['^P^', 150], ['^p^', 150], ['^P^', 150], ['•P•', 700]] },
  ac: { face: '-_-', idle: [['°_°', 160], ['°o°', 800], ['-_-', 200]] },
  dish: { face: 'O_°', idle: [['°_°', 130], ['°_O', 1100], ['°_°', 130]] },
  cone: { face: '>~<', idle: [['°.°', 700], ['°.°<', 300], ['°.°>', 300]] },
  scooter: { face: '■s■', idle: [['■s■v', 220], ['■u■v', 700], ['■s■', 160]] },
  washer: { face: '@~@', idle: [['a~a', 130], ['b~b', 130], ['c~c', 130], ['@~@', 130], ['a~a', 130], ['b~b', 130], ['c~c', 130]] },
  chair: { face: 'u.u', idle: [['O.O', 240], ['O.O<', 340], ['O.O>', 340], ['-.-', 300]] },
  cart: { face: '♪u♪', idle: [['♪u♪<', 230], ['♪u♪>', 230], ['♪u♪<', 230], ['♪D♪>', 230], ['♪D♪<', 230], ['♪u♪>', 230]] },
  drill: { face: '/E\\', idle: [['/e\\', 90], ['/E\\', 90], ['/e\\', 90], ['/E\\', 90], ['/-\\', 700]] },
  router: { face: '(_(', idle: [['n_n', 150], [')_)', 150], ['U_U', 150], ['(_(', 150], ['n_n', 150], [')_)', 150], ['U_U', 150], ['•u•', 700]] },
  cactus: { face: '¬n¬', idle: [['-n-', 130], ['⌐n⌐', 1100], ['-n-', 130]] },
  tv: { face: '□_□', idle: [['□_□>', 60], ['-_-', 60], ['□_□<', 60], ['x_x', 80], ['□_□', 60], ['□o□', 500]] },
  umbrella: { face: 'TnT', idle: [['tnt', 180], ['TnT', 180], ['tnt', 180], ['TnT', 180], ['tnt', 180]] },
  key: { face: '★D★', idle: [['+D+', 160], ['★D★', 160], ['+D+', 160], ['★D★', 160], ['+D+', 160]] },
};

/** The order in the pictures: crew.webp has one ball per colour, gear.webp the headpieces, four in a row. */
export const COLORS = Object.keys(PLAYER_COLORS), TOYS = Object.keys(CREW);

/** How they take it. Plays until the mood is over. */
export const MOODS = {
  glad: [['^D^', 420], ['^u^', 260]],
  rich: [['$D$', 420], ['$u$', 260]],
  sad: [['`n´', 900], ['-n-', 160]],
  broke: [['TnT', 260], ['tnt', 260]],
  dizzy: [['@~@', 120], ['a~a', 120], ['b~b', 120], ['c~c', 120]],
  tense: [['OoO', 260], ['O.O', 200]],
  love: [['♥u♥', 420], ['♥D♥', 420]],
  rest: [['u.u', 1500], ['u_u', 1500]],
  out: [['x_x', 60000]],
  star: [['★D★', 300], ['+D+', 160], ['^D^', 420]],
} satisfies Record<string, Scene>;
export type Mood = keyof typeof MOODS;

export const closed = (look: Look): Look => { const [, mouth, , ...rest] = look; return `-${mouth}-${rest.join('')}`; };
/** Moves the mouth. */
export const talk = (look: Look): Scene => { const [l, mouth, r] = look; return [[`${l}o${r}`, 130], [look, 110], [`${l}D${r}`, 120], [`${l}${mouth}${r}`, 130]]; };

// ---------------------------------------------------------------- drawing

export const COLS = 13, ROWS = 8;
/** Lit lamps of a look, as [column, row]. */
function lamps(look: Look) {
  const [l, m, r, way] = look, out: [number, number][] = [];
  const put = (rows: string[], left: number, top: number) => rows.forEach((row, y) => [...row].forEach((c, x) => c === '#' && out.push([left + x + (way === '>' ? 1 : way === '<' ? -1 : 0), top + y + (way === 'v' ? 1 : way === '^' ? -1 : 0)])));
  put(EYES[l], 0, 0); put(MOUTHS[m], 4, 5); put(EYES[r], 8, 0);
  if (l === '■') put(['###'], 5, 0); // the bridge of the sunglasses
  return out;
}

// The lamps sit on a ball: degrees between two of them, and the middle of the face above the middle of the ball.
const STEP = Math.PI / 180 * 6.1, TILT = Math.PI / 180 * 2.4, R = 48.2;
const point = (x: number, y: number) => {
  const lon = (x - COLS / 2) * STEP, lat = (ROWS / 2 - y) * STEP * 0.95 + TILT;
  return `${(50 + R * Math.sin(lon) * Math.cos(lat)).toFixed(2)} ${(50 - R * Math.sin(lat)).toFixed(2)}`;
};
const lamp = ([x, y]: [number, number], gap: number) => `M${point(x + gap, y + gap)}L${point(x + 1 - gap, y + gap)}L${point(x + 1 - gap, y + 1 - gap)}L${point(x + gap, y + 1 - gap)}z`;

const drawn = new Map<string, string>();
/** The look as an SVG path on the ball, 100 by 100. `gap`: space around every lamp, for large faces. */
export function facePath(look: Look, gap = 0) {
  const key = `${look}${gap}`;
  if (!drawn.has(key)) drawn.set(key, lamps(look).map((at) => lamp(at, gap)).join(''));
  return drawn.get(key)!;
}
/** All the lamps of the screen, for the ones that are off. */
export const SCREEN = Array.from({ length: (COLS + 2) * ROWS }, (_, i) => lamp([(i % (COLS + 2)) - 1, Math.floor(i / (COLS + 2))], 0.12)).join('');
/** The same look flat, for stamps and seals. */
export const flatPath = (look: Look) => lamps(look).map(([x, y]) => `M${x} ${y}h1v1h-1z`).join('');
