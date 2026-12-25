// Bidding on the tile nobody bought: the lights go down, one lamp stays on over the lot. Takes over the courtyard while it runs.
import { useEffect, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { airportRent, companyRate, MIN_RAISE, ownable } from '../../../shared/queries.ts';
import { PLAYER_COLORS, type Auction, type Game, type PlayerState } from '../../../shared/types.ts';
import { sfx } from '../audio.ts';
import { act, openTile, useL, useMoney, useName, useStore, useT } from '../store.ts';
import { Bulbs } from '../ui/Bulbs.tsx';
import { Badge, Button } from '../ui/index.tsx';
import { PlaceView } from './Deed.tsx';
import { useLeft } from './Timer.tsx';
import gavel from './skin/paper-gavel.webp';
import './papers.css';

export function AuctionPanel({ game, auction }: { game: Game; auction: Auction }) {
  const L = useL();
  const T = useT();
  const M = useMoney();
  const [small] = useState(() => matchMedia('(max-width: 700px), (max-height: 500px)').matches); // no room in the courtyard: the desk moves to the lower edge of the screen
  const seconds = Math.ceil(useLeft(auction.endsAt) / 1000);
  const last = seconds > 0 && seconds <= 3;
  useEffect(() => { if (last) sfx('tick'); }, [last, seconds]);
  const tile = ownable(game, auction.tile)!;
  const facts = tile.kind === 'property' ? `${L('Rent', 'ქირა')} ${M(tile.rents[0])} – ${M(tile.rents[5])}`
    : tile.kind === 'airport' ? `${L('Rent', 'ქირა')} ${M(airportRent(1))} – ${M(airportRent(game.board.airports.length))}`
    : `${L('Dice', 'კამათელი')} ×${companyRate(1)} – ×${companyRate(game.board.companies.length)}`;
  const desk = <Desk game={game} auction={auction} seconds={seconds} last={last} small={small} />;
  return (
    <section className={`bd-auction ${last ? 'last' : ''} ${small ? 'small' : ''}`} style={{ '--g': tile.kind === 'property' ? game.board.groups[tile.group].color : '#93a5a8' } as CSSProperties}>
      {/* on the dark board the lot itself stays lit */}
      <style>{`.bd-grid > .bd-tile[data-tile="${auction.tile}"] { z-index: 63; }`}</style>
      <i className="pa-stage" aria-hidden />
      <h3 className="pa-evening">{L('Auction', 'აუქციონი')}</h3>
      <button type="button" className="bd-lot" onClick={() => openTile(auction.tile)}>
        <PlaceView tile={tile} />
        <b className="h-display">{T(tile.name)}</b>
        <span className="num">{facts}</span>
      </button>
      <p className="pa-price num">{L('Price', 'ფასი')}<b>{M(tile.price)}</b></p>
      <span className="pa-gavel" key={last ? seconds : 'up'} aria-hidden><img src={gavel} alt="" /></span>
      {small ? createPortal(desk, document.body) : desk}
    </section>
  );
}

/** What was bid, by whom, how long it can still be topped, and the buttons to do it. */
function Desk({ game, auction, seconds, last, small }: { game: Game; auction: Auction; seconds: number; last: boolean; small: boolean }) {
  const L = useL();
  const M = useMoney();
  const N = useName();
  const me = useStore((s) => s.room?.game?.players[s.me]);
  const [custom, setCustom] = useState('');
  const [span, setSpan] = useState(seconds); // as many lamps as seconds; a bid at the last moment lights some of them again
  if (seconds > span) setSpan(seconds);
  const { players, order } = game.state;
  const bidder = auction.bidder ? players[auction.bidder] : null;
  const passed = !!me && auction.passed.includes(me.id);
  const leading = !!me && auction.bidder === me.id;
  const playing = !!me && !me.out && !passed;
  const next = auction.bid + MIN_RAISE;
  const broke = playing && !leading && me.cash < next;
  const bid = (amount: number) => act({ type: 'bid', amount });
  const typed = Number(custom);
  const typedOk = Number.isInteger(typed) && typed >= next && !!me && typed <= me.cash;
  const pass = <Button kind={broke ? 'lamp' : 'ghost'} onClick={() => act({ type: 'passAuction' })}>{L('Pass', 'პასი')}</Button>;
  return (
    <div className={`pa-desk ${small ? 'small' : ''} ${last ? 'last' : ''}`} style={{ '--c': bidder ? PLAYER_COLORS[bidder.color] : undefined } as CSSProperties}>
      <div className={`pa-board ${bidder ? 'taken' : ''}`} style={{ '--n': M(auction.bid).length } as CSSProperties}>
        <span className="pa-bidder" key={auction.bidder}>{bidder ? <><Badge token={bidder.token} color={bidder.color} size="var(--face)" alive mood="star" /><b>{N(bidder)}</b></> : <b>{L('No bids yet', 'ჯერ არავის უთქვამს ფასი')}</b>}</span>
        <Bulbs key={auction.bid} className="pa-sum" text={M(auction.bid)} height={60} />
        <Bulbs className="pa-secs" text={String(seconds).padStart(2)} height={60} />
        <span className="pa-lamps" aria-hidden>{Array.from({ length: span }, (_, i) => <i key={i} className={i < seconds ? 'on' : ''} />)}</span>
      </div>
      <div className="pa-house-row">
        <span>{order.filter((id) => !players[id].out).map((id) => <Pane key={id} player={players[id]} light={auction.passed.includes(id) ? 'off' : auction.bidder === id ? 'top' : ''} />)}</span>
        {playing && <p className="num">{L(`You have ${M(me.cash)}`, `გაქვს ${M(me.cash)}`)}</p>}
      </div>
      {playing && !leading && !broke && (
        <>
          <div className="pa-quick">
            {[MIN_RAISE, 50, 100].map((step) => (
              <Button key={step} disabled={auction.bid + step > me.cash} onClick={() => bid(auction.bid + step)}><span>+{M(step)}<small aria-hidden>{M(auction.bid + step)}</small></span></Button>
            ))}
          </div>
          <form className="pa-own" onSubmit={(e) => { e.preventDefault(); if (typedOk) { bid(typed); setCustom(''); } }}>
            <input className="ui-input num" inputMode="numeric" value={custom} aria-label={L('Your bid', 'შენი ფასი')}
              placeholder={`${M(next)}+`} onChange={(e) => setCustom(e.target.value.replace(/\D/g, '').slice(0, 6))} />
            <Button type="submit" kind="dark" disabled={!typedOk}>{L('Bid', 'დადე')}</Button>
            {pass}
          </form>
        </>
      )}
      {broke && <div className="pa-say bad"><p>{L(`The next bid is ${M(next)}. You cannot pay that.`, `შემდეგი ფასია ${M(next)}. ამდენი არ გაქვს.`)}</p>{pass}</div>}
      {leading && <div className="pa-say lead"><p>{L('Your bid is the highest.', 'ყველაზე მეტი შენ თქვი.')}</p></div>}
      {passed && <div className="pa-say"><p>{L('You are out of this auction.', 'ამ აუქციონიდან გახვედი.')}</p></div>}
    </div>
  );
}

/** Everybody who can still bid has the light on. */
function Pane({ player, light }: { player: PlayerState; light: '' | 'off' | 'top' }) {
  const L = useL();
  const N = useName();
  return (
    <i className={light} style={{ '--c': PLAYER_COLORS[player.color] } as CSSProperties} title={light === 'off' ? `${N(player)}: ${L('Pass', 'პასი')}` : N(player)}>
      <Badge token={player.token} color={player.color} size="var(--pane)" off={light === 'off'} mood={light === 'off' ? undefined : 'tense'} />
    </i>
  );
}
