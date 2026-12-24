import { ArrowDown, BellOff, BellRing, MessageSquareQuote, SendHorizontal } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { faceSlot } from '../../../shared/faces.ts';
import { PHRASES } from '../../../shared/phrases.ts';
import type { ChatMsg } from '../../../shared/protocol.ts';
import { PLAYER_COLORS } from '../../../shared/types.ts';
import { sfx } from '../audio.ts';
import { read, save, send, useL, useMySeat, useName, useStore, useT } from '../store.ts';
import { Badge, Button, IconButton } from '../ui/index.tsx';
import './people.css';

export function ChatPanel(_: object) {
  const L = useL();
  const T = useT();
  const N = useName();
  const room = useStore((s) => s.room!);
  const tab = useStore((s) => s.tab);
  const me = useStore((s) => s.me);
  const seat = useMySeat();
  const [text, setText] = useState('');
  const [tray, setTray] = useState(false);
  const [muted, setMuted] = useState(read('chatMuted') === '1');
  const [atEnd, setAtEnd] = useState(true);
  const list = useRef<HTMLDivElement>(null);
  const { chat } = room;
  const last = chat.at(-1);
  const heard = useRef(last?.id);

  useEffect(() => {
    if (!last || last.id === heard.current) return;
    heard.current = last.id;
    if (last.p === me || muted) return;
    sfx('message');
    if (tab !== 'chat') document.body.classList.add('pp-unread');
  }, [last, me, muted, tab]);
  useEffect(() => { if (tab === 'chat') document.body.classList.remove('pp-unread'); }, [tab]);
  useEffect(() => () => document.body.classList.remove('pp-unread'), []);

  const toEnd = () => { list.current!.scrollTop = list.current!.scrollHeight; };
  // Follow new messages unless the reader has scrolled up; always follow my own.
  useLayoutEffect(() => { if (atEnd || last?.p === me) toEnd(); }, [last?.id, tab]);
  // The panel gives way when the players need more room: stay at the end.
  const end = useRef(atEnd);
  end.current = atEnd;
  useEffect(() => {
    const watch = new ResizeObserver(() => { if (end.current) toEnd(); });
    watch.observe(list.current!);
    return () => watch.disconnect();
  }, []);

  const submit = () => {
    if (!text.trim() || useStore.getState().conn !== 'open') return;
    send({ t: 'chat', text: text.trim() });
    setText('');
  };
  const words = (m: ChatMsg) => {
    const phrase = PHRASES.find((p) => p.id === m.quick);
    return phrase ? T(phrase.text) : m.text;
  };
  const face = (m: ChatMsg) => (room.game?.players[m.p] ?? room.seats.find((s) => s.id === m.p))?.token ?? faceSlot(m.name);

  return (
    <section className="pp-chat m-night" onKeyDown={(e) => e.key === 'Escape' && setTray(false)}>
      <header>
        <h3 className="px">{L('Chat', 'ჩატი')}</h3>
        <IconButton
          label={muted ? L('Chat sound is off', 'ჩატის ხმა გამორთულია') : L('Chat sound is on', 'ჩატის ხმა ჩართულია')}
          onClick={() => { save('chatMuted', muted ? '0' : '1'); setMuted(!muted); }}
        >{muted ? <BellOff /> : <BellRing />}</IconButton>
      </header>
      <div className="pp-talk">
        <div
          ref={list} className="pp-msgs" onClick={() => setTray(false)}
          onScroll={(e) => { const el = e.currentTarget; setAtEnd(el.scrollHeight - el.scrollTop - el.clientHeight < 40); }}
        >
          {!chat.length && <p className="pp-quiet">{L('Quiet so far. It will not last.', 'ჯერ სიჩუმეა. დიდხანს არ გაგრძელდება.')}</p>}
          {chat.map((m, i) => {
            const first = chat[i - 1]?.p !== m.p, mine = m.p === me;
            return (
              <div
                key={m.id} className={`pp-msg ${mine ? 'mine' : ''} ${first ? 'first' : ''}`} style={{ '--c': PLAYER_COLORS[m.color] } as CSSProperties}
                title={new Date(m.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })}
              >
                {first && !mine && <><Badge token={face(m)} color={m.color} size={30} /><b>{N({ name: m.name, isBot: m.p.startsWith('bot-') })}</b></>}
                <p>{words(m)}</p>
              </div>
            );
          })}
        </div>
        {!atEnd && <Button size="small" className="pp-new" onClick={toEnd}><ArrowDown />{L('Latest', 'ბოლოში')}</Button>}
        {seat && tray && (
          <div className="pp-tray">
            {PHRASES.map((p) => <button key={p.id} type="button" onClick={() => { send({ t: 'quick', id: p.id }); setTray(false); }}>{T(p.text)}</button>)}
          </div>
        )}
      </div>
      {seat ? (
        <form className="pp-write" onSubmit={(e) => { e.preventDefault(); submit(); }}>
          <IconButton label={L('Quick phrases', 'მზა ფრაზები')} on={tray} aria-expanded={tray} onClick={() => setTray(!tray)}><MessageSquareQuote /></IconButton>
          <input className="ui-input" value={text} maxLength={200} onChange={(e) => setText(e.target.value)} placeholder={L('Write a message', 'მიწერე რამე')} aria-label={L('Message', 'შეტყობინება')} />
          <IconButton label={L('Send', 'გაგზავნა')} on={!!text.trim()} type="submit"><SendHorizontal /></IconButton>
        </form>
      ) : <p className="pp-seat">{L('Take a seat to chat', 'ჩატში მოსაწერად თამაშში ჩაჯექი')}</p>}
    </section>
  );
}
