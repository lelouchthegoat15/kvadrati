// Putting a build up for everybody: the sheet is written on directly, as it will hang there.
import { Check, LayoutGrid, Link, Pin } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { infoOf, MAX_NOTE, type Build } from '../../../shared/builds.ts';
import { MAPS } from '../../../shared/content/maps.ts';
import { sfx } from '../audio.ts';
import { copy } from '../lobby/SharePanel.tsx';
import { createRoom, isOnline, linkTo, openModal, save, send, useIsHost, useL, useStore, useT } from '../store.ts';
import { Button, Modal } from '../ui/index.tsx';
import { hangOf, Sheet, useDifferences, useFacts } from './Flyer.tsx';

/** `replaces`: an own build that is up already. `onTable`: it is the board of this room. `onBack`: where to go without publishing. */
export function PublishModal({ build, replaces, onTable, onBack, onClose }: { build: Build; replaces?: string; onTable?: boolean; onBack?: () => void; onClose: () => void }) {
  const L = useL();
  const T = useT();
  const me = useStore((s) => s.me);
  const room = useStore((s) => !!s.room);
  const isHost = useIsHost();
  const old = useStore((s) => (s.opened?.info.id === replaces ? s.opened?.info : undefined));
  useEffect(() => { if (replaces && !old) send({ t: 'build', id: replaces }); }, []);
  useEffect(() => { if (old) setNote((written) => written || T(old.note)); }, [old]);
  const ready = MAPS.some((m) => m.name.en === build.recipe.name.en); // one of the game's own: it needs a name of its own
  const [name, setName] = useState(ready ? '' : T(build.recipe.name));
  const [note, setNote] = useState('');
  const [by, setBy] = useState(useStore.getState().name);
  const [again, setAgain] = useState(!!replaces); // the old one gets this new version
  const [before] = useState(() => useStore.getState().published);
  const published = useStore((s) => s.published);
  const done = published !== before ? published : null;
  const latest = useStore((s) => s.toasts.at(-1)?.id ?? 0);
  const [sent, setSent] = useState<number | null>(null); // the latest message on the screen when the board went off
  const conn = useStore((s) => s.conn);
  useEffect(() => setSent(null), [conn]); // no answer will come
  useEffect(() => { if (sent !== null && latest > sent) setSent(null); }, [latest]); // a newer one: an error came back

  const info = useMemo(() => infoOf(build, { id: 'draft', note: { en: '' }, by: { id: me, name: '' }, at: 0, plays: 0, likes: 0 }), [build]);
  const facts = useFacts(info);
  const rules = useDifferences(build.settings);
  const complete = !!name.trim() && !!by.trim();
  const publish = (e: FormEvent) => {
    e.preventDefault();
    if (!complete || sent !== null || !isOnline()) return;
    if (!useStore.getState().name) { save('name', by.trim()); useStore.setState({ name: by.trim() }); }
    const title = name === T(build.recipe.name) ? build.recipe.name : { en: name.trim() }; // unchanged it keeps its other language
    send({ t: 'publish', name: by, note, settings: build.settings, recipe: { ...build.recipe, name: title }, ...(again && replaces && { replaces }) });
    setSent(latest);
  };
  useEffect(() => {
    if (!done) return;
    sfx('notice');
    if (onTable && isHost) send({ t: 'load', id: done.id }); // from now on the games of this room count for it
  }, [done]);

  if (done) {
    const link = linkTo(done.id);
    return (
      <Modal title={<span className="px">{L('Published', 'გამოქვეყნდა')}</span>} onClose={onClose} width={880}>
        <div className="bu-publish done">
          <div className="bu-flyer" style={hangOf(done.id)}><Sheet info={done} /></div>
          <div>
            <p>{L('Everybody can find it now and play it. This link leads straight to it:', 'ახლა ამ დაფას ყველა იპოვის და ითამაშებს. აი, პირდაპირი ბმული:')}</p>
            <button type="button" className="bu-link m-glass" onClick={() => copy(link)}>{link.replace(/^https?:\/\//, '')}</button>
            <Button size="big" onClick={() => copy(link)}><Link />{L('Copy link', 'ბმულის კოპირება')}</Button>
            {!room && <Button kind="dark" onClick={() => createRoom({ build: done.id })}>{L('Play this board', 'ამ დაფით თამაში')}</Button>}
            {isHost && !onTable && <Button kind="dark" onClick={() => { send({ t: 'load', id: done.id }); onClose(); }}>{L('Play this board', 'ამ დაფით თამაში')}</Button>}
            <Button kind="dark" onClick={() => openModal({ kind: 'builds', sort: 'new' })}><LayoutGrid />{L('All builds', 'ყველა დაფა')}</Button>
          </div>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title={<span className="px">{L('Publish for everybody', 'გამოაქვეყნე ყველასთვის')}</span>} onClose={onBack ?? onClose} width={880}>
      <form className="bu-publish" onSubmit={publish}>
        <div className="bu-flyer" style={{ ...hangOf('draft'), '--turn': '0deg' } as never}>
          <Sheet
            info={info}
            name={<input className="bu-name" value={name} maxLength={40} autoFocus={!name} aria-label={L('Name of the board', 'დაფის სახელი')} placeholder={L('Name it', 'დაარქვი სახელი')} onChange={(e) => setName(e.target.value)} />}
            note={<textarea className="bu-note" value={note} maxLength={MAX_NOTE} rows={3} aria-label={L('A line about it', 'ორი სიტყვა მასზე')} placeholder={L('A line about it: what makes it fun?', 'ორი სიტყვა: რითია საინტერესო?')} onChange={(e) => setNote(e.target.value.replace(/\n/g, ' '))} />}
            by={<input value={by} maxLength={16} aria-label={L('Your name', 'შენი სახელი')} placeholder={L('Your name', 'შენი სახელი')} onChange={(e) => setBy(e.target.value)} />}
          />
        </div>
        <div>
          <p>{L('Write on the sheet. This is how everybody will see it.', 'ჩაწერე პირდაპირ ფურცელზე. ყველა ასე დაინახავს.')}</p>
          <p className="bu-has"><b>{facts}</b>{rules.length > 0 ? rules.map(({ icon: Icon, text }) => <span key={text}><Icon />{text}</span>) : <span>{L('The usual rules', 'ჩვეულებრივი წესები')}</span>}</p>
          {replaces && (
            <div className="bu-which" role="radiogroup">
              {([[true, L('Update the one that is up', 'გამოქვეყნებულის განახლება')], [false, L('Put it up as a new one', 'ახალ დაფად გამოქვეყნება')]] as const).map(([value, label]) => (
                <button key={label} type="button" role="radio" aria-checked={again === value} onClick={() => { sfx('switch'); setAgain(value); }}><i>{again === value && <Check />}</i>{label}</button>
              ))}
            </div>
          )}
          {!complete && <p className="bu-missing">{!name.trim() ? L('The board still needs a name.', 'დაფას ჯერ სახელი აკლია.') : L('Write your name on it as well.', 'შენი სახელიც მიაწერე.')}</p>}
          <Button type="submit" size="big" disabled={!complete || sent !== null}><Pin />{again ? L('Update', 'განახლება') : L('Publish', 'გამოქვეყნება')}</Button>
          <p className="bu-small">{L('You can change or delete it at any time, from this browser.', 'შეცვლა და წაშლა ნებისმიერ დროს შეგიძლია, ამავე ბრაუზერიდან.')}</p>
        </div>
      </form>
    </Modal>
  );
}
