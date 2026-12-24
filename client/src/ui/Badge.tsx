// The players' characters: a toy in the player's colour with a face of lamps (faces.ts) and something from the yard on its head
// (pictures: tools/art/crew.py). Everywhere the same one, from the log to the finale.
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { PLAYER_COLORS, type ColorId, type TokenId } from '../../../shared/types.ts';
import { closed, COLORS, CREW, facePath, MOODS, SCREEN, talk, TOYS, type Look, type Mood } from './faces.ts';

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const swing = (...degrees: number[]): Keyframe[] => [0, ...degrees, 0].map((deg) => ({ transform: `rotate(${deg}deg)` }));
const lift = (up: number, deg = 0): Keyframe[] => [{ transform: 'none', easing: 'ease-out' }, { transform: `translateY(${-up}%) rotate(${deg}deg)`, offset: 0.3 }, { transform: `translateY(${-up}%) rotate(${deg}deg)`, offset: 0.62, easing: 'ease-in' }, { transform: 'none' }];
/** What everybody wears has a habit of its own. */
const HABITS: Record<TokenId, Keyframe[]> = {
  pigeon: [{ transform: 'none' }, { transform: 'scaleX(-1)', offset: 0.08 }, { transform: 'scaleX(-1) rotate(-5deg)', offset: 0.4 }, { transform: 'scaleX(-1)', offset: 0.8 }, { transform: 'none', offset: 0.88 }, { transform: 'none' }],
  cat: swing(4, 0, 4, 0, 0, 0), dog: [1, 1.14, 0.94, 1.1, 1].map((y) => ({ transform: `scaleY(${y})` })), ac: swing(1.5, -1.5, 1.5, -1.5, 1.5, -1.5), dish: swing(-18, -18, 12, 12),
  cone: lift(13, 5), scooter: lift(6, -5), washer: swing(9, -5, 3), chair: lift(11, -10), cart: [1, 1.05, 1, 1.05, 1, 1.05, 1].map((k) => ({ transform: `scale(${k})` })),
  drill: swing(3, -3, 3, -3, 2), router: swing(2, -2, 2, -2), cactus: [1, 1.12, 0.96, 1].map((k) => ({ transform: `scale(${k})` })), tv: swing(8, -6, 4, -2), umbrella: lift(15, 7),
  key: [1, 0.15, -1, -0.15, 1, 0.15, -1, -0.15, 1].map((x) => ({ transform: `scaleX(${x})` })),
};

/** The face from moment to moment: its own look with a blink or a gesture now and then, or the mood it is in. */
function* life(token: TokenId, mood: Mood | 'talk' | undefined, gesture: () => void): Generator<[Look, number], never> {
  const own = CREW[token].face;
  if (mood) for (;;) yield* mood === 'talk' ? talk(own) : MOODS[mood] as [Look, number][];
  for (;;) {
    yield [own, 1300 + Math.random() * 3900];
    if (Math.random() < 0.5) yield [closed(own), 110];
    else { gesture(); yield* CREW[token].idle; }
  }
}

/**
 * `alive`: blinks and has its habits; for the few that matter, not for every line of a list. `way`: where it is walking ('<' '>' '^' 'v').
 * `big`: the lamps of the face stand apart, and the ones that are off can be seen.
 */
export function Badge({ token, color, size = 32, off, alive, mood, way = '', big = typeof size === 'number' && size > 80 }: {
  token: TokenId; color: ColorId; size?: number | string; off?: boolean; alive?: boolean; mood?: Mood | 'talk'; way?: string; big?: boolean;
}) {
  const now = off ? 'out' : mood;
  const start = way ? CREW[token].face + way : now && now !== 'talk' ? MOODS[now][0][0] : CREW[token].face;
  const [look, setLook] = useState(start);
  const gear = useRef<HTMLElement>(null);
  useEffect(() => {
    setLook(start);
    if (!alive || off || way || calm()) return;
    let timer = 0;
    const steps = life(token, now, () => gear.current?.animate(HABITS[token], 1100));
    const next = () => {
      const [face, ms] = steps.next().value;
      setLook(face);
      timer = window.setTimeout(next, ms);
    };
    next();
    return () => clearTimeout(timer);
  }, [token, alive, off, now, way, start]);
  const at = TOYS.indexOf(token), face = facePath(look, big ? 0.07 : 0);
  return (
    <span
      className={`ui-badge ${off ? 'off' : ''} ${way ? 'walks' : ''} ${typeof size === 'number' && size < 27 ? 'bare' : ''}`}
      style={{ '--c': PLAYER_COLORS[color], '--s': typeof size === 'number' ? `${size}px` : size, '--hue': COLORS.indexOf(color), '--gx': at % 4, '--gy': Math.floor(at / 4) } as CSSProperties}
    >
      <span className="ui-toy">
        <svg viewBox="0 0 100 100" aria-hidden="true">{big && <path className="dark" d={SCREEN} />}<path className="glow" d={face} /><path d={face} /></svg>
        <i ref={gear} />
      </span>
    </span>
  );
}
