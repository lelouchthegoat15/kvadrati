// A deal: two people at one table, each half in the light of whoever sits there. The squares lie on it as they look on the board;
// what is picked lights up in the colour of whoever gets it. Making, changing and reading a deal.
import { ArrowLeftRight, Check, CircleAlert, Minus, Plus, Puzzle, Scale } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { PHRASES } from '../../../shared/phrases.ts';
import { alive, LIFT_FEE, mortgageValue, ownable, ownerOf, siblings, tilesOf, whyNotTrade } from '../../../shared/queries.ts';
import { PLAYER_COLORS, type Game, type OwnableTile, type Trade, type TradeSide } from '../../../shared/types.ts';
import { sfx } from '../audio.ts';
import { measures, TileView, useFaces } from '../board/BoardGrid.tsx';
import { COIN, depthOf } from '../board/geometry.ts';
import { act, openModal, openTile, useGame, useL, useMoney, useName, useStore, useT } from '../store.ts';
import { Bulbs } from '../ui/Bulbs.tsx';
import type { Mood } from '../ui/faces.ts';
import { Badge, Button, Img, Modal, Range, Who } from '../ui/index.tsx';
import { breakable, dealStatus, newerOffer, Seal, tileImage } from './bits.tsx';
import { OfferButtons, whyNotAccept } from './TradesPanel.tsx';
import { bySet, doubts, isEmpty, MAX_OFFERS, movedSets, sideValue, type Deal, type Doubt } from './worth.ts';
import './deals.css';

type Part = 'give' | 'want';
type Thing = number | 'card'; // a square by its index, or a lift card
const NOTHING: TradeSide = { cash: 0, tiles: [], freeCards: 0 };
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const looked = new Set<string>(); // `seen` only shows up after the animations, by then the offer may be opened again

/** Opening an offer made to me tells the others, once. */
function useLook(id?: string) {
  const unseen = useStore((s) => s.room?.game?.trades.some((t) => t.id === id && t.to === s.me && !t.seen));
  useEffect(() => {
    if (!id || !unseen || looked.has(id)) return;
    looked.add(id);
    act({ type: 'look', trade: id });
  }, [id, unseen]);
}

// ---------------------------------------------------------------- the cards

const LIFT_CARD = { kind: 'company', id: 'lift', index: 1, name: { en: 'Lift card', ka: 'ლიფტის ბარათი' }, price: LIFT_FEE, image: { type: 'art', id: 'lift' } } satisfies Partial<OwnableTile> as unknown as OwnableTile;
const SEAM = 4, SETS_APART = 16, ROWS_APART = 9; // px, as in deals.css

/** The largest cards with which all these sets fit onto the table; 0 if even the smallest do not. */
function cardSize(sets: number[], width: number, height: number, deep: number, min: number, max: number) {
  for (let u = max; u >= min; u--) {
    let rows = 1, x = 0;
    for (const n of sets) {
      const w = n * (u + SEAM);
      if (x && x + w > width) { rows++; x = 0; }
      rows += Math.ceil(w / width) - 1;
      x += w + SETS_APART;
    }
    if (rows * (u * deep + ROWS_APART) <= height) return u;
  }
  return 0;
}

const css = (el: Element, name: string) => parseFloat(getComputedStyle(el).getPropertyValue(name)) || 0;

/** One size for both halves, so large that everything is in view at once. On an upright phone each half is a single row that is pushed sideways.
 * Where even the smallest cards (--min) do not fit, the table scrolls and what stands around it stays in view. */
function useCards(hands: number[][]) {
  const { side } = useGame()!.board;
  const table = useRef<HTMLDivElement>(null);
  const [{ size, room }, setFit] = useState<{ size: number; room?: number }>({ size: 0 }); // room: only if there is too little of it
  useLayoutEffect(() => {
    const box = table.current!, modal = box.closest<HTMLElement>('.ui-modal')!;
    const fit = (smaller = false) => {
      const foot = modal.lastElementChild as HTMLElement;
      const deep = depthOf(side) + COIN / 2, stacked = getComputedStyle(box).gridTemplateColumns.split(' ').length === 1;
      const rest = foot.offsetTop + foot.offsetHeight - box.offsetHeight + css(modal, 'padding-bottom') + 2; // everything around the two halves
      const free = innerHeight - 2 * css(modal.parentElement!, 'padding-top') - rest;
      const halves = ([...box.children] as HTMLElement[]).map((half) => {
        const list = half.querySelector<HTMLElement>('.dl-cards, .gp-partners')!; // the cards, or who could sit there
        const own = getComputedStyle(half).flexDirection === 'row' ? 0 // the header stands beside them
          : ([...half.children] as HTMLElement[]).reduce((sum, x) => sum + (x === list ? 0 : x.offsetHeight + css(half, 'row-gap')), 0);
        return { list, own, width: half.clientWidth, cards: list.matches('.dl-cards') };
      });
      const rows = halves.filter((half) => half.cards), seat = halves.find((half) => !half.cards);
      const taken = halves.reduce((sum, half) => sum + half.own, css(box, 'row-gap') + (seat?.list.scrollHeight ?? 0));
      const height = (half: typeof halves[number]) => (stacked ? (free - taken) / rows.length : free - half.own);
      const [min, max] = [css(box, '--min'), css(box, '--max')];
      const size = Math.min(...rows.map((half, n) => (stacked
        ? Math.min(max, Math.floor((height(half) - css(half.list, 'padding-bottom') - 14) / deep))
        : cardSize(hands[n], half.width, height(half), deep, min, max))));
      const tight = size < min || (!stacked && !!seat && seat.list.scrollHeight > height(seat));
      const next = { size: Math.max(min, size), room: tight ? Math.max(90, stacked ? free : Math.min(...halves.map(height))) : undefined };
      setFit((was) => (smaller && next.size >= was.size && !next.room ? was : next));
    };
    const resized = () => fit();
    const watch = new ResizeObserver(() => fit(true)); // more is said below: the cards make room, but do not grow back under the finger
    fit();
    watch.observe(modal);
    window.addEventListener('resize', resized);
    return () => { watch.disconnect(); window.removeEventListener('resize', resized); };
  }, [JSON.stringify(hands), side]);
  return { ref: table, className: `dl-table ${room ? 'over' : ''} ${size < 58 ? 'tiny' : ''}`, style: { ...measures(side), '--u': `${size}px`, '--room': `${room}px` } as CSSProperties };
}

/** Squares and lift cards of one side, sorted into their sets. `picked` ones are in the light of `getter`. */
function Cards({ tiles, cards, owner, getter, picked, onPick, children }: {
  tiles: number[]; cards: number; owner: string; getter: string; picked?: TradeSide; onPick?: (thing: Thing, on: boolean) => void; children?: ReactNode;
}) {
  const L = useL();
  const M = useMoney();
  const game = useGame()!;
  const me = useStore((s) => s.me);
  const face = useFaces(game.board);
  const color = (id: string) => PLAYER_COLORS[game.state.players[id].color];
  const card = (thing: Thing, key: number, on: boolean) => {
    const tile = thing === 'card' ? LIFT_CARD : ownable(game, thing)!;
    const mortgaged = thing !== 'card' && game.state.owned[thing]?.mortgaged;
    const last = thing !== 'card' && !(onPick && getter === owner) && siblings(game, thing).length > 1 && siblings(game, thing).every((i) => i === thing || ownerOf(game, i) === getter);
    return (
      <span key={key} className={`dl-card ${on ? 'on' : ''}`} data-own={thing}>
        <TileView
          tile={tile} side={game.board.side} strip="bottom" {...face(tile)} under={M(tile.price - (mortgaged ? mortgageValue(tile) : 0))} level={0} mortgaged={!!mortgaged} lit={false}
          owner={color(on ? getter : owner)} pressed={onPick && on} enough={0.2} onTile={onPick && (() => onPick(thing, !on))}
        />
        {mortgaged && <em className={tile.kind}>{L('mortgaged', 'გირაო')}</em>}
        {last && <i className="dl-last" title={getter === me ? L('Completes your set', 'კომპლექტს შეგივსებს') : L('Completes their set', 'კომპლექტს შეუვსებს')}><Puzzle /></i>}
        {on && onPick && <i className="dl-tick"><Check /></i>}
      </span>
    );
  };
  return (
    <div className="dl-cards">
      {children}
      {bySet(game.board, tiles).map((set) => <div key={set.id} className="dl-set">{set.tiles.map((i) => card(i, i, !!picked?.tiles.includes(i)))}</div>)}
      {cards > 0 && <div className="dl-set">{Array.from({ length: cards }, (_, n) => card('card', n, n < (picked?.freeCards ?? 0)))}</div>}
    </div>
  );
}

// ---------------------------------------------------------------- both halves and what lies between them

/** What somebody thinks of the deal shows in their face. */
function moodOf(game: Game, deal: Deal, id: string): Mood | undefined {
  const given = sideValue(game, id === deal.from ? deal.give : deal.want), got = sideValue(game, id === deal.from ? deal.want : deal.give);
  const more = (got - given) / Math.max(got, given, 1);
  if (movedSets(game, deal).some((s) => s.has === id)) return more < -0.6 ? undefined : 'love';
  return more > 0.55 ? 'rich' : more > 0.12 ? 'glad' : more < -0.45 ? 'broke' : more < -0.12 ? 'sad' : undefined;
}

function Half({ id, part, title, under, mood, aside, children }: {
  id: string; part: Part; title: ReactNode; under: ReactNode; mood?: Mood; aside?: ReactNode; children: ReactNode;
}) {
  const p = useGame()!.state.players[id];
  return (
    <section className={`dl-half ${part}`} style={{ '--o': PLAYER_COLORS[p.color] } as CSSProperties}>
      <header>
        <Badge token={p.token} color={p.color} size="var(--face)" alive big mood={mood} />
        <div><h3 className="px">{title}</h3><p>{under}</p></div>
        {aside}
      </header>
      {children}
    </section>
  );
}

/** The spirit level: its bubble goes to whoever is better off. Beside it the sums, below it the same in words. `left` is whose things lie on the left. */
function Balance({ deal, left, mute, children }: { deal: Deal; left: string; mute?: boolean; children?: ReactNode }) {
  const L = useL();
  const T = useT();
  const M = useMoney();
  const N = useName();
  const game = useGame()!;
  const me = useStore((s) => s.me);
  const right = left === deal.from ? deal.to : deal.from;
  const [given, got] = (left === deal.from ? [deal.give, deal.want] : [deal.want, deal.give]).map((side) => sideValue(game, side)); // by the left one
  const more = got - given, amount = <b className="num">{M(Math.abs(more))}</b>;
  return (
    <div className="dl-balance" title={L('Counted by the prices of the squares', 'დათვლილია უჯრების ფასებით')}>
      <div className="dl-level" style={{ '--lean': -more / Math.max(given, got, 1) } as CSSProperties}><b className="num">{M(given)}</b><i /><b className="num">{M(got)}</b></div>
      {!mute && <p className="dl-verdict">
        {!given && !got ? L('Pick what you give and what you get', 'აირჩიე, რას აძლევ და რას იღებ')
          : !more ? L('Both sides are worth the same', 'ორივე მხარე თანაბარია')
          : left === me ? (more > 0 ? <span>{L('You get ', 'შენ ')}{amount}{L(' more', '-ით მეტს იღებ')}</span> : <span>{L('You give ', 'შენ ')}{amount}{L(' more', '-ით მეტს აძლევ')}</span>)
          : <span><Who id={more > 0 ? left : right} size={24} /> {L('gets ', '')}{amount}{L(' more', '-ით მეტს იღებს')}</span>}
        {children}
      </p>}
      {!mute && [left, right].map((id) => {
        const made = movedSets(game, deal).filter((s) => s.has === id).map((s) => T(s.name));
        return made.length > 0 && <p key={id} className="dl-set-made"><Puzzle /><span>{id === me ? L('You complete', 'შენ ავსებ:') : <><b>{N(game.state.players[id])}</b> {L('completes', 'ავსებს:')}</>} <b>{made.join(', ')}</b></span></p>;
      })}
    </div>
  );
}

// ---------------------------------------------------------------- making an offer

export function TradeModal({ to, counter, onClose }: { to?: string; counter?: Trade; onClose: () => void }) {
  const game = useGame();
  const me = useStore((s) => s.me);
  const others = game ? alive(game).filter((id) => id !== me) : [];
  const playing = !!game && alive(game).includes(me) && others.length > 0;
  useEffect(() => { if (!playing) onClose(); }, [playing, onClose]);
  useLook(counter?.id);
  return playing ? <Making to={to} counter={counter} others={others} onClose={onClose} /> : null;
}

function Making({ to, counter, others, onClose }: { to?: string; counter?: Trade; others: string[]; onClose: () => void }) {
  const N = useName();
  const L = useL();
  const T = useT();
  const M = useMoney();
  const game = useGame()!;
  const { players } = game.state;
  const me = useStore((s) => s.me);
  const [partner, setPartner] = useState(counter?.from ?? to ?? null);
  const [give, setGive] = useState(counter?.want ?? NOTHING);
  const [want, setWant] = useState(() => { // the square whose paper is open is what this is about
    const { tile, room } = useStore.getState();
    return counter?.give ?? (tile !== null && to && room?.game?.owned[tile]?.owner === to ? { ...NOTHING, tiles: [tile] } : NOTHING);
  });
  const [note, setNote] = useState('');
  const [sent, setSent] = useState(false);
  const other = partner && others.includes(partner) ? partner : others.length === 1 ? others[0] : null;
  useEffect(() => openTile(null), []);
  useEffect(() => {
    if (!sent) return;
    const timer = setTimeout(onClose, 420); // pushed over to the other one
    return () => clearTimeout(timer);
  }, [sent]);

  // The game goes on while this is open: drop whatever can no longer be handed over.
  const valid = (id: string, side: TradeSide): TradeSide => ({
    cash: Math.min(side.cash, Math.max(0, players[id].cash)),
    tiles: side.tiles.filter((i) => !whyNotTrade(game, id, i)),
    freeCards: Math.min(side.freeCards, players[id].freeCards),
  });
  const sides = { give: valid(me, give), want: other ? valid(other, want) : NOTHING };
  const deal: Deal | null = other ? { from: me, to: other, ...sides } : null;
  const change = { give: setGive, want: setWant };
  const free = (id: string) => tilesOf(game, id).filter((i) => !whyNotTrade(game, id, i));
  const hand = (id: string) => [...bySet(game.board, free(id)).map((s) => s.tiles.length), ...(players[id].freeCards ? [players[id].freeCards] : [])];
  const table = useCards(other ? [hand(me), hand(other)] : [hand(me)]);

  // Money evens a deal out: what one side pays too much comes back first, the rest is paid by the other one.
  const gap = sideValue(game, sides.give) - sideValue(game, sides.want);
  const [rich, poor]: Part[] = gap > 0 ? ['give', 'want'] : ['want', 'give'];
  const back = Math.min(Math.abs(gap), sides[rich].cash);
  const more = Math.min(Math.abs(gap) - back, Math.max(0, players[(poor === 'give' ? me : other) ?? me].cash) - sides[poor].cash);
  const even = () => {
    sfx('cash');
    change[rich]({ ...sides[rich], cash: sides[rich].cash - back });
    change[poor]({ ...sides[poor], cash: sides[poor].cash + more });
  };
  const full = game.state.trades.filter((t) => t.from === me).length >= MAX_OFFERS;
  const send = () => {
    const open = counter && game.state.trades.some((t) => t.id === counter.id); // withdrawn meanwhile: then this is a new offer
    act({ type: 'offer', ...deal!, note: note.trim(), ...(open && { replaces: counter.id }) });
    if (still()) onClose(); else setSent(true);
  };

  const half = (part: Part, id: string) => {
    const side = sides[part], p = players[id], mine = part === 'give';
    const held = tilesOf(game, id).filter((i) => whyNotTrade(game, id, i)); // floors hold the whole set
    const pick = (thing: Thing, on: boolean) => {
      sfx('step');
      change[part](thing === 'card' ? { ...side, freeCards: side.freeCards + (on ? 1 : -1) } : { ...side, tiles: on ? [...side.tiles, thing] : side.tiles.filter((i) => i !== thing) });
    };
    return (
      <Half
        key={id} id={id} part={part} mood={deal ? moodOf(game, deal, id) : undefined}
        title={mine ? L('You give', 'შენ აძლევ') : L('You get', 'შენ იღებ')}
        under={<>{!mine && <b>{N(p)}</b>}<span className={`num ${p.cash < 0 ? 'debt' : ''}`}>{M(p.cash)}</span></>}
        aside={p.cash > 0 && <Cash max={p.cash} value={side.cash} onChange={(cash) => change[part]({ ...side, cash })} />}
      >
        <Cards tiles={free(id)} cards={p.freeCards} owner={id} getter={mine ? other ?? me : me} picked={side} onPick={pick}>
          {!free(id).length && !p.freeCards && !held.length && <p className="dl-none">{mine ? L('You have no squares yet.', 'უჯრები ჯერ არ გაქვს.') : L('No squares yet.', 'უჯრები ჯერ არ აქვს.')}</p>}
        </Cards>
        {held.length > 0 && (
          <p className="dl-held">
            {held.map((i) => <span key={i} title={T(ownable(game, i)!.name)}><Img image={tileImage(ownable(game, i)!)} /></span>)}
            {mine ? L('Sell the floors first', 'ჯერ სართულები მოხსენი') : L('Built on, not for trade', 'სართულები დგას, ვერ გაიცვლება')}
          </p>
        )}
      </Half>
    );
  };
  const hint = (text: string, short: string) => <p><CircleAlert /> <span>{text}</span><b>{short}</b></p>;
  const seats = (large: boolean) => (
    <div className="gp-partners" role="group" aria-label={L('With whom?', 'ვისთან?')}>
      {others.map((id) => (
        <button key={id} type="button" aria-pressed={id === other} title={N(players[id])} onClick={() => { sfx('click'); if (id !== other) { setPartner(id); setWant(NOTHING); } }}>
          <Badge token={players[id].token} color={players[id].color} size={large ? 'var(--seat)' : 40} alive={large} /><span>{breakable(N(players[id]))}</span>{large && <small className="num">{M(players[id].cash)}</small>}
        </button>
      ))}
    </div>
  );
  return (
    <Modal width={1460} className={`gp-deal dl-make ${sent ? 'sent' : ''}`} title={<span className="px">{counter ? L('Change the deal', 'გარიგების შეცვლა') : L('New deal', 'ახალი გარიგება')}</span>} onClose={onClose}>
      {counter ? counter.note && <blockquote className="dl-note"><Who id={counter.from} size={24} /> <Note text={counter.note} /></blockquote>
        : other && others.length > 1 && seats(false)}
      <div {...table}>
        {half('give', me)}
        {other ? half('want', other) : <section className={`dl-half want dl-seat ${others.length > 6 ? 'many' : ''}`}><h3 className="px">{L('Who do you want to deal with?', 'ვის სთავაზობ?')}</h3>{seats(true)}</section>}
      </div>
      <footer className="dl-foot">
        <div className="gp-note" data-label={L('Note', 'კომენტარი')}>
          <input value={note} maxLength={120} placeholder={L('Add a note (optional)', 'დაურთე კომენტარი (თუ გინდა)')} aria-label={L('Note', 'კომენტარი')} onChange={(e) => setNote(e.target.value)} />
          <div className="gp-phrases" onMouseDown={(e) => e.preventDefault()}>
            {PHRASES.filter((p) => p.deal).map((p) => <button key={p.id} type="button" onClick={() => { setNote(T(p.text)); (document.activeElement as HTMLElement).blur(); }}>{T(p.text)}</button>)}
          </div>
        </div>
        {deal && (
          <Balance deal={deal} left={me}>
            {back + more > 0 && <button type="button" className="dl-even" title={L('Add the missing money', 'დაამატე ფული, რომ გათანაბრდეს')} onClick={even}><Scale />{L('Even it out', 'გაათანაბრე')}</button>}
          </Balance>
        )}
        <div className="dl-send">
          <Button size="big" disabled={!deal || (isEmpty(deal.give) && isEmpty(deal.want)) || full || sent} onClick={send}>{L('Send offer', 'შესთავაზე')}</Button>
          {full ? !sent && hint(L(`You already have ${MAX_OFFERS} open offers. Withdraw one first`, `უკვე ${MAX_OFFERS} შეთავაზება გაქვს გაგზავნილი. ჯერ ერთი გააუქმე`), L(`At most ${MAX_OFFERS} offers`, `მაქსიმუმ ${MAX_OFFERS}`))
            : deal && !players[deal.to].isBot && doubts(game, deal).length > 0 && hint(L(`${N(players[deal.to])} will be warned: this looks like a scam`, `${N(players[deal.to])} გაფრთხილებას ნახავს: საეჭვოა`), L('Suspicious', 'საეჭვოა'))}
        </div>
      </footer>
    </Modal>
  );
}

/** The money counter. */
function Cash({ value, max, onChange }: { value: number; max: number; onChange: (cash: number) => void }) {
  const L = useL();
  const M = useMoney();
  const step = max > 200 ? 10 : 1;
  const set = (n: number) => onChange(Math.min(max, Math.max(0, n)));
  return (
    <div className="gp-cash m-enamel">
      <button type="button" className="dl-key" aria-label={L('Less', 'ნაკლები')} disabled={!value} onClick={() => { sfx('click'); set((Math.ceil(value / step) - 1) * step); }}><Minus /></button>
      <label className="m-glass">
        <Bulbs text={M(value).replace(/\s/g, ' ')} height={21} />
        <input inputMode="numeric" value={value} aria-label={L('Money', 'ფული')} onChange={(e) => set(Number(e.target.value.replace(/\D/g, '')))} onFocus={(e) => e.target.select()} onClick={(e) => e.currentTarget.select()} />
      </label>
      <button type="button" className="dl-key" aria-label={L('More', 'მეტი')} disabled={value >= max} onClick={() => { sfx('click'); set((Math.floor(value / step) + 1) * step); }}><Plus /></button>
      <Range value={value} max={max} step={step} onChange={set} label={L('Money', 'ფული')} />
    </div>
  );
}

const PRINTS = import.meta.glob<string>('./skin/deal-*.webp', { eager: true, query: '?url', import: 'default' });
const VALUES = [10000, 1000, 500, 200, 100, 50, 20, 10, 5, 2, 1];

/** The sum in our own notes and coins, the largest first. A dozen is a thick enough stack. */
function Money({ amount }: { amount: number }) {
  const M = useMoney();
  const notes: number[] = [];
  for (let rest = amount, k = 0; k < VALUES.length; k++) for (; rest >= VALUES[k]; rest -= VALUES[k]) notes.push(VALUES[k]);
  return (
    <span className="dl-cash">
      <span className="dl-money" aria-hidden="true">
        {notes.slice(0, 12).map((v, i) => <i key={i} className={v < 5 ? 'coin' : ''}><img src={PRINTS[`./skin/deal-${v > 1000 ? 'bundle' : v < 5 ? `c${v}` : `n${v}`}.webp`]} alt="" draggable={false} /></i>)}
      </span>
      <b className="num">{M(amount)}</b>
    </span>
  );
}

/** Quick phrases are shown in the reader's language. */
function Note({ text }: { text: string }) {
  const T = useT();
  const phrase = PHRASES.find((p) => p.text.en === text || p.text.ka === text);
  return phrase ? T(phrase.text) : text;
}

// ---------------------------------------------------------------- reading an offer

/** `copy` is the deal as it was; as long as it is open, the live one is shown. `sure`: it looks like a trap and was about to be accepted. */
export function ViewTradeModal({ trade: copy, sure, onClose }: { trade: Trade; sure?: boolean; onClose: () => void }) {
  const game = useGame();
  const log = useStore((s) => s.room?.log);
  const me = useStore((s) => s.me);
  useLook(copy.id);
  if (!game || !log) return null;
  const { trades } = game.state;
  const trade = trades.find((t) => t.id === copy.id) ?? copy;
  const status = dealStatus(trades, log, trade.id);
  const found = status === 'open' && trade.to === me ? doubts(game, trade) : [];
  if (sure && found.length) return <Sure trade={trade} found={found} onClose={onClose} />;
  return <Reading key={trade.id} trade={trade} status={status} newer={newerOffer(trades, log, trade.id)} found={found} onClose={onClose} />;
}

function Reading({ trade, status, newer, found, onClose }: {
  trade: Trade; status: ReturnType<typeof dealStatus>; newer?: Trade; found: Doubt[]; onClose: () => void;
}) {
  const L = useL();
  const N = useName();
  const M = useMoney();
  const game = useGame()!;
  const { players } = game.state;
  const me = useStore((s) => s.me);
  const [first] = useState(status); // what was already decided does not need to be stamped again
  const [from, to] = [N(players[trade.from]), N(players[trade.to])];
  const left = trade.to === me ? trade.to : trade.from, right = left === trade.from ? trade.to : trade.from; // I sit on the left
  const mine = left === me, open = status === 'open';
  const side = (id: string) => (id === trade.from ? trade.give : trade.want);
  const hand = (id: string) => [...(side(id).cash ? [2] : []), ...bySet(game.board, side(id).tiles).map((s) => s.tiles.length), ...(side(id).freeCards ? [side(id).freeCards] : [])];
  const table = useCards([hand(left), hand(right)]);
  const half = (id: string, part: Part) => (
    <Half
      key={id} id={id} part={part} mood={open ? moodOf(game, trade, id) : status === 'agreed' ? 'glad' : undefined}
      title={!mine ? N(players[id]) : part === 'give' ? L('You give', 'შენ აძლევ') : L('You get', 'შენ იღებ')}
      under={!mine ? L('gives', 'აძლევს') : <>{id !== me && <b>{N(players[id])}</b>}{open && <span className="num">{M(players[id].cash)}</span>}</>}
    >
      <Cards tiles={side(id).tiles} cards={side(id).freeCards} owner={status === 'agreed' ? (id === left ? right : left) : id} getter={id === left ? right : left}>
        {isEmpty(side(id)) && <p className="dl-none">{L('nothing', 'არაფერს')}</p>}
        {side(id).cash > 0 && <Money amount={side(id).cash} />}
      </Cards>
    </Half>
  );
  return (
    <Modal
      width={1060} className="gp-deal dl-read" onClose={onClose}
      title={<span className="px">{trade.to === me ? L(`${from} offers you`, `${from} გთავაზობს`) : trade.from === me ? L('Your offer', 'შენი შეთავაზება') : <>{from} <ArrowLeftRight /> {to}</>}</span>}
    >
      {trade.note && <blockquote className="dl-note"><Who id={trade.from} size={24} /> <Note text={trade.note} /></blockquote>}
      <div {...table}>{half(left, 'give')}{half(right, 'want')}</div>
      {open ? <Balance deal={trade} left={left} mute={found.length > 0 /* the plate says it all */} /> : (
        <div className="dl-done">
          <Seal id={trade.from} />
          <p className={`gp-status ${status}`} data-fresh={status !== first || undefined}>{{
            agreed: L('The deal was made', 'გარიგება შედგა'),
            declined: L('The offer was declined', 'შეთავაზებაზე უარი თქვეს'),
            withdrawn: L('The offer was withdrawn', 'შეთავაზება გააუქმეს'),
            answered: L('The offer was changed', 'შეთავაზება შეიცვალა'),
            lapsed: L('The deal fell through', 'გარიგება ჩაიშალა'),
            closed: L('The offer is no longer open', 'შეთავაზება უკვე დახურულია'),
          }[status]}</p>
          {status === 'agreed' && <Seal id={trade.to} />}
        </div>
      )}
      {found.length > 0 && <Doubts trade={trade} found={found} />}
      <footer className="dl-foot">
        {open ? <OfferButtons trade={trade} />
          : newer && <Button onClick={() => openModal({ kind: 'viewTrade', trade: newer })}>{L('Show the new offer', 'ახალი შეთავაზების ჩვენება')}</Button>}
        {open && trade.to !== me && <p>{trade.seen ? L(`${to} has seen it and is thinking`, `${to}: ნახა, ფიქრობს`) : L(`${to} has not seen it yet`, `${to}: ჯერ არ უნახავს`)}</p>}
      </footer>
    </Modal>
  );
}

// ---------------------------------------------------------------- a trap?

/** The warning plate: what is wrong with this offer, in plain words. */
function Doubts({ trade, found }: { trade: Trade; found: Doubt[] }) {
  const L = useL();
  const T = useT();
  const N = useName();
  const M = useMoney();
  const game = useGame()!;
  const name = N(game.state.players[trade.from]);
  const names = (list: { en: string; ka?: string }[]) => list.map((x) => T(x)).join(', ');
  const say = (d: Doubt) => {
    switch (d.kind) {
      case 'nothing': return L('You get nothing in return.', 'სანაცვლოდ არაფერს იღებ.');
      case 'less': return L(`You give ${M(d.amount)} more than you get.`, `${M(d.amount)}-ით მეტს აძლევ, ვიდრე იღებ.`);
      case 'theirs': return L(`${name} completes a set (${names(d.sets)})`, `${name} ავსებს კომპლექტს (${names(d.sets)})`) + (
        !d.city ? L(': rent there goes up.', ': იქ ქირა გაიზრდება.') : game.settings.doubleRent ? L(': rent there doubles.', ': იქ ქირა გაორმაგდება.') : L(' and can build there.', ' და იქ აშენებას შეძლებს.'));
      case 'mine': return L(`You lose your own set: ${names(d.sets)}.`, `შენს კომპლექტს კარგავ: ${names(d.sets)}.`);
      case 'mortgaged': return L(`Mortgaged: ${names(d.tiles.map((i) => ownable(game, i)!.name))}. Getting it back costs ${M(d.cost)}.`, `გირაოშია: ${names(d.tiles.map((i) => ownable(game, i)!.name))}. გამოსყიდვა ${M(d.cost)} დაგიჯდება.`);
    }
  };
  return (
    <aside className="dl-doubts">
      <strong className="px">{L('Suspicious', 'საეჭვოა')}</strong>
      <ul>{found.map((d) => <li key={d.kind}>{say(d)}</li>)}</ul>
    </aside>
  );
}

/** Accepting a bad deal takes a second thought: refusing is the lit button, agreeing only works after a moment. */
function Sure({ trade, found, onClose }: { trade: Trade; found: Doubt[]; onClose: () => void }) {
  const L = useL();
  const M = useMoney();
  const game = useGame()!;
  const [wait, setWait] = useState(true);
  useEffect(() => {
    sfx('decline');
    const timer = setTimeout(() => setWait(false), 2200);
    return () => clearTimeout(timer);
  }, []);
  const give = sideValue(game, trade.want), get = sideValue(game, trade.give), most = Math.max(give, get);
  const why = whyNotAccept(L, game, trade);
  const line = (id: string, mood: Mood, text: string, value: number) => {
    const p = game.state.players[id];
    return (
      <div style={{ '--o': PLAYER_COLORS[p.color], '--part': value / most } as CSSProperties}>
        <Badge token={p.token} color={p.color} size="var(--face)" alive big mood={mood} />
        <p><span>{text}</span><b className="num">{M(value)}</b><i /></p>
      </div>
    );
  };
  return (
    <Modal width={760} className="gp-deal dl-sure" title={<span className="px">{L('Wait, is this a scam?', 'მოიცა, ხომ არ გატყუებენ?')}</span>} onClose={onClose}>
      <div className="dl-scales">
        {line(trade.to, 'tense', L('You give', 'შენ აძლევ'), give)}
        {line(trade.from, 'rich', L('You get', 'შენ იღებ'), get)}
      </div>
      <Doubts trade={trade} found={found} />
      <footer className="dl-foot">
        <Button size="big" onClick={() => { act({ type: 'decline', trade: trade.id }); onClose(); }}>{L('Decline', 'უარი')}</Button>
        <Button kind="ghost" onClick={() => openModal({ kind: 'trade', counter: trade })}>{L('Change', 'შეცვლა')}</Button>
        <Button kind="dark" className={`dl-anyway ${wait ? 'wait' : ''}`} disabled={wait || !!why} onClick={() => { act({ type: 'accept', trade: trade.id }); openModal({ kind: 'viewTrade', trade }); }}>{L('Accept anyway', 'მაინც ვთანხმდები')}</Button>
        {why && <span className="gp-none">{why}</span>}
      </footer>
    </Modal>
  );
}
