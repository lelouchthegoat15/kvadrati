// The notice board in the entrance hall: what players have built, for everybody to look at and to play.
import { Dices, Flag, Heart, LayoutGrid, Link, PencilRuler, Search, Trash2, WandSparkles } from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { BuildInfo, BuildSort } from '../../../shared/builds.ts';
import { sfx } from '../audio.ts';
import { Whole } from '../lobby/MapsModal.tsx';
import { copy } from '../lobby/SharePanel.tsx';
import { buildIn, createRoom, isOnline, linkTo, openModal, rulesOf, send, toast, useIsHost, useL, useStore, useT } from '../store.ts';
import { Button, IconButton, Img, Modal } from '../ui/index.tsx';
import { BoardTabs } from './BoardTabs.tsx';
import { Flyer, hangOf, useDifferences, useFacts } from './Flyer.tsx';

const PAGE = 24;

/** `id`: one sheet of it. `wall`: it was opened from there and closes back to it. `last`: the sheet that was just looked at. `first`: the order to begin with. */
export function BuildsModal({ id, wall, last, first, onClose }: { id?: string; wall?: boolean; last?: string; first?: BuildSort; onClose: () => void }) {
  const all = () => openModal({ kind: 'builds', last: id });
  return id ? <Open id={id} onAll={wall ? undefined : all} onClose={wall ? all : onClose} /> : <Wall last={last} first={first} onClose={onClose} />;
}
const openSheet = (id: string) => openModal({ kind: 'builds', id, wall: true });

// ---------------------------------------------------------------- the board with all the sheets

function Wall({ last, first = 'top', onClose }: { last?: string; first?: BuildSort; onClose: () => void }) {
  const L = useL();
  const room = useStore((s) => !!s.room);
  const isHost = useIsHost();
  const online = useStore((s) => s.conn === 'open');
  const shelf = useStore((s) => s.shelf);
  const [sort, setSort] = useState<BuildSort>((last && shelf?.sort) || first);
  const [find, setFind] = useState((last && shelf?.find) || '');
  const list = useRef<HTMLDivElement>(null);
  const back = useRef(!!last); // back from one of them: everything is still there

  useEffect(() => {
    if (!online) return;
    const now = useStore.getState().shelf;
    const known = back.current && now?.sort === sort && now.find === find;
    back.current = false; // not after a break of the connection: the home page has asked for another list by then
    if (known) return;
    const timer = setTimeout(() => send({ t: 'builds', sort, find, from: 0 }), now?.find === find ? 0 : 250);
    return () => clearTimeout(timer);
  }, [sort, find, online]);
  useEffect(() => { list.current?.querySelector(`[data-id="${last}"]`)?.scrollIntoView({ block: 'center' }); }, []);

  const shown = shelf?.sort === sort ? shelf : null;
  const make = () => (room ? openModal({ kind: 'studio' }) : createRoom({}, { kind: 'studio' }));
  const sorts: [BuildSort, string][] = [['top', L('Popular', 'პოპულარული')], ['new', L('New', 'ახალი')], ['mine', L('Mine', 'ჩემი')]];
  return (
    <Modal onClose={onClose} width={1720}>
      <div className="bu-wall">
        <header className="bu-head">
          <BoardTabs on="builds" />
          <div className="bu-sorts" role="group">
            {sorts.map(([key, label]) => <button key={key} type="button" aria-pressed={sort === key} onClick={() => { sfx('switch'); setSort(key); }}>{label}</button>)}
          </div>
          <label className="bu-find">
            <Search /><input className="ui-input" type="search" value={find} maxLength={60} aria-label={L('Search', 'ძებნა')} placeholder={L('Name, country, author', 'სახელი, ქვეყანა, ავტორი')} onChange={(e) => { const link = buildIn(e.target.value); if (link) openSheet(link); else setFind(e.target.value); }} />
          </label>
          {!!shown?.builds.length && <IconButton label={L('Surprise me', 'შემთხვევითი დაფა')} onClick={() => { sfx('dice'); openSheet(shown.builds[Math.floor(Math.random() * shown.builds.length)].id); }}><Dices /></IconButton>}
        </header>
        <div className="bu-list" ref={list}>
          {(!room || isHost) && !find && (
            <article className="bu-flyer own" style={hangOf('own')}>
              <span className="bu-paper">
                <b className="bu-name">{L('Make your own', 'ააწყვე შენი')}</b>
                <p className="bu-note">{L('Tell an AI what you want, or build it by hand.', 'უთხარი AI-\u2060ს, რა გინდა, ან ხელით ააწყვე.')}</p>
                <Button onClick={() => openModal({ kind: 'ai' })}><WandSparkles />{L('With AI', 'AI-ით')}</Button>
                <Button kind="dark" onClick={make}><PencilRuler />{L('By hand', 'ხელით')}</Button>
              </span>
              <span className="bu-strips" aria-hidden>{Array.from({ length: 8 }, (_, i) => <i key={i} />)}</span>
            </article>
          )}
          {shown?.builds.map((info) => <Flyer key={info.id} info={info} onOpen={() => { sfx('click'); openSheet(info.id); }} />)}
          {shown && !shown.builds.length && (
            <p className="bu-none">
              {sort === 'mine' && !find ? L('You have not published anything yet. What you publish hangs here.', 'ჯერ არაფერი გამოგიქვეყნებია. რასაც გამოაქვეყნებ, აქ გამოჩნდება.')
                : L('Nothing like that hangs here yet. Yours could be the first.', 'ასეთი ჯერ არავის გამოუკრავს. შენი იყოს პირველი.')}
            </p>
          )}
        </div>
        {shown && shown.builds.length < shown.total && (
          <Button kind="dark" className="bu-further" onClick={() => send({ t: 'builds', sort, find, from: shown.builds.length })}>
            {L(`Show ${Math.min(PAGE, shown.total - shown.builds.length)} more`, `კიდევ ${Math.min(PAGE, shown.total - shown.builds.length)}`)}
          </Button>
        )}
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------- one of them, with its board

/** `onAll`: the way to all the others, where closing does not lead there anyway. */
function Open({ id, onAll, onClose }: { id: string; onAll?: () => void; onClose: () => void }) {
  const L = useL();
  const T = useT();
  const me = useStore((s) => s.me);
  const room = useStore((s) => s.room);
  const isHost = useIsHost();
  const online = useStore((s) => s.conn === 'open');
  const opened = useStore((s) => (s.opened?.info.id === id ? s.opened : null));
  const known = useStore((s) => s.shelf?.builds.find((b) => b.id === id) ?? s.best.find((b) => b.id === id));
  const [sure, setSure] = useState<'report' | 'delete' | null>(null); // clicked once: the second click within a few seconds does it
  useEffect(() => { if (online) send({ t: 'build', id }); }, [id, online]);
  useEffect(() => {
    const timer = setTimeout(() => setSure(null), 4000);
    return () => clearTimeout(timer);
  }, [sure]);
  const info = opened?.info ?? known;

  const play = () => {
    if (!isOnline()) return;
    sfx('join');
    if (!room) return createRoom({ build: id });
    send({ t: 'load', id });
    openModal(null);
  };
  const change = () => {
    const { recipe, settings } = opened!.build;
    const studio = { kind: 'studio', recipe, rules: rulesOf(settings), ...(own && { build: id }) } as const;
    if (room) openModal(studio);
    else createRoom({ build: id }, studio);
  };
  const own = info?.by.id === me;
  const free = !room || isHost;
  const here = room?.build?.id === id && room.build.at === info?.at; // this version of it
  return (
    <Modal title={info && T(info.name)} onClose={onClose} width={1240}>
      <div className="lb-preview bu-open">
        {info && (
          <div>
            <Card info={info} />
            <div className="lb-preview-btns">
              {free ? <Button size="big" className="bu-play" disabled={!opened || here} onClick={play}>{here ? L('On your table', 'უკვე შენს მაგიდაზეა') : L('Play this board', 'ამ დაფით თამაში')}</Button>
                : <p className="bu-guest">{L('The host picks the board. Send them the link.', 'დაფას მასპინძელი ირჩევს. გაუგზავნე ბმული.')}</p>}
              <Button kind={info.liked ? 'danger' : 'dark'} className="bu-like" aria-pressed={!!info.liked} disabled={!opened} onClick={() => { if (isOnline()) send({ t: 'like', id, on: !info.liked }); }}><Heart />{info.likes || L('Like', 'მომწონს')}</Button>
              {free && <Button kind="dark" disabled={!opened} onClick={change}><PencilRuler />{own ? L('Change it', 'შეცვლა') : L('Change a copy', 'ასლის შეცვლა')}</Button>}
              {free && <Button kind="dark" disabled={!opened} onClick={() => openModal({ kind: 'ai', base: opened!.build, ...(own && { build: id }) })}><WandSparkles />{L('Change with AI', 'AI-ით შეცვლა')}</Button>}
              <Button kind="dark" onClick={() => copy(linkTo(id))}><Link />{L('Copy link', 'ბმულის კოპირება')}</Button>
              {onAll && <Button kind="dark" onClick={onAll}><LayoutGrid />{L('All builds', 'ყველა დაფა')}</Button>}
            </div>
            <ul>
              {info.groups.map((g, i) => (
                <li key={i} style={{ '--c': g.color } as CSSProperties}><Img image={opened?.build.recipe.groups.find((x) => x.name.en === g.name.en)?.image ?? g.image ?? { type: 'art', id: 'm-custom' }} /><b>{T(g.name)}</b></li>
              ))}
            </ul>
            {own ? (
              <button type="button" className="bu-quiet" onClick={() => { if (!sure) setSure('delete'); else if (isOnline()) send({ t: 'unpublish', id }); }}><Trash2 />{sure ? L('Click once more to delete it for good', 'სამუდამოდ წასაშლელად კიდევ ერთხელ დააჭირე') : L('Delete', 'წაშლა')}</button>
            ) : (
              <button type="button" className="bu-quiet" onClick={() => { if (!sure) return setSure('report'); if (!isOnline()) return; send({ t: 'report', id }); setSure(null); toast('Thank you. We will hide it if others agree.', 'მადლობა. თუ სხვებიც დაგეთანხმებიან, დავმალავთ.'); }}>
                <Flag />{sure ? L('Is it offensive? Click once more', 'შეურაცხმყოფელია? კიდევ ერთხელ დააჭირე') : L('Report', 'საჩივარი')}
              </button>
            )}
          </div>
        )}
        {opened ? <Whole recipe={opened.build.recipe} rules={opened.build.settings} /> : <div className="lb-whole">{!info && <p className="bu-none">{L('One moment…', 'ერთი წამი…')}</p>}</div>}
      </div>
    </Modal>
  );
}

/** Who made it, what they say about it, and what is different in it. */
function Card({ info }: { info: BuildInfo }) {
  const L = useL();
  const T = useT();
  const facts = useFacts(info);
  const rules = useDifferences(info.settings);
  return (
    <div className="bu-card m-paper on-paper" style={hangOf(info.id)}>
      {T(info.note) && <p className="bu-says">{T(info.note)}</p>}
      <p className="bu-author">{L(`by ${info.by.name}`, `ავტორი: ${info.by.name}`)}</p>
      <p>{facts}{info.plays > 0 && `, ${L(`played ${info.plays} ${info.plays === 1 ? 'time' : 'times'}`, `ნათამაშებია ${info.plays}-ჯერ`)}`}</p>
      {rules.length > 0 ? <ul>{rules.map(({ icon: Icon, text }) => <li key={text}><Icon />{text}</li>)}</ul> : <p>{L('The usual rules.', 'ჩვეულებრივი წესები.')}</p>}
    </div>
  );
}
