import { Bot, CircleHelp, Dices, ListFilter, Plus } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import type { RoomSummary } from '../../../shared/protocol.ts';
import { DEFAULT_SETTINGS } from '../../../shared/types.ts';
import { sfx } from '../audio.ts';
import { Best } from '../builds/Best.tsx';
import { LangSwitch } from '../lobby/BrandBar.tsx';
import { HOUSE_RULES } from '../lobby/SettingsPanel.tsx';
import { buildIn, createRoom, formatMoney, openModal, save, send, useL, useName, useStore, useT } from '../store.ts';
import { Badge, Button, IconButton, Img } from '../ui/index.tsx';
import { SoundControl } from '../ui/SoundControl.tsx';
import { Scene } from './Scene.tsx';
import './home.css';

/** One screen: the evening scene, the door panel on the left, the letterboxes on the right. On phones both share one sheet. */
export function Home() {
  const L = useL();
  const [sheet, setSheet] = useState<'door' | 'post'>('door');
  const [look, setLook] = useState<string[] | null>(null); // whose windows to light while a letterbox is pointed at
  const open = useStore((s) => s.rooms?.filter((r) => r.phase === 'lobby').length ?? 0);
  return (
    <div className={`hm ${sheet}`}>
      <Scene focus={look} />
      <h1 className="sr">Kvadrati · კვადრატი</h1>
      <header className="hm-top m-night">
        <SoundControl />
        <LangSwitch />
        <IconButton label={L('How to play', 'როგორ ვითამაშოთ')} onClick={() => openModal({ kind: 'help' })}><CircleHelp /></IconButton>
      </header>
      <p className="hm-line h-display">
        <span>{L('Buy squares. ', 'იყიდე კვადრატი. ')}</span><span>{L('Collect rent. ', 'აიღე ქირა. ')}</span><span>{L('Stay friends, if possible.', 'თუ მოახერხებ, მეგობრადაც დარჩი.')}</span>
      </p>
      <nav className="hm-tabs m-night">
        <button type="button" aria-pressed={sheet === 'door'} onClick={() => { sfx('click'); setSheet('door'); }}>{L('Play', 'თამაში')}</button>
        <button type="button" aria-pressed={sheet === 'post'} onClick={() => { sfx('click'); setSheet('post'); }}>{L('Open rooms', 'ღია ოთახები')}{open > 0 && <b className="num">{open}</b>}</button>
        <button type="button" onClick={() => { sfx('click'); openModal({ kind: 'builds' }); }}>{L('Boards', 'დაფები')}</button>
      </nav>
      <Door />
      <Post onLook={setLook} />
    </div>
  );
}

// ---------------------------------------------------------------- the door panel: make a room, or go into one

/** Takes typed digits as well as a pasted link such as http://host:5173/12345 */
const codeFrom = (text: string) => /\/(\d{5})(?!\d)/.exec(text)?.[1] ?? text.replace(/\D/g, '').slice(0, 5);

function Door() {
  const L = useL();
  const T = useT();
  const name = useStore((s) => s.name);
  const lost = useStore((s) => s.conn === 'lost');
  const answer = useStore((s) => s.toasts.at(-1)?.text);
  const [code, setCode] = useState('');
  const [asked, setAsked] = useState(''); // the code that was tried: what the server says to it stands above the field
  const setName = (value: string) => { save('name', value); useStore.setState({ name: value }); };
  const enter = (e: FormEvent) => {
    e.preventDefault();
    if (code.length < 5) return;
    sfx('join');
    setAsked(code);
    send({ t: 'join', code });
  };
  const quickGame = () => {
    const [best] = (useStore.getState().rooms ?? [])
      .filter((r) => r.phase === 'lobby' && r.players.length < r.settings.maxPlayers)
      .sort((a, b) => b.players.length - a.players.length);
    if (best) send({ t: 'join', code: best.code });
    else createRoom();
  };

  /** A code, the link to a room, or the link to a published build: that one opens at once. */
  const type = (text: string) => {
    const build = buildIn(text);
    if (build) openModal({ kind: 'builds', id: build });
    else setCode(codeFrom(text));
  };
  // A link pasted anywhere on the page is meant for the code field.
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (!(e.target instanceof HTMLInputElement) && !useStore.getState().modal) type(e.clipboardData?.getData('text') ?? '');
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, []);

  const wrong = asked === code && code && answer;
  return (
    <section className="hm-door m-steel">
      <label className="hm-name">
        <span>{L('Your name', 'შენი სახელი')}</span>
        <input value={name} maxLength={16} autoComplete="nickname" placeholder={L('Write it here', 'აქ ჩაწერე')} onChange={(e) => setName(e.target.value)} />
      </label>
      <Button size="big" disabled={lost} onClick={() => createRoom()}><Plus />{L('Create a room', 'ოთახის შექმნა')}</Button>
      <form onSubmit={enter}>
        <label htmlFor="hm-code" className={wrong ? 'bad' : ''} role="status">{wrong ? T(wrong) : L('Or join your friends', 'ან შეუერთდი მეგობრებს')}</label>
        <input id="hm-code" className="m-glass" value={code} inputMode="numeric" autoComplete="off" placeholder={L('Code or link', 'კოდი ან ბმული')} onChange={(e) => type(e.target.value)} />
        <button type="submit" className="ui-btn ok" disabled={lost || code.length < 5}>{L('Join', 'შემოდი')}</button>
      </form>
      <Button kind="dark" className="hm-quick" disabled={lost} onClick={quickGame}><Dices />{L('Quick game', 'სწრაფი თამაში')}<span>{L('in an open room', 'ღია ოთახში')}</span></Button>
    </section>
  );
}

// ---------------------------------------------------------------- the letterboxes: rooms anybody can enter

const FILTERS: { id: string; en: string; ka: string; test: (r: RoomSummary) => boolean }[] = [
  { id: 'auction', en: 'Auction', ka: 'აუქციონი', test: (r) => r.settings.auction },
  { id: 'rent', en: 'x2 rent', ka: 'ორმაგი ქირა', test: (r) => r.settings.doubleRent },
  { id: 'pot', en: 'Day-off jackpot', ka: 'ჯეკპოტი', test: (r) => r.settings.holidayCash },
  { id: 'mortgage', en: 'Mortgage', ka: 'გირაო', test: (r) => r.settings.mortgage },
  { id: 'even', en: 'Even build', ka: 'თანაბარი მშენებლობა', test: (r) => r.settings.evenBuild },
  { id: 'notices', en: 'Notices', ka: 'განცხადებები', test: (r) => r.settings.notices },
  { id: 'world', en: 'World', ka: 'მსოფლიო', test: (r) => r.region === 'world' },
  { id: 'georgia', en: 'Georgia', ka: 'საქართველო', test: (r) => r.region === 'georgia' },
  { id: 'bots', en: 'Bots', ka: 'ბოტები', test: (r) => r.settings.allowBots },
  { id: 'gel', en: 'GEL ₾', ka: 'ლარი ₾', test: (r) => r.settings.currency === 'GEL' },
];

function Post({ onLook }: { onLook: (colors: string[] | null) => void }) {
  const L = useL();
  const rooms = useStore((s) => s.rooms); // the server sends the list again whenever it changes
  const [on, setOn] = useState<string[]>([]);
  const [filters, setFilters] = useState(false);
  if (!rooms) return null;
  const open = rooms.filter((r) => r.phase === 'lobby');
  const playing = rooms.filter((r) => r.phase === 'playing');
  const shown = open.filter((r) => FILTERS.every((f) => !on.includes(f.id) || f.test(r)));
  return (
    <section className="hm-post m-night" onPointerLeave={() => onLook(null)}>
      <header>
        <h2 className="px">{L('Open rooms', 'ღია ოთახები')}</h2>
        {(open.length > 3 || on.length > 0) && <IconButton label={L('Filter by rules', 'წესებით გაფილტვრა')} on={filters || on.length > 0} aria-pressed={filters} onClick={() => { sfx('click'); setFilters(!filters); }}><ListFilter /></IconButton>}
      </header>
      <div className="hm-list">
        {filters && (
          <div className="hm-chips">
            {FILTERS.map((f) => {
              const active = on.includes(f.id);
              return (
                <button key={f.id} type="button" aria-pressed={active} onClick={() => { sfx('switch'); setOn(active ? on.filter((x) => x !== f.id) : [...on, f.id]); }}>
                  {L(f.en, f.ka)}<b className="num">{open.filter(f.test).length}</b>
                </button>
              );
            })}
          </div>
        )}
        {!open.length && <p className="hm-note m-paper">{L('Nobody is waiting right now. Create a room and send your friends the link.', 'ახლა არავინ იცდის. შექმენი ოთახი და მეგობრებს ბმული გაუგზავნე.')}</p>}
        {open.length > 0 && !shown.length && (
          <div className="hm-none">
            <p>{L('No open room has all of these rules.', 'ყველა ამ წესით ღია ოთახი არ არის.')}</p>
            <Button kind="dark" size="small" onClick={() => setOn([])}>{L('Clear the filters', 'ფილტრების მოხსნა')}</Button>
          </div>
        )}
        {shown.map((r) => <Box key={r.code} room={r} onLook={onLook} />)}
        {playing.length > 0 && <h3>{L('Playing now', 'ახლა თამაშობენ')}</h3>}
        {playing.map((r) => <Box key={r.code} room={r} onLook={onLook} />)}
      </div>
      <Best />
    </section>
  );
}

/** What is different here from the usual rules; the usual ones need no mention. */
function useSpecials({ settings }: RoomSummary) {
  const L = useL();
  const T = useT();
  return [
    ...HOUSE_RULES.filter(({ key }) => settings[key] !== DEFAULT_SETTINGS[key]).map(({ key, icon, name }) => ({ key: key as string, icon, on: settings[key], name: T(name) })),
    ...(settings.allowBots ? [] : [{ key: 'allowBots', icon: Bot, on: false, name: L('Bots', 'ბოტები') }]),
  ];
}

function Box({ room, onLook }: { room: RoomSummary; onLook: (colors: string[]) => void }) {
  const L = useL();
  const T = useT();
  const N = useName();
  const specials = useSpecials(room);
  const { settings, players, code } = room;
  const watch = room.phase !== 'lobby' || players.length >= settings.maxPlayers;
  return (
    <button
      type="button" className={`hm-box m-door ${watch ? 'busy' : ''}`} title={L(`Room ${code}. Starting cash: ${formatMoney(settings.startingCash, settings.currency)}`, `ოთახი ${code}. საწყისი თანხა: ${formatMoney(settings.startingCash, settings.currency)}`)}
      onPointerEnter={() => onLook(players.map((p) => p.color))} onClick={() => { sfx('join'); send({ t: 'join', code }); }}
    >
      <Img image={room.mapImage} />
      <b className="hm-map">{T(room.map)}</b>
      <span className={`ui-btn small ${watch ? 'dark' : 'ok'}`}>{watch ? L('Watch', 'ყურება') : L('Join', 'შემოდი')}</span>
      <span className="hm-crew">
        {players.length > 0 && <span className="hm-in">{players.map((p) => <i key={p.color} title={N({ name: p.name, isBot: true })}><Badge token={p.token} color={p.color} size={24} /></i>)}</span>}
        <span className="num" title={L('Players', 'მოთამაშეები')}>{players.length} / {settings.maxPlayers}</span>
        {specials.map(({ key, icon: Icon, on, name }) => <em key={key} className={on ? '' : 'off'} title={on ? name : L(`Off: ${name}`, `გამორთულია: ${name}`)}><Icon /></em>)}
      </span>
    </button>
  );
}
