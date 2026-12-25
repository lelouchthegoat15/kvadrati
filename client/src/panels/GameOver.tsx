// The winner's evening: the block from the home page, the winner's name on its roof, everybody in the yard.
import { ChartLine, Eye, Heart, Home, Link, MessageCircle, RotateCcw, Share2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { netWorth } from '../../../shared/queries.ts';
import { PLAYER_COLORS, type Game, type PlayerStats } from '../../../shared/types.ts';
import { cueOf, CUES, Scene, type Finale } from '../home/Scene.tsx';
import { LangSwitch } from '../lobby/BrandBar.tsx';
import { copy } from '../lobby/SharePanel.tsx';
import { go, isOnline, openModal, pick, send, serverNow, useGame, useIsHost, useL, useMoney, useName, useStore } from '../store.ts';
import { Bulbs } from '../ui/Bulbs.tsx';
import { Badge, Button } from '../ui/index.tsx';
import { SoundControl } from '../ui/SoundControl.tsx';
import { playTime, ranking, stayed } from './Stats.tsx';
import './over.css';

let seen = ''; // the game whose evening has been shown: coming back from the board does not start it again

export function GameOver({ onPeek }: { onPeek: () => void }) {
  const L = useL();
  const M = useMoney();
  const N = useName();
  const game = useGame();
  const host = useIsHost();
  const me = useStore((s) => s.me);
  const room = useStore((s) => s.room!);
  const [on, setOn] = useState(false); // the scene is running, the list follows it
  const [cheer, setCheer] = useState<number | null>(null);
  const [sheet, setSheet] = useState<'list' | 'slip'>('list'); // phones show one of the two
  const [sharing, setSharing] = useState(false);
  const [liked, setLiked] = useState(false);
  const list = game ? ranking(game) : [];
  const winner = list[0]?.place === 1 ? list[0] : undefined;
  const key = `${game?.state.startedAt}`;
  const [first] = useState(() => seen !== key);
  const [since] = useState(serverNow);
  const unread = useStore((s) => s.room!.chat.filter((m) => m.at > since && m.p !== s.me).length); // the chat is behind the evening
  const panel = useRef<HTMLElement>(null);
  const finale = useMemo<Finale>(() => ({
    name: winner ? N(winner) : '', brand: L('KVADRATI', 'კვადრატი'), crew: list.map(({ token, color }) => ({ token, color })),
    covered: () => { const box = panel.current!.getBoundingClientRect(); return innerWidth > innerHeight && box.top < innerHeight * 0.42 ? box.right + 14 : 0; },
  }), [winner && N(winner), list.length]);

  // Starts with the first frame, so not while the tab is in the background. Pictures that never arrive do not hold the result back.
  const begin = () => requestAnimationFrame(() => setOn(true));
  useEffect(() => { const late = setTimeout(begin, 4000); return () => clearTimeout(late); }, []);
  if (!game || !winner) return null;

  const { state } = game;
  const url = `${location.origin}/${room.code}`;
  const text = L(`${N(winner)} won in KVADRATI. Next game is here:`, `KVADRATI-ში მოიგო: ${N(winner)}. შემდეგი თამაში აქ არის:`);
  const [u, t] = [encodeURIComponent(url), encodeURIComponent(text)];
  const shares = [
    ['WhatsApp', `https://wa.me/?text=${t}%20${u}`],
    ['Telegram', `https://t.me/share/url?url=${u}&text=${t}`],
    ['Facebook', `https://www.facebook.com/sharer/sharer.php?u=${u}`],
    ['X', `https://x.com/intent/post?url=${u}&text=${t}`],
  ];
  const hostSeat = room.seats.find((s) => s.id === room.host);
  const alone = list.filter((p) => !p.out).length === 1;
  const row = (i: number) => ({ style: { '--at': `${cueOf(i, list.length) + 430}ms` } as CSSProperties, onPointerEnter: () => setCheer(i), onPointerLeave: () => setCheer(null) });

  return createPortal(
    <div
      className={`ov ${on ? 'on' : ''} ${first ? '' : 'again'} ${sheet} ${list.length > 7 ? 'many' : ''}`}
      style={{ '--c': PLAYER_COLORS[winner.color], '--n': list.length - 1, '--half': Math.ceil((list.length - 1) / 2), '--name': `${CUES.name}ms` } as CSSProperties}
    >
      <Scene focus={null} finale={finale} again={seen === key} cheer={cheer} onShow={() => { seen = key; begin(); }} />
      <div className="ov-left">
        <section ref={panel} className="ov-list m-steel">
          <h2 className="sr">{L('Final ranking', 'საბოლოო შედეგი')}</h2>
          <div className="ov-first m-glass" {...row(0)}>
            <Badge token={winner.token} color={winner.color} size="var(--face)" alive big mood="star" />
            <p><span className="sr">{L('Winner', 'გამარჯვებული')}: </span><b className={N(winner).length > 11 ? 'long' : ''}>{N(winner)}</b>{winner.id === me && <i>{L('you', 'შენ')}</i>}</p>
            <Bulbs text={M(netWorth(game, winner.id)).replace(/[\s,]/g, '')} height={28} dim={false} />
          </div>
          {list.length > 1 && <ol className="ov-rest" start={2}>
            {list.slice(1).map((p, i) => (
              <li key={p.id} className={p.id === me ? 'me' : ''} {...row(i + 1)}>
                <span className="ov-place num">{p.place ?? i + 2}</span>
                <Badge token={p.token} color={p.color} size="calc(var(--row) - 7px)" />
                <span className="ov-tag">
                  <b title={N(p)}>{N(p)}</b>{p.id === me && <span className="sr">{L('you', 'შენ')}</span>}
                  <span className="num" title={p.out ? L('Stayed in the game', 'თამაშში გაძლო') : L('Net worth', 'ქონება')}>{stayed(p, L) ?? M(netWorth(game, p.id))}</span>
                </span>
              </li>
            ))}
          </ol>}
          <div className="ov-next">
            {host
              ? <Button size="big" onClick={() => send({ t: 'again' })}><RotateCcw />{L('Play again', 'კიდევ ერთხელ')}</Button>
              : <p className="ov-wait m-glass">{hostSeat && <Badge token={hostSeat.token} color={hostSeat.color} size={32} />}<span>{L('The host decides when the next game starts.', 'შემდეგ თამაშს მასპინძელი იწყებს.')}</span></p>}
            <Button kind="ghost" onClick={onPeek}><Eye />{L('See the board', 'დაფის ნახვა')}{unread > 0 && <span className="ov-unread num" title={L('New messages', 'ახალი მესიჯები')}><MessageCircle />{unread}</span>}</Button>
            <Button kind="ghost" onClick={() => go('/')}><Home />{L('Home', 'მთავარი')}</Button>
          </div>
        </section>
        <p className="ov-line h-display">
          <span>{L('Game over. ', 'თამაში დასრულდა. ')}</span>
          {alone
            ? <><span>{L('The block has ', 'კორპუსს ახლა ')}</span><span>{L('one landlord now.', 'ერთი პატრონი ჰყავს.')}</span></>
            : <><span>{L('The roof goes ', 'სახურავი ყველაზე ')}</span><span>{L('to the richest.', 'მდიდარს ერგო.')}</span></>}
        </p>
      </div>

      <section className="ov-side m-night">
        <div className="ov-roll">
          <div className="ov-slip">
            <p className="num">{L(`${playTime(game, L)}, ${state.round} ${state.round === 1 ? 'round' : 'rounds'}`, `${playTime(game, L)}, ${state.round} წრე`)}</p>
            <Awards game={game} />
          </div>
        </div>
        {sharing && <div className="ov-share">
          {shares.map(([name, href]) => <a key={name} href={href} target="_blank" rel="noreferrer" aria-label={name} title={name}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={LOGOS[name]} /></svg></a>)}
          <button type="button" aria-label={L('Copy link', 'ბმულის კოპირება')} title={L('Copy link', 'ბმულის კოპირება')} onClick={() => copy(url)}><Link /></button>
        </div>}
        {room.build && room.build.by.id !== me && (
          <Button kind={liked ? 'danger' : 'dark'} className="ov-like" aria-pressed={liked} onClick={() => { if (!isOnline()) return; setLiked(!liked); send({ t: 'like', id: room.build!.id, on: !liked }); }}>
            <Heart />{liked ? L('You like it', 'მოგეწონა') : L(`Did you like “${pick(room.build.name, 'en')}”?`, `მოგეწონა „${pick(room.build.name, 'ka')}“?`)}
          </Button>
        )}
        <div className="ov-more">
          <Button kind="dark" onClick={() => openModal({ kind: 'stats' })}><ChartLine />{L('Statistics', 'სტატისტიკა')}</Button>
          <Button kind="dark" aria-expanded={sharing} onClick={() => setSharing(!sharing)}><Share2 />{L('Share', 'გაზიარება')}</Button>
        </div>
      </section>

      <header className="ov-top m-night"><SoundControl /><LangSwitch /></header>
      <nav className="ov-tabs m-night">
        <button type="button" aria-pressed={sheet === 'list'} onClick={() => setSheet('list')}>{L('Result', 'შედეგი')}</button>
        <button type="button" aria-pressed={sheet === 'slip'} onClick={() => setSheet('slip')}>{L('Statistics', 'სტატისტიკა')}</button>
      </nav>
    </div>,
    document.body,
  );
}

/** Honest titles from the numbers we have: only what one player clearly did more than anybody else, for two different people, the winner last. */
function Awards({ game }: { game: Game }) {
  const L = useL();
  const M = useMoney();
  const N = useName();
  const titles: { key: keyof PlayerStats; from: number; weight: number; title: string; why: (n: number) => string }[] = [
    { key: 'rentPaid', from: 1, weight: 1.5, title: L('Tenant of the year', 'წლის მდგმური'), why: (n) => L(`${M(n)} paid in rent`, `ქირაში გადაიხადა ${M(n)}`) },
    { key: 'timesStuck', from: 2, weight: 1.4, title: L('Lives in the lift', 'ლიფტში ცხოვრობს'), why: (n) => L(`stuck ${n} times`, `გაიჭედა ${n}-ჯერ`) },
    { key: 'taxesPaid', from: 1, weight: 1.2, title: L('The budget says thanks', 'ბიუჯეტი მადლობელია'), why: (n) => L(`${M(n)} in taxes`, `გადასახადი ${M(n)}`) },
    { key: 'bought', from: 3, weight: 1.1, title: L('Buys first, thinks later', 'ჯერ ყიდულობს, მერე ფიქრობს'), why: (n) => L(`${n} squares bought`, `იყიდა ${n} უჯრა`) },
    { key: 'trades', from: 2, weight: 1.1, title: L('Estate agent by birth', 'დაბადებით მაკლერი'), why: (n) => L(`${n} deals`, `${n} გარიგება`) },
    { key: 'built', from: 3, weight: 1, title: L('Cannot stop building', 'შენებას ვერ ეშვება'), why: (n) => L(`${n} floors`, `${n} სართული`) },
    { key: 'laps', from: 3, weight: 0.9, title: L('Walked the most', 'ყველაზე მეტი იარა'), why: (n) => L(`${n} laps`, `${n} შემოვლა`) },
  ];
  const players = Object.values(game.state.players);
  const found = titles.flatMap((x) => {
    const [a, b] = [...players].sort((p, q) => q.stats[x.key] - p.stats[x.key]);
    const [top, next] = [a.stats[x.key], b?.stats[x.key] ?? 0];
    return top >= x.from && top > next ? [{ ...x, p: a, n: top, score: (x.weight * top) / Math.max(next, top / 4) * (a.place === 1 ? 0.3 : 1) }] : [];
  }).sort((a, b) => b.score - a.score);
  const two = found.filter((a, i) => found.findIndex((b) => b.p.id === a.p.id) === i).slice(0, 2);
  if (!two.length) return null;
  return (
    <ul>
      {two.map(({ key, title, why, p, n }) => (
        <li key={key}><Badge token={p.token} color={p.color} size={42} /><p className="num"><b>{title}</b>{N(p)}: {why(n).replace(/(\d) /g, '$1\u00a0')}</p></li>
      ))}
    </ul>
  );
}

const LOGOS: Record<string, string> = {
  WhatsApp: 'M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z',
  Telegram: 'M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z',
  Facebook: 'M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z',
  X: 'M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z',
};
