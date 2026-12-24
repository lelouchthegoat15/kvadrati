// A drawn card: somebody's phone is held up in front of the courtyard. Deck `phone`: a message on the locked screen of whoever
// drew it, in a case of their colour. Deck `chat`: the group chat of the building, on an old phone with a cracked corner.
import { Building2, MessageSquareText } from 'lucide-react';
import { useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { PLAYER_COLORS, type Board, type CardEffect, type LocalText } from '../../../shared/types.ts';
import { useL, useMoney, useStore, useT, type Fx } from '../store.ts';
import { Badge, Who } from '../ui/index.tsx';
import './papers.css';

export interface Words {
  L: (en: string, ka: string) => string;
  T: (text: LocalText) => string;
  M: (amount: number) => string;
  board: Board;
}

/** What the card does, in plain words; `mine` = it happened to me. */
export function effectText(effect: CardEffect, mine: boolean, { L, T, M, board }: Words): string {
  const you = (yours: string, theirs: string) => (mine ? yours : theirs);
  const sum = 'amount' in effect ? M(Math.abs(effect.amount)) : '';
  switch (effect.kind) {
    case 'cash': return effect.amount > 0
      ? L(`${you('You get', 'Gets')} ${sum}`, `${you('იღებ', 'იღებს')} ${sum}`)
      : L(`${you('You pay', 'Pays')} ${sum}`, `${you('იხდი', 'იხდის')} ${sum}`);
    case 'cashEach': return effect.amount > 0
      ? L(`${you('You get', 'Gets')} ${sum} from every player`, `თითო მოთამაშისგან ${you('იღებ', 'იღებს')} ${sum}`)
      : L(`${you('You pay', 'Pays')} ${sum} to every player`, `თითო მოთამაშეს ${you('უხდი', 'უხდის')} ${sum}`);
    case 'poorest': return L(`${you('You pay', 'Pays')} ${sum} to the player with the least cash`, `${you('უხდი', 'უხდის')} ${sum} მას, ვისაც ყველაზე ცოტა ფული აქვს`);
    case 'goto': return {
      start: `→ ${T(board.tiles[board.corners.start].name)}`,
      holiday: `→ ${T(board.tiles[board.corners.holiday].name)}`,
      airport: L('Forward to the next airport or station', 'წინ, უახლოეს აეროპორტამდე ან სადგურამდე'),
      company: L('Forward to the next company', 'წინ, უახლოეს კომპანიამდე'),
      random: L('Forward to a random address', 'წინ, შემთხვევით მისამართზე'),
    }[effect.target];
    case 'steps': {
      const n = Math.abs(effect.steps);
      return effect.steps > 0 ? L(`Go forward ${n} squares`, `${n} უჯრით წინ`) : L(`Go back ${n} squares`, `${n} უჯრით უკან`);
    }
    case 'stuck': return L('Stuck in the lift', you('ლიფტში იჭედები', 'ლიფტში იჭედება'));
    case 'freeCard': return L('Keep it: one free exit from the lift', you('შეინახე: ლიფტიდან ერთხელ უფასოდ გამოხვალ', 'ინახავს: ლიფტიდან ერთხელ უფასოდ გამოვა'));
    case 'repairs': return L(`${M(effect.perFloor)} per floor, ${M(effect.perTower)} per tower`, `თითო სართულზე ${M(effect.perFloor)}, კოშკზე ${M(effect.perTower)}`);
    case 'nothing': return L('Nothing happens', 'არაფერი იცვლება');
  }
}

const toneOf = (effect: CardEffect) => {
  if (effect.kind === 'cash' || effect.kind === 'cashEach') return effect.amount > 0 ? 'good' : 'bad';
  return effect.kind === 'freeCard' ? 'good' : ['poorest', 'repairs', 'stuck'].includes(effect.kind) ? 'bad' : '';
};

/** Middle of the courtyard on the screen, and its width: what is held in front of it does not belong to the board. */
export function useSpot() {
  return useState(() => {
    const at = document.querySelector('.bd-centre')?.getBoundingClientRect();
    return at ? { x: at.left + at.width / 2, y: at.top + at.height / 2, w: at.width } : { x: innerWidth / 2, y: innerHeight / 2, w: innerWidth / 2 };
  })[0];
}

export function CardView({ shown, board }: { shown: NonNullable<Fx['card']>; board: Board }) {
  const L = useL();
  const T = useT();
  const mine = useStore((s) => s.me === shown.p);
  const seat = useStore((s) => s.room?.game?.players[shown.p]);
  const M = useMoney();
  const { x } = useSpot();
  const [time] = useState(() => new Date().toTimeString().slice(0, 5));
  const { deck, card } = shown;
  const deckName = T(board.decks[deck].name), from = T(card.from);
  const battery = deck === 'phone' ? 'M23.500 4.500h6v4h-6z' : 'M23.500 4.500H25v4h-1.500z';
  const effect = ( // the numbers in it are larger than the words
    <strong className={`pa-effect ${toneOf(card.effect)}`}>
      {effectText(card.effect, mine, { L, T, M, board }).split(/(\$?\d(?:[\d ,]*\d)?₾?)/).map((part, i) => (i % 2 ? <b key={i}>{part}</b> : part))}
    </strong>
  );
  return createPortal(
    <button
      type="button" className={`bd-card ${deck}`} aria-label={L('Close', 'დახურვა')} style={{ left: x, '--c': seat && PLAYER_COLORS[seat.color] } as CSSProperties}
      onClick={() => useStore.setState((s) => ({ fx: { ...s.fx, card: null } }))}
    >
      <span className="pa-status num">{time}<svg viewBox="0 0 38 12" aria-hidden="true"><path d={`M0 8h3v4H0zM4.500 5.500h3V12h-3zM9 3h3v9H9zM13.500 0h3v12h-3zM21 2h14v9H21zm1.500 1.500v6h11v-6zM35.500 5H37v3h-1.500z${battery}`} fillRule="evenodd" /></svg></span>
      {deck === 'phone' ? (
        <>
          <span className="pa-whose"><Who id={shown.p} size={30} /></span>
          <span className="pa-push">
            <span className="pa-app"><MessageSquareText />{deckName}<small>{L('now', 'ახლა')}</small></span>
            <b>{from}</b>
            <span>{T(card.text)}</span>
            {effect}
          </span>
        </>
      ) : (
        <>
          <span className="pa-group"><Building2 /><b>{deckName}</b></span>
          <span className="pa-says">
            <i>{from.slice(0, 1)}</i>
            <span><b>{from}</b><span>{T(card.text)}</span></span>
          </span>
          <span className={`pa-says ${mine ? 'mine' : ''}`}>
            {seat && <Badge token={seat.token} color={seat.color} size={34} />}
            <span><Who id={shown.p} />{effect}</span>
          </span>
        </>
      )}
    </button>,
    document.body,
  );
}
