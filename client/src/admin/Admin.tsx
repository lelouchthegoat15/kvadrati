// /admin: the owner's control room. It talks to /api/admin with the key, which only this tab remembers.
import { ArrowUpDown, Dices, Link, LogOut, Minus, Music2, Plus, Send, Square, Upload } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import {
  BOARD_SOUNDS, MAX_MEDIA, MEDIA_TYPES, type AdminChange, type AdminMedia, type AdminRoom, type AdminView, type ShowWhat,
} from '../../../shared/admin.ts';
import { formatMoney } from '../store.ts';
import { Badge, Button, IconButton, Select } from '../ui/index.tsx';
import './admin.css';

const WHY: Record<number, string> = {
  400: 'That will not work. Check what you typed.', 401: 'Wrong key.', 404: 'Not there. Is the room gone, or ADMIN_KEY not set?',
  409: 'Not possible right now in this game.', 413: 'Too large: 20 MB at most.', 415: 'Use png, jpg, gif, webp, mp3, m4a, ogg, wav, mp4 or webm.',
  429: 'Too many wrong keys. Wait an hour.',
};
class Refused extends Error {
  status: number;
  constructor(status: number) {
    super(WHY[status] ?? 'The server does not answer.');
    this.status = status;
  }
}

async function call(key: string, path: string, body?: object | File) {
  const file = body instanceof File;
  const res = await fetch(`/api/admin/${path}`, {
    method: body ? 'POST' : 'GET', body: file ? body : body && JSON.stringify(body),
    headers: { Authorization: `Bearer ${key}`, ...(file && { 'Content-Type': body.type }) },
  }).catch(() => null);
  if (!res?.ok) throw new Refused(res?.status ?? 0);
  return res.json();
}

const SAVED = 'kv.admin';

export function Admin() {
  const [key, setKey] = useState(() => sessionStorage.getItem(SAVED) ?? '');
  const [view, setView] = useState<AdminView | null>(null);
  const [word, setWord] = useState('');
  const leave = (why = '') => {
    sessionStorage.removeItem(SAVED);
    setKey(''); setView(null); setWord(why);
  };
  const look = async () => {
    try {
      setView(await call(key, 'view'));
      sessionStorage.setItem(SAVED, key);
    } catch (error) {
      const { status, message } = error as Refused;
      if ([401, 404, 429].includes(status)) leave(message);
      else setWord(message);
    }
  };
  useEffect(() => {
    if (!key) return;
    void look();
    const timer = setInterval(look, 2000);
    return () => clearInterval(timer);
  }, [key]);
  /** Does something, shows the result at once, and says so when it was refused. */
  const run = async (path: string, body: object | File) => {
    try {
      await call(key, path, body);
      setWord('');
    } catch (error) {
      setWord((error as Refused).message);
    }
    await look();
  };
  if (!view) return <Door word={word} onKey={(k) => { setWord(''); setKey(k); }} />;
  return <Desk view={view} word={word} setWord={setWord} run={run} onLeave={() => leave()} />;
}

function Door({ word, onKey }: { word: string; onKey: (key: string) => void }) {
  const [text, setText] = useState('');
  return (
    <form className="ad-door ui-panel" onSubmit={(e) => { e.preventDefault(); if (text.trim()) onKey(text.trim()); }}>
      <h1 className="px">Admin</h1>
      <input className="ui-input" type="password" autoComplete="current-password" autoFocus aria-label="Admin key" placeholder="Admin key" value={text} onChange={(e) => setText(e.target.value)} />
      <Button type="submit">Open</Button>
      {word && <p role="alert">{word}</p>}
    </form>
  );
}

type Run = (path: string, body: object | File) => Promise<void>;
const PHASES = { lobby: 'Lobby', playing: 'Playing', over: 'Finished' };

const rank = (r: AdminRoom) => (r.phase === 'playing' ? 100 : 0) + r.players.length;

function Desk({ view, word, setWord, run, onLeave }: { view: AdminView; word: string; setWord: (word: string) => void; run: Run; onLeave: () => void }) {
  const [code, setCode] = useState('');
  // Running games first, abandoned rooms last. The one that is open stays open when others come and go.
  const rooms = [...view.rooms].sort((a, b) => rank(b) - rank(a));
  const room = rooms.find((r) => r.code === code) ?? rooms[0];
  useEffect(() => { if (room && room.code !== code) setCode(room.code); });
  return (
    <div className="ad">
      <header>
        <h1 className="px">Admin</h1>
        <p role="alert">{word}</p>
        <IconButton label="Log out" onClick={onLeave}><LogOut /></IconButton>
      </header>
      <section className="ui-panel ad-rooms">
        <h2 className="h-panel">Rooms</h2>
        {rooms.map((r) => (
          <button key={r.code} type="button" className={r === room ? 'on' : ''} onClick={() => setCode(r.code)}>
            <b className="num">{r.code}</b><i>{PHASES[r.phase]}</i>
            <span>{r.players.map((p) => p.name).join(', ') || 'Nobody has sat down'}</span>
          </button>
        ))}
        {!rooms.length && <p className="ui-empty">No rooms are open right now.</p>}
      </section>
      {room && <Game key={room.code} room={room} change={(change) => run('change', { code: room.code, change })} />}
      {room && <Screen code={room.code} media={view.media} setWord={setWord} upload={(file) => run(`media?name=${encodeURIComponent(file.name)}`, file)} show={(show) => run('show', { code: room.code, show })} />}
    </div>
  );
}

function Game({ room, change }: { room: AdminRoom; change: (change: AdminChange) => void }) {
  const [amount, setAmount] = useState(500);
  const playing = room.phase === 'playing';
  const owners = [{ value: '', label: 'Bank' }, ...room.players.filter((p) => !p.out).map((p) => ({ value: p.id, label: p.name }))];
  return (
    <section className="ui-panel ad-game">
      <header>
        <h2 className="h-panel">Players</h2>
        <label>Amount <input className="ui-input num" type="number" min={1} max={1_000_000} value={amount} onChange={(e) => setAmount(Math.round(Number(e.target.value)))} /></label>
      </header>
      <ul className="ad-people">
        {room.players.map((p) => (
          <li key={p.id} className={p.out ? 'out' : ''}>
            <Badge token={p.token} color={p.color} size={34} />
            <b>{p.name}</b>
            {p.cash !== null && <span className="num">{formatMoney(p.cash, room.currency)}</span>}
            {playing && !p.out && (
              <>
                <Button size="small" kind="danger" disabled={amount < 1} aria-label={`Take from ${p.name}`} onClick={() => change({ type: 'cash', player: p.id, amount: -amount })}><Minus /></Button>
                <Button size="small" kind="ok" disabled={amount < 1} aria-label={`Give to ${p.name}`} onClick={() => change({ type: 'cash', player: p.id, amount })}><Plus /></Button>
                <Button size="small" kind="dark" onClick={() => change({ type: 'lift', player: p.id, stuck: !p.stuck })}><ArrowUpDown />{p.stuck ? 'Let out' : 'Lift'}</Button>
              </>
            )}
          </li>
        ))}
      </ul>
      <h2 className="h-panel">Property</h2>
      {!playing && <p className="ui-empty">Money and property can be changed while a game is running.</p>}
      {playing && (
        <>
          <p className="dim">Moving a square tears down the floors of its set.</p>
          <ul className="ad-tiles">
            {room.tiles.map((t) => (
              <li key={t.index}>
                <i style={{ background: t.color ?? 'var(--sky-5)' }} />
                <b>{t.name.ka ?? t.name.en}</b>
                {t.canBuild && <Select small label={`Floors on ${t.name.en}`} value={t.level} options={[0, 1, 2, 3, 4, 5].map((n) => ({ value: n, label: n === 5 ? 'Tower' : `${n} fl.` }))} onChange={(level) => change({ type: 'level', tile: t.index, level })} />}
                <Select small label={`Owner of ${t.name.en}`} value={t.owner ?? ''} options={owners} onChange={(id) => change({ type: 'owner', tile: t.index, player: id || null })} />
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

/** What a link leads to. Everything that is not known to be a sound or a film is tried as a picture. */
function showLink(link: string, seconds: number): ShowWhat {
  const video = /(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/))([\w-]{11})/.exec(link)?.[1];
  if (video) return { kind: 'youtube', video, seconds };
  const src = link.trim(), end = /\.(\w+)(?:[?#]|$)/.exec(src.split('/').at(-1)!)?.[1]?.toLowerCase() ?? '';
  if (['mp3', 'm4a', 'ogg', 'wav'].includes(end)) return { kind: 'audio', src };
  if (['mp4', 'webm'].includes(end)) return { kind: 'video', src };
  return { kind: 'image', src, seconds };
}
const showFile = ({ id, type }: AdminMedia, seconds: number): ShowWhat => {
  const src = `/media/${id}`;
  return type.startsWith('image/') ? { kind: 'image', src, seconds } : { kind: type.startsWith('video/') ? 'video' : 'audio', src };
};

function Screen({ code, media, show, upload, setWord }: { code: string; media: AdminMedia[]; show: (show: ShowWhat) => void; upload: (file: File) => Promise<void>; setWord: (word: string) => void }) {
  const [text, setText] = useState('');
  const [link, setLink] = useState('');
  const [seconds, setSeconds] = useState(8);
  const [busy, setBusy] = useState(false);
  const sendText = (e: FormEvent) => { e.preventDefault(); if (text.trim()) { show({ kind: 'text', text, seconds }); setText(''); } };
  const sendLink = (e: FormEvent) => { e.preventDefault(); if (link.trim()) { show(showLink(link, seconds)); setLink(''); } };
  const take = async (files: File[]) => {
    setBusy(true);
    for (const file of files) {
      if (file.size > MAX_MEDIA) setWord(WHY[413]); // the server would hang up in the middle of it
      else if (!MEDIA_TYPES.includes(file.type)) setWord(WHY[415]);
      else await upload(file);
    }
    setBusy(false);
  };
  const seen = media.filter((m) => !m.type.startsWith('audio/'));
  return (
    <section className="ui-panel ad-screen">
      <header>
        <h2 className="h-panel">Screens in room {code}</h2>
        <Button size="small" kind="danger" onClick={() => show({ kind: 'stop' })}><Square />Stop all</Button>
      </header>
      <form onSubmit={sendText}>
        <input className="ui-input" aria-label="Text" placeholder="Text on the screen" maxLength={200} value={text} onChange={(e) => setText(e.target.value)} />
        <Button type="submit" aria-label="Show the text"><Send /></Button>
      </form>
      <form onSubmit={sendLink}>
        <input className="ui-input" aria-label="Link" placeholder="YouTube, picture, video or audio link" value={link} onChange={(e) => setLink(e.target.value)} />
        <Button type="submit" aria-label="Show the link"><Link /></Button>
      </form>
      <label className="ad-seconds">Text, pictures and YouTube stay for
        <Select small label="Seconds" value={seconds} options={[4, 8, 15, 30, 60, 180, 600].map((n) => ({ value: n, label: n < 60 ? `${n} s` : `${n / 60} min` }))} onChange={setSeconds} />
      </label>
      <header>
        <h2 className="h-panel">Your files</h2>
        <Button size="small" kind="dark" disabled={!seen.length} onClick={() => show(showFile(seen[Math.floor(Math.random() * seen.length)], seconds))}><Dices />Random</Button>
        <label className={`ui-btn small ${busy ? 'dark' : ''}`}>
          <Upload />{busy ? 'Uploading…' : 'Upload'}
          <input className="sr" type="file" multiple disabled={busy} accept={MEDIA_TYPES.join()} onChange={(e) => { void take([...e.target.files!]); e.target.value = ''; }} />
        </label>
      </header>
      <ul className="ad-files">
        {media.map((m) => (
          <li key={m.id}>
            <button type="button" title={m.name} onClick={() => show(showFile(m, seconds))}>
              {m.type.startsWith('image/') ? <img src={`/media/${m.id}`} alt="" /> : m.type.startsWith('video/') ? <video src={`/media/${m.id}`} muted preload="metadata" /> : <Music2 />}
              <span>{m.name}</span>
            </button>
          </li>
        ))}
        {!media.length && <li className="ui-empty">Upload pictures, sounds and videos, then click one to play it for the room.</li>}
      </ul>
      <h2 className="h-panel">Game sounds</h2>
      <div className="ad-sounds">{BOARD_SOUNDS.map((name) => <Button key={name} size="small" kind="dark" onClick={() => show({ kind: 'sfx', name })}>{name}</Button>)}</div>
    </section>
  );
}
