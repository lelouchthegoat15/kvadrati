import { useRef, useState, type CSSProperties } from 'react';
import { PLAYER_COLORS, TOKEN_IDS, type ColorId, type LocalText, type Seat, type TokenId } from '../../../shared/types.ts';
import { cleanString } from '../../../shared/validate.ts';
import { sfx } from '../audio.ts';
import { save, send, useL, useMySeat, useName, useStore, useT } from '../store.ts';
import { Badge, Button } from '../ui/index.tsx';
import './join.css';

const COLOR_NAMES: Record<ColorId, LocalText> = {
  red: { en: 'Red', ka: 'წითელი' }, orange: { en: 'Orange', ka: 'ნარინჯისფერი' }, yellow: { en: 'Yellow', ka: 'ყვითელი' }, lime: { en: 'Lime', ka: 'სალათისფერი' },
  green: { en: 'Green', ka: 'მწვანე' }, aqua: { en: 'Aqua', ka: 'ფირუზისფერი' }, sky: { en: 'Light blue', ka: 'ცისფერი' }, blue: { en: 'Blue', ka: 'ლურჯი' },
  violet: { en: 'Violet', ka: 'იისფერი' }, pink: { en: 'Pink', ka: 'ვარდისფერი' }, brown: { en: 'Brown', ka: 'ყავისფერი' }, white: { en: 'White', ka: 'თეთრი' },
};
const COLOR_IDS = Object.keys(PLAYER_COLORS) as ColorId[];
const anyOf = <V,>(list: readonly V[]) => list[Math.floor(Math.random() * list.length)];

// The facade is rendered twice (tools/art/join.py): four flats by three floors, and three by four for phones.
// Per flat: the middle of the sill its player looks over, in percent of the flat, on the wide and on the tall one.
const SILLS: Record<ColorId, [x: number, y: number, tallX: number, tallY: number]> = {
  red: [48.7, 68.7, 49.2, 68.3], orange: [48.6, 63.5, 50, 62], yellow: [50.4, 68.7, 50.8, 68.3], lime: [55.1, 60.6, 46.6, 62.4],
  green: [45.8, 66.3, 50, 64.9], aqua: [49.6, 69.6, 50.8, 69.1], sky: [51.7, 64, 46.6, 65.7], blue: [54.6, 66.3, 50, 67.9],
  violet: [44.9, 67.4, 53.4, 65.7], pink: [49.6, 70.4, 49.2, 70.9], brown: [51.4, 69.1, 50, 70.6], white: [51.3, 70.4, 50.8, 70.9],
};
const lights = import.meta.glob<string>('./skin/join-*-*.webp', { eager: true, query: '?url', import: 'default' });
/** For a .lb-flat: the picture of this colour's flat with its light on, and the place at its sill. */
export const flatOf = (id: ColorId) => {
  const [x, y, tallX, tallY] = SILLS[id];
  return {
    '--c': PLAYER_COLORS[id], '--wide': `url(${lights[`./skin/join-wide-${id}.webp`]})`, '--tall': `url(${lights[`./skin/join-tall-${id}.webp`]})`,
    '--x': `${x}%`, '--y': `${y}%`, '--tall-x': `${tallX}%`, '--tall-y': `${tallY}%`,
  } as CSSProperties;
};

/** All sixteen characters in a random order, one per window and four to spare. `mine` stays where it lives. */
function deal(mine: Seat | null): TokenId[] {
  const left = TOKEN_IDS.filter((t) => t !== mine?.token);
  const order: TokenId[] = [];
  while (left.length) order.push(left.splice(Math.floor(Math.random() * left.length), 1)[0]);
  if (mine) order.splice(COLOR_IDS.indexOf(mine.color), 0, mine.token);
  return order;
}

/** Who looks out of the free windows. A character that somebody has taken in the meantime is replaced by one of the spare ones. */
function residents(order: TokenId[], others: Seat[]) {
  const home: Partial<Record<ColorId, TokenId>> = {}, taken = others.map((s) => s.token), free = COLOR_IDS.filter((id) => !others.some((s) => s.color === id));
  for (const id of free) { const token = order[COLOR_IDS.indexOf(id)]; if (!taken.includes(token)) home[id] = token; }
  for (const id of free) home[id] ??= order.find((t) => !taken.includes(t) && !Object.values(home).includes(t));
  return home;
}

/** Choose a character, write a name, and you are in. Also used to change the look of a seat you already have. */
export function JoinOverlay({ onDone }: { onDone?: () => void }) {
  const L = useL();
  const T = useT();
  const N = useName();
  const me = useStore((s) => s.me);
  const seats = useStore((s) => s.room!.seats);
  const maxPlayers = useStore((s) => s.room!.settings.maxPlayers);
  const mine = useMySeat();
  const others = seats.filter((s) => s.id !== me);
  const full = !mine && seats.length >= maxPlayers;

  const [name, setName] = useState(mine?.name ?? useStore.getState().name);
  const [order] = useState(() => deal(mine));
  const home = residents(order, others), free = Object.keys(home) as ColorId[];
  const [wanted, setWanted] = useState(() => mine?.color ?? anyOf(free));
  const color = home[wanted] ? wanted : free[0]; // somebody may take the choice while this form is open
  const field = useRef<HTMLInputElement>(null);
  const [mouse] = useState(() => matchMedia('(hover: hover)').matches); // on a phone the keyboard would cover the house
  const clean = cleanString(name, 16);

  const sit = () => {
    save('name', clean);
    useStore.setState({ name: clean });
    send({ t: 'sit', name: clean, token: home[color], color });
    sfx('join');
    onDone?.();
  };

  return (
    <div className="lb-join">
      <form onSubmit={(e) => { e.preventDefault(); if (clean && !full) sit(); }}>
        <h2 className="lb-sign m-enamel"><span className="px">{full ? L('The room is full', 'ოთახი სავსეა') : L('Choose your character', 'აირჩიე პერსონაჟი')}</span></h2>
        <div className="lb-flats">
          {COLOR_IDS.map((id) => {
            const by = others.find((s) => s.color === id), chosen = !full && color === id, token = by?.token ?? home[id]!;
            const label = by ? `${T(COLOR_NAMES[id])}: ${N(by)}` : T(COLOR_NAMES[id]);
            return (
              <button
                key={id} type="button" className={`lb-flat ${by ? 'taken' : ''}`} title={label} aria-label={label} aria-pressed={chosen} disabled={!!by || full} style={flatOf(id)}
                onClick={() => { sfx('click'); setWanted(id); if (!clean && mouse) field.current!.focus(); }}
              >
                <i className="lb-light" />
                {(by || !full) && <span className="lb-looks" key={token}><Badge token={token} color={id} size="100%" alive big /></span>}
                {by ? <span className="lb-who">{N(by)}</span> : chosen && <span className="lb-who">{clean || L('you', 'შენ')}</span>}
              </button>
            );
          })}
        </div>
        {full ? <p className="lb-bell m-steel">{L('As soon as a seat is free, you can come in right here.', 'როგორც კი ადგილი გათავისუფლდება, აქედანვე შემოხვალ.')}</p> : (
          <div className="lb-bell m-steel">
            <label>
              <span>{L('Your name', 'შენი სახელი')}</span>
              <input ref={field} value={name} maxLength={16} autoComplete="nickname" autoFocus={mouse && !clean} placeholder={L('Your name', 'შენი სახელი')} onChange={(e) => setName(e.target.value)} />
            </label>
            <Button type="submit" size="big" disabled={!clean}>
              {!clean ? L('Write your name first', 'ჯერ სახელი დაწერე') : mine ? L('Save', 'შენახვა') : L('Join the game', 'თამაშში შესვლა')}
            </Button>
          </div>
        )}
      </form>
    </div>
  );
}
