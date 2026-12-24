// The paper of a square: what it is, what a visitor pays, whose it is and, for my own squares, what I can do with it.
// It lies in a cardboard folder in the colour of its set; the buttons are on a steel strip below.
import { Handshake, X } from 'lucide-react';
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import {
  airportRent, buildCost, companyRate, isOwnable, LIFT_FEE, mortgageValue, ownerOf, ownsSet, redeemCost, rentOf, sellValue, siblings, TOWER, unbuildRefund,
  whyNotBuild, whyNotMortgage, whyNotRedeem, whyNotSell, whyNotUnbuild, type Block,
} from '../../../shared/queries.ts';
import { PLAYER_COLORS, type Board, type Game, type GameAction, type OwnableTile, type Tile } from '../../../shared/types.ts';
import { Seal } from '../panels/bits.tsx';
import { act, openModal, openTile, useGame, useL, useMoney, useName, useStore, useT } from '../store.ts';
import { Button, IconButton, Img } from '../ui/index.tsx';
import { tileImage } from './BoardGrid.tsx';
import './papers.css';

const HOUSES = Object.values(import.meta.glob<string>('./skin/b[1-5].webp', { eager: true, query: '?url', import: 'default' }));

/** The place as if through a window. Somebody lives there: the light is on, and what they have built stands in front. */
export function PlaceView({ tile, owner, level = 0, mortgaged, free }: { tile: Tile; owner?: string; level?: number; mortgaged?: boolean; free?: boolean }) {
  const L = useL();
  const image = tileImage(tile);
  return (
    <span className={`pa-view ${image.type} ${owner ? 'lit' : ''} ${mortgaged ? 'shut' : ''} ${free ? 'free' : ''}`} style={{ '--o': owner } as CSSProperties}>
      <Img image={image} />
      {free && <span className="pa-sale">{L('For sale', 'იყიდება')}</span>}
      {level > 0 && <img className="pa-house" src={HOUSES[level - 1]} alt="" draggable={false} />}
    </span>
  );
}

export function Deed({ board, index }: { board: Board; index: number }) {
  const L = useL();
  const T = useT();
  const N = useName();
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    const close = () => openTile(null);
    const onDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!box.current?.contains(target) && !target.closest('.bd-tile, .bd-link, .bd-lot')) close();
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); window.removeEventListener('keydown', onKey); };
  }, []);

  const tile = board.tiles[index];
  const group = tile.kind === 'property' ? board.groups[tile.group] : null;
  const running = useGame();
  const game = running?.board === board ? running : null;
  const me = useStore((s) => s.me);
  const holding = game?.state.owned[index];
  const owner = holding && game!.state.players[holding.owner];
  const alive = game && game.state.phase !== 'over' && game.state.players[me] && !game.state.players[me].out;
  const colourOf = (i: number) => { const id = game && ownerOf(game, i); return id ? PLAYER_COLORS[game.state.players[id].color] : undefined; };
  const longest = Math.max(...T(tile.name).split(/[\s-]/).map((w) => w.length));
  return (
    <section ref={box} key={index} className="bd-deed" role="dialog" aria-label={T(tile.name)} style={{ '--g': group?.color ?? '#93a5a8' } as CSSProperties}>
      <div className="pa-folder on-paper">
        {isOwnable(tile) && (
          <span className="pa-tab">
            <b>{group ? T(group.name) : tile.kind === 'airport' ? L('Transport', 'ტრანსპორტი') : L('Companies', 'კომპანიები')}</b>
            {game && siblings(game, index).map((i) => <i key={i} title={T(board.tiles[i].name)} className={i === index ? 'here' : ''} style={{ background: colourOf(i) }} />)}
          </span>
        )}
        <article className={`pa-sheet ${isOwnable(tile) ? '' : 'plain'}`}>
          <header className="pa-name" style={{ '--long': longest } as CSSProperties}><h3>{T(tile.name)}</h3>{tile.note && <p>{T(tile.note)}</p>}</header>
          <div className="pa-side">
            <PlaceView tile={tile} owner={colourOf(index)} level={holding?.level} mortgaged={holding?.mortgaged} free={!!game && isOwnable(tile) && !holding} />
            {owner && <p className="pa-owner"><Seal id={owner.id} /><span>{L('Owner', 'მფლობელი')}</span><b>{N(owner)}</b></p>}
          </div>
          {isOwnable(tile) ? <Facts board={board} tile={tile} game={game} /> : <p className="pa-about"><About tile={tile} /></p>}
          {holding?.mortgaged && <strong className="pa-pawned">{L('Mortgaged', 'დაგირავებულია')}</strong>}
        </article>
        <IconButton label={L('Close', 'დახურვა')} className="bd-deed-x" onClick={() => openTile(null)}><X /></IconButton>
      </div>
      {alive && isOwnable(tile) && owner && (owner.id === me ? <OwnerActions game={game} tile={tile} /> : (
        <div className="pa-strip m-steel one">{/* the deal starts with this square, see TradeModal */}
          <Button onClick={() => openModal({ kind: 'trade', to: owner.id })}><Handshake />{L('Offer a deal', 'შესთავაზე გარიგება')}</Button>
        </div>
      ))}
    </section>
  );
}

function About({ tile }: { tile: Tile }) {
  const L = useL();
  const M = useMoney();
  const settings = useStore((s) => s.room!.settings);
  const pot = useStore((s) => s.room!.game?.pot ?? 0);
  switch (tile.kind) {
    case 'start': return L(`Pays ${M(settings.salary)} when you pass, ${M(settings.salary * 1.5)} when you stop here.`, `გავლისას იღებ ${M(settings.salary)}, ზედ გაჩერებისას ${M(settings.salary * 1.5)}.`);
    case 'lift': return L(`Stuck: roll doubles, pay ${M(LIFT_FEE)} or use a card. After three tries you pay anyway. If you just walked here, you are on the stairs and nothing happens.`,
      `თუ გაიჭედე: გააგორე წყვილი, გადაიხადე ${M(LIFT_FEE)} ან გამოიყენე ბარათი. მესამე ცდის მერე მაინც იხდი. თუ უბრალოდ მოხვდი აქ, კიბით მიდიხარ და არაფერი ხდება.`);
    case 'goToLift': return L('You go straight to the lift and get stuck. You get no lap bonus.', 'პირდაპირ ლიფტში მიდიხარ და იჭედები. წრის ბონუსს ვერ იღებ.');
    case 'holiday': return settings.holidayCash
      ? L(`You collect all taxes and fees paid so far (${M(pot)} now) and skip the next turn.`, `იღებ აქამდე გადახდილ ყველა გადასახადს (ახლა ${M(pot)}) და შემდეგ სვლას გამოტოვებ.`)
      : L('You rest and skip the next turn.', 'ისვენებ და შემდეგ სვლას გამოტოვებ.');
    case 'tax': return tile.mode === 'percent'
      ? L(`You pay ${tile.amount}% of your cash.`, `იხდი ნაღდი ფულის ${tile.amount}%-ს.`)
      : L(`You pay ${M(tile.amount)}.`, `იხდი ${M(tile.amount)}.`);
    case 'card': return tile.deck === 'phone'
      ? L('A message arrives. It can bring money, a bill or a trip.', 'მოდის შეტყობინება: ფული, გადასახადი ან გზა.')
      : L('Somebody writes in the building chat. It usually concerns you.', 'კორპუსის ჩატში ვიღაცამ დაწერა. როგორც წესი, შენ გეხება.');
    default: return null;
  }
}

/** What it costs a visitor, line by line. The one that counts now is marked by hand; where a notice changes the rent, the pen says so. */
function Facts({ board, tile, game }: { board: Board; tile: OwnableTile; game: Game | null }) {
  const L = useL();
  const T = useT();
  const M = useMoney();
  const double = useStore((s) => s.room!.settings.doubleRent);
  const holding = game?.state.owned[tile.index];
  const live = holding && !holding.mortgaged;

  let rows: { label: string; value: string; on: boolean; floors?: number }[];
  if (tile.kind === 'property') {
    const whole = !!game && !!holding && double && ownsSet(game, holding.owner, tile.index);
    rows = tile.rents.map((rent, level) => ({ label: level ? T(board.levels[level - 1]) : L('Rent', 'ქირა'), value: M(rent), on: holding?.level === level && !(whole && !level), floors: level }));
    if (double) rows.splice(1, 0, { label: L('With the full set', 'სრული კომპლექტით'), value: M(tile.rents[0] * 2), on: whole && !holding?.level, floors: 0 });
  } else {
    const all = tile.kind === 'airport' ? board.airports : board.companies;
    const count = game && holding ? siblings(game, tile.index).filter((i) => ownerOf(game, i) === holding.owner).length : 0;
    rows = all.map((_, i) => ({
      label: L(`${i + 1} of these`, `${i + 1} ცალი`),
      value: tile.kind === 'airport' ? M(airportRent(i + 1)) : L(`dice ×${companyRate(i + 1)}`, `კამათელი ×${companyRate(i + 1)}`), on: count === i + 1,
    }));
  }
  const now = live ? (tile.kind === 'company' ? L(`dice ×${rentOf(game!, tile.index, 1)}`, `კამათელი ×${rentOf(game!, tile.index, 1)}`) : M(rentOf(game!, tile.index))) : '';
  return (
    <div className="pa-facts num">
      <ol className={`pa-rents ${holding?.mortgaged ? 'void' : ''}`}>
        {tile.kind !== 'property' && <li>{L('Rent if the owner has', 'ქირა, თუ მფლობელს აქვს')}</li>}
        {rows.map(({ label, value, on, floors }) => (
          <li key={label} className={on && live ? 'on' : ''}>
            {floors !== undefined && <i className={floors === TOWER ? 'tower' : ''}>{Array.from({ length: floors === TOWER ? 1 : floors }, (_, k) => <u key={k} />)}</i>}
            <span>{label}</span><b>{on && live && now !== value ? <><s>{value}</s><em>{now}</em></> : value}</b>
          </li>
        ))}
      </ol>
      <dl className={`pa-money ${game && !holding ? 'free' : ''}`}>
        <div><dt>{L('Price', 'ფასი')}</dt><dd>{M(tile.price)}</dd></div>
        {tile.kind === 'property' && <div><dt>{L('1 floor', '1 სართული')}</dt><dd>{M(game ? buildCost(game, tile.index) : tile.buildCost)}</dd></div>}
        <div><dt>{L('Mortgage', 'გირაო')}</dt><dd>{M(mortgageValue(tile))}</dd></div>
      </dl>
    </div>
  );
}

const NEVER: Block[] = ['notBuildable', 'maxLevel', 'noFloors', 'ruleOff']; // no button for what this square cannot do at all

function OwnerActions({ game, tile }: { game: Game; tile: OwnableTile }) {
  const L = useL();
  const M = useMoney();
  const me = useStore((s) => s.me);
  const i = tile.index;
  const { mortgaged } = game.state.owned[i];
  const auction = game.state.phase === 'auction';
  const reasons: Partial<Record<Block, string>> = {
    notYourTurn: L('on your turn', 'შენს სვლაზე'),
    needSet: L('needs the full set', 'ჯერ კომპლექტი შეავსე'),
    setMortgaged: L('the set has a mortgage', 'კომპლექტში გირაოა'),
    uneven: L('floors must stay even', 'თანაბრად უნდა აშენდეს'),
    noCash: L('not enough money', 'ფული არ გყოფნის'),
    hasFloors: L('remove the floors first', 'ჯერ სართულები მოხსენი'),
    mortgaged: L('redeem it first', 'ჯერ გამოისყიდე'),
  };
  const button = (type: 'build' | 'unbuild' | 'mortgage' | 'redeem' | 'sell', label: string, amount: string, why: Block | null, lamp = false): ReactNode => !(why && NEVER.includes(why)) && (
    <Button kind={lamp ? 'lamp' : 'ghost'} disabled={!!why || auction} onClick={() => act({ type, tile: i } as GameAction)}>
      <span>{label} <b className="num">{amount}</b>{(why || auction) && <small>{why ? reasons[why] : L('after the auction', 'აუქციონის მერე')}</small>}</span>
    </Button>
  );
  return (
    <div className="pa-strip m-steel">
      {button('build', L('Add a floor', 'დაამატე სართული'), `−${M(buildCost(game, i))}`, whyNotBuild(game, me, i), true)}
      {button('unbuild', L('Remove a floor', 'მოხსენი სართული'), `+${M(unbuildRefund(game, i))}`, whyNotUnbuild(game, me, i))}
      {mortgaged
        ? button('redeem', L('Redeem', 'გამოისყიდე'), `−${M(redeemCost(tile))}`, whyNotRedeem(game, me, i), true)
        : button('mortgage', L('Mortgage', 'დააგირავე'), `+${M(mortgageValue(tile))}`, whyNotMortgage(game, me, i))}
      {button('sell', L('Sell to the bank', 'მიყიდე ბანკს'), `+${M(sellValue(tile))}`, whyNotSell(game, me, i))}
    </div>
  );
}
