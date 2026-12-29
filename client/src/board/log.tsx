// The game log: who did what, newest on top.
import { memo, type ReactNode } from 'react';
import { NOTICES } from '../../../shared/notices.ts';
import type { GameEvent, LogItem, Trade } from '../../../shared/types.ts';
import { showCard } from '../playback.ts';
import { openModal, openTile, useL, useMoney, useStore, useT } from '../store.ts';
import { Who } from '../ui/index.tsx';
import { effectText, type Words } from './Card.tsx';

/** One short sentence per event, or null when it is not worth a line. `landed` = where the dice took the player. */
export function describe(ev: GameEvent, words: Words, landed?: number): ReactNode {
  const { L, T, M, board } = words;
  const tile = (index: number) => (
    <button type="button" className="bd-link" onClick={() => openTile(index)}>
      {/* walking onto the lift corner is not getting stuck */}
      {board.tiles[index].kind === 'lift' ? L('the stairs', 'კიბე') : T(board.tiles[index].name)}
    </button>
  );
  const deal = (trade: Trade, text: string) => (
    <button type="button" className="bd-link deal" onClick={() => openModal({ kind: 'viewTrade', trade })}>{text}</button>
  );
  const who = (id: string) => <Who id={id} size={18} />;
  const colon = <span className="bd-colon">:</span>;
  const did = (id: string) => <>{who(id)}{L('', ':') && colon}</>; // Georgian: a colon instead of putting the name into a case
  switch (ev.e) {
    case 'start': return ev.random ? L('The game has started. The order was drawn at random.', 'თამაში დაიწყო. რიგი შემთხვევით შეირჩა.') : L('The game has started.', 'თამაში დაიწყო.');
    case 'round': return L(`Round ${ev.n}`, `წრე ${ev.n}`);
    case 'dice': return <>{did(ev.p)} {L('rolled', 'გააგორა')} <b className="num">{ev.d[0]} + {ev.d[1]}</b>{landed !== undefined && <> → {tile(landed)}</>}</>;
    case 'move': return ev.how === 'lift' ? null : <>{did(ev.p)} {ev.how === 'back' ? L('went back to', 'დაბრუნდა უკან →') : '→'} {tile(ev.path[ev.path.length - 1])}</>;
    case 'salary': return <>{did(ev.p)} {L('earned a lap bonus of', 'მიიღო წრის ბონუსი')} <b>{M(ev.amount)}</b></>;
    case 'buy': return <>{did(ev.p)} {L('bought', 'იყიდა')} {tile(ev.tile)}, <b>{M(ev.price)}</b></>;
    case 'auction': return <>{L('Auction:', 'აუქციონი:')} {tile(ev.tile)}</>;
    case 'sold': return <>{did(ev.p)} {L('won the auction for', 'აუქციონზე იყიდა')} {tile(ev.tile)}, <b>{M(ev.price)}</b></>;
    case 'unsold': return <>{L('Nobody wanted', 'არავინ იყიდა')} {tile(ev.tile)}</>;
    case 'rent': return <>{did(ev.p)} {L('paid', 'ქირა')} <b>{M(ev.amount)}</b> {L('rent to', '→')} {who(ev.to)}</>;
    case 'noRent':
      if (ev.why === 'mortgaged') return <>{tile(ev.tile)} {L('is mortgaged, no rent', 'დაგირავებულია, ქირა არ არის')}</>;
      if (ev.why === 'lift') return <>{who(ev.to)} {L('is stuck in the lift, no rent', 'ლიფტშია გაჭედილი, ქირა არ არის')}</>;
      return <>{tile(ev.tile)}: {L('no rent this round', 'ამ წრეზე ქირა არ არის')}</>;
    case 'tax': return <>{did(ev.p)} {L('paid', 'გადაიხადა')} <b>{M(ev.amount)}</b>, {tile(ev.tile)}</>;
    case 'card': return ( // the message itself can be read again behind the link
      <>
        {who(ev.p)}{colon} <button type="button" className="bd-link" onClick={() => showCard(ev)}>{T(board.decks[ev.deck].name)}</button>. {effectText(ev.card.effect, false, words)}
      </>
    );
    case 'cash': return ev.amount > 0
      ? <>{did(ev.p)} {L('got', 'მიიღო')} <b>{M(ev.amount)}</b> {L('from the bank', 'ბანკიდან')}</>
      : <>{did(ev.p)} {L('paid the bank', 'ბანკს გადაუხადა')} <b>{M(-ev.amount)}</b></>;
    case 'pay': return <>{did(ev.p)} {L('paid', 'გადაიხადა')} <b>{M(ev.amount)}</b> {L('to', '→')} {who(ev.to)}</>;
    case 'stuck': return ev.why !== 'card' && <>{did(ev.p)} {ev.why === 'doubles'
      ? L('rolled three doubles in a row and got stuck in the lift', 'მესამე წყვილი ზედიზედ, ლიფტში გაიჭედა')
      : L('got stuck in the lift', 'ლიფტში გაიჭედა')}</>;
    case 'stillStuck': return <>{did(ev.p)} {L(`is still in the lift, try ${ev.tries} of 3`, `ისევ ლიფტშია, ცდა ${ev.tries}/3`)}</>;
    case 'free': return <>{did(ev.p)} {{
      doubles: L('rolled doubles and got out of the lift', 'წყვილი მოუვიდა და ლიფტიდან გამოვიდა'),
      paid: L('paid the mechanic and got out of the lift', 'ხელოსანს გადაუხადა და ლიფტიდან გამოვიდა'),
      card: L('used the card and got out of the lift', 'ბარათი გამოიყენა და ლიფტიდან გამოვიდა'),
      forced: L('had to pay the mechanic after three tries', 'სამი ცდის მერე ხელოსანს მაინც გადაუხადა'),
    }[ev.how]}</>;
    case 'holiday': return ev.pot > 0
      ? <>{did(ev.p)} {L('has a day off and collects', 'ისვენებს და იღებს')} <b>{M(ev.pot)}</b></>
      : <>{did(ev.p)} {L('has a day off', 'ისვენებს')}</>;
    case 'skip': return <>{did(ev.p)} {L('is resting and skips the turn', 'ისვენებს და სვლას გამოტოვებს')}</>;
    case 'build': return <>{did(ev.p)} {L('built', 'ააშენა')} {T(board.levels[ev.level - 1])}: {tile(ev.tile)}, <b>{M(ev.cost)}</b></>;
    case 'unbuild': return <>{did(ev.p)} {L('removed a floor:', 'მოხსნა სართული:')} {tile(ev.tile)}, <b>+{M(ev.refund)}</b></>;
    case 'mortgage': return <>{did(ev.p)} {L('mortgaged', 'დააგირავა')} {tile(ev.tile)}, <b>+{M(ev.amount)}</b></>;
    case 'redeem': return <>{did(ev.p)} {L('redeemed', 'გამოისყიდა')} {tile(ev.tile)}, <b>{M(ev.amount)}</b></>;
    case 'sell': return <>{did(ev.p)} {L('sold to the bank:', 'ბანკს მიჰყიდა')} {tile(ev.tile)}, <b>+{M(ev.amount)}</b></>;
    case 'offer': return ev.trade.replaces
      ? <>{did(ev.trade.from)} {L('changed ', '')}{deal(ev.trade, L('the deal', 'გარიგება'))} {L('with', 'შეცვალა →')} {who(ev.trade.to)}</>
      : <>{did(ev.trade.from)} {L('offered ', '')}{deal(ev.trade, L('a deal', 'გარიგება'))} {L('to', 'შესთავაზა →')} {who(ev.trade.to)}</>;
    case 'look': return <>{did(ev.trade.to)} {L('is looking at ', '')}{deal(ev.trade, L('the deal', 'გარიგებას'))}{L('', ' ათვალიერებს')}</>;
    case 'trade': return <>{who(ev.trade.from)} {L('and', 'და')} {who(ev.trade.to)} {L('made ', '')}{deal(ev.trade, L('a deal', 'გარიგებაზე'))}{L('', ' შეთანხმდნენ')}</>;
    case 'decline': return ev.p === ev.trade.to
      ? <>{did(ev.p)} {L('declined ', '')}{deal(ev.trade, L('the deal', 'გარიგებაზე'))}{L('', ' უარი თქვა')}</>
      : <>{did(ev.p)} {L('withdrew ', '')}{deal(ev.trade, L('the deal', 'გარიგება'))}{L('', ' გააუქმა')}</>;
    case 'lapsed': return <>{deal(ev.trade, L('The deal', 'გარიგება'))} {L('between', 'ჩაიშალა:')} {who(ev.trade.from)}{L(' and', ',')} {who(ev.trade.to)}{L(' fell through', '')}</>;
    case 'notice': {
      const notice = NOTICES.find((n) => n.id === ev.id);
      return notice && <>{L('Notice:', 'განცხადება:')} {T(notice.rule)}</>;
    }
    case 'noticeEnd': return L('The notice was taken down.', 'განცხადება ჩამოხსნეს.');
    case 'grant': return <>{did(ev.p)} {L('gave one more minute to', '+1 წუთი →')} {who(ev.to)}</>;
    case 'away': return <>{did(ev.p)} {L('stepped away, autopilot is on', 'გავიდა, ავტოპილოტი ჩაირთო')}</>;
    case 'back': return <>{did(ev.p)} {L('is back', 'დაბრუნდა')}</>;
    case 'bankrupt': return <>{did(ev.p)} {{
      debt: L('went bankrupt', 'გაკოტრდა'), resigned: L('gave up', 'დანებდა'), left: L('left the game', 'თამაშიდან გავიდა'),
    }[ev.why]}</>;
    case 'win': return <>{did(ev.p)} {L('won the game', 'მოიგო')}</>;
    case 'admin': {
      const { change } = ev;
      const admin = L('Admin', 'ადმინი:');
      if (change.type === 'cash') return change.amount > 0
        ? <>{admin} {L('gave', '')} {who(change.player)} <b>+{M(change.amount)}</b></>
        : <>{admin} {L('took money from', '')} {who(change.player)} <b>{M(change.amount)}</b></>;
      if (change.type === 'owner') return <>{admin} {L('moved', '')} {tile(change.tile)} → {change.player ? who(change.player) : L('the bank', 'ბანკი')}</>;
      if (change.type === 'level') return <>{admin} {L('rebuilt', '')} {tile(change.tile)}: {change.level ? T(board.levels[change.level - 1]) : L('no floors', 'სართულების გარეშე')}</>;
      return <>{admin} {who(change.player)} {change.stuck ? L('goes to the lift', '→ ლიფტი') : L('may leave the lift', 'ლიფტიდან გამოვიდა')}</>;
    }
    default: return null; // turn, bid: visible elsewhere
  }
}

const Line = memo(function Line({ item, landed }: { item: LogItem; landed?: number }) {
  const L = useL();
  const T = useT();
  const M = useMoney();
  const board = useStore((s) => s.board);
  const text = board && describe(item.ev, { L, T, M, board }, landed);
  return text ? <li className={item.ev.e === 'round' ? 'round' : ''}><div>{text}</div></li> : null;
});

/** Money that changed hands because of a card: the line of the card already says how much. */
function saidByCard(log: LogItem[], i: number) {
  if (log[i].ev.e !== 'cash' && log[i].ev.e !== 'pay') return false;
  while (log[i]?.ev.e === 'pay') i--;
  const before = log[log[i]?.ev.e === 'cash' ? i - 1 : i]?.ev;
  return before?.e === 'card' && (before.card.effect.kind === 'cash' || before.card.effect.kind === 'cashEach');
}

export function GameLog() {
  const log = useStore((s) => s.room!.log);
  const lines: ReactNode[] = [];
  // The walk after a roll belongs to the roll's own line.
  let landed: number | undefined;
  for (let i = log.length - 1; i >= 0 && lines.length < 40; i--) {
    const { ev } = log[i];
    if (saidByCard(log, i)) continue;
    if (ev.e === 'move' && ev.how === 'walk') {
      const roll = log.slice(Math.max(0, i - 3), i).findLast((x) => x.ev.e === 'dice' || x.ev.e === 'card' || x.ev.e === 'move');
      if (roll?.ev.e === 'dice' && roll.ev.p === ev.p) { landed = ev.path[ev.path.length - 1]; continue; }
    }
    lines.push(<Line key={log[i].id} item={log[i]} landed={ev.e === 'dice' ? landed : undefined} />);
    if (ev.e === 'dice') landed = undefined;
  }
  return <div className="bd-story"><ol className="bd-log">{lines}</ol></div>;
}
