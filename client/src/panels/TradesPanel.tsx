import { ArrowLeftRight, ArrowRight, Handshake, X } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';
import { alive, isTradePossible, ownable } from '../../../shared/queries.ts';
import type { Game, Trade, TradeSide } from '../../../shared/types.ts';
import { act, openModal, useGame, useL, useMoney, useName, useStore, useT } from '../store.ts';
import { Badge, Button, IconButton, Who } from '../ui/index.tsx';
import { tileColor, useCalm } from './bits.tsx';
import { doubts, isEmpty } from './worth.ts';

/** Open offers, a slip of paper each. The one that waits for my answer comes first, in the light. */
export function TradesPanel(_: object) {
  const L = useL();
  const game = useGame();
  const me = useStore((s) => s.me);
  const calm = useCalm();
  if (!game) return null;
  const { trades, players } = game.state;
  const rank = (t: Trade) => (t.to === me ? 0 : t.from === me ? 1 : 2);
  const canDeal = !!players[me] && !players[me].out && alive(game).length > 1;
  return (
    <section className={`wl-case wl-notes ${trades.length ? '' : canDeal ? 'bare' : 'bare idle'} ${calm ? 'calm' : ''} ${trades.some((t) => t.to === me) ? 'call' : ''}`}>
      <header>
        <h3 className="px">{L('Deals', 'გარიგებები')}</h3>
        {canDeal && <Button kind="dark" size="small" title={L('New deal', 'ახალი გარიგება')} onClick={() => openModal({ kind: 'trade' })}><Handshake /><span>{L('New', 'ახალი')}<span className="wl-wide"> {L('deal', 'გარიგება')}</span></span></Button>}
      </header>
      {trades.length > 0 && <div className="wl-in">{[...trades].sort((a, b) => rank(a) - rank(b) || b.at - a.at).map((t) => <Offer key={t.id} trade={t} />)}</div>}
    </section>
  );
}

/** What I get and what I give. Between two others: who offers whom, and what for what. */
function Offer({ trade }: { trade: Trade }) {
  const L = useL();
  const N = useName();
  const game = useGame()!;
  const me = useStore((s) => s.me);
  const kind = trade.to === me ? 'lit' : trade.from === me ? 'own' : 'quiet';
  const other = game.state.players[kind === 'own' ? trade.to : trade.from];
  const why = kind === 'lit' && whyNotAccept(L, game, trade);
  const trap = kind === 'lit' && doubts(game, trade).length > 0;
  const look = () => openModal({ kind: 'viewTrade', trade });
  return (
    <article className={`gp-offer ${kind}`}>
      <div className="wl-slip">
        <button type="button" className="gp-offer-body" title={L('View the deal', 'გარიგების ნახვა')} onClick={look}>
          {kind === 'quiet' ? <>
            <span className="wl-who"><Who id={trade.from} size={22} /><ArrowRight /><Who id={trade.to} size={22} /></span>
            <span className="wl-what"><Things side={trade.give} /><ArrowLeftRight /><Things side={trade.want} /></span>
          </> : <>
            <span className="wl-who">
              <Badge token={other.token} color={other.color} size="26px" />
              <b>{N(other)}</b>
              <small>{kind === 'lit' ? L('offers you', 'გთავაზობს') : trade.seen ? L('is thinking', 'ფიქრობს') : L('has not seen it yet', 'ჯერ არ უნახავს')}</small>
            </span>
            <Line label={L('you get', 'იღებ')}><Things side={kind === 'lit' ? trade.give : trade.want} /></Line>
            <Line label={L('you give', 'აძლევ')}><Things side={kind === 'lit' ? trade.want : trade.give} /></Line>
            {trap && <strong>{L('Suspicious, take a good look', 'საეჭვოა, ჯერ კარგად ნახე')}</strong>}
          </>}
        </button>
        {kind !== 'quiet' && <IconButton label={kind === 'own' ? L('Withdraw the offer', 'შეთავაზების გაუქმება') : L('Decline', 'უარი')} onClick={() => act({ type: 'decline', trade: trade.id })}><X /></IconButton>}
      </div>
      {kind === 'lit' && (
        <div className="wl-answer">
          <Button size="small" disabled={!!why} title={why || undefined}  kind={trap ? 'dark' : 'lamp'} onClick={() => accept(game, trade)}>{L('Accept', 'თანხმობა')}</Button>
          <Button size="small" kind={trap ? 'lamp' : 'dark'} onClick={look}>{L('View', 'ნახვა')}</Button>
        </div>
      )}
      {why && <p>{why}</p>}
    </article>
  );
}

const Line = ({ label, children }: { label: string; children: ReactNode }) => <span className="wl-line"><i>{label}</i>{children}</span>;

export const whyNotAccept = (L: ReturnType<typeof useL>, game: Game, trade: Trade) =>
  game.state.phase === 'auction' ? L('Wait until the auction is over', 'დაელოდე აუქციონის დასრულებას')
    : trade.want.cash > Math.max(0, game.state.players[trade.to].cash) ? L('You do not have that much cash', 'ამდენი ნაღდი ფული არ გაქვს')
    : !isTradePossible(game, trade) ? L('This deal is not possible right now', 'ეს გარიგება ახლა ვერ შედგება') : null;

/** Yes to an offer. If it looks like a trap, that takes a second thought. */
const accept = (game: Game, trade: Trade) => (doubts(game, trade).length ? openModal({ kind: 'viewTrade', trade, sure: true }) : act({ type: 'accept', trade: trade.id }));

/** Accept / Change / Decline for the receiver, Withdraw for the sender. */
export function OfferButtons({ trade }: { trade: Trade }) {
  const L = useL();
  const game = useGame()!;
  const me = useStore((s) => s.me);
  if (trade.from === me) return <div className="gp-btns"><Button kind="ghost" onClick={() => act({ type: 'decline', trade: trade.id })}>{L('Withdraw', 'გაუქმება')}</Button></div>;
  if (trade.to !== me) return null;
  const why = whyNotAccept(L, game, trade), trap = doubts(game, trade).length > 0;
  return (
    <div className="gp-btns">
      <Button kind={trap ? 'ghost' : 'lamp'} disabled={!!why} onClick={() => accept(game, trade)}>{L('Accept', 'თანხმობა')}</Button>
      <Button kind="ghost" onClick={() => openModal({ kind: 'trade', counter: trade })}>{L('Change', 'შეცვლა')}</Button>
      <Button kind={trap ? 'lamp' : 'ghost'} onClick={() => act({ type: 'decline', trade: trade.id })}>{L('Decline', 'უარი')}</Button>
      {why && <span className="gp-none">{why}</span>}
    </div>
  );
}

/** What one side puts on the table: money first, then the squares, each marked with a highlighter in the colour of its set. */
function Things({ side }: { side: TradeSide }) {
  const L = useL();
  const T = useT();
  const M = useMoney();
  const game = useGame()!;
  const things: ReactNode[] = [
    ...(side.cash > 0 ? [<b key="cash" className="num">{M(side.cash)}</b>] : []),
    ...side.tiles.flatMap((i) => {
      const tile = ownable(game, i);
      return tile ? [<mark key={i} style={{ '--c': tileColor(game.board, tile) } as CSSProperties}>{T(tile.name)}</mark>] : [];
    }),
    ...(side.freeCards > 0 ? [<span key="card" title={L('Lift card', 'ლიფტის ბარათი')}>{L('card', 'ბარათი')}{side.freeCards > 1 && ` ×${side.freeCards}`}</span>] : []),
  ];
  return <span className="wl-things">{isEmpty(side) ? L('nothing', 'არაფერი') : things.flatMap((thing, i) => (i ? [', ', thing] : [thing]))}</span>;
}
