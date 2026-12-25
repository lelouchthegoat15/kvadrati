// A board made by an AI chat. Two sheets of paper: say what you want and take the text along, then bring the answer back.
import { Check, ClipboardPaste, Copy, FolderOpen, PencilRuler, Pin, RotateCcw, Save, TriangleAlert } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { aiPrompt, readAnswer, type Reading } from '../../../shared/ai.ts';
import { infoOf, type Build } from '../../../shared/builds.ts';
import { MAPS } from '../../../shared/content/maps.ts';
import { DEFAULT_SETTINGS } from '../../../shared/types.ts';
import { sfx } from '../audio.ts';
import { Whole } from '../lobby/MapsModal.tsx';
import { copy } from '../lobby/SharePanel.tsx';
import { createRoom, isOnline, keepErrand, openModal, rulesOf, send, toast, useIsHost, useL, useStore, useT } from '../store.ts';
import { uid } from '../studio/draft.ts';
import { freeName, saveTemplate } from '../studio/templates.ts';
import { Button, Img, Modal } from '../ui/index.tsx';
import { useDifferences, useFacts } from './Flyer.tsx';

const CHATS: [string, string][] = [['ChatGPT', 'https://chatgpt.com/'], ['Claude', 'https://claude.ai/new'], ['Gemini', 'https://gemini.google.com/app']];
const IDEAS: [en: string, ka: string][] = [
  ['Only Balkan countries, in lari', 'მარტო ბალკანეთის ქვეყნები, ლარებში'],
  ['Football clubs instead of countries', 'ქვეყნების ნაცვლად საფეხბურთო კლუბები'],
  ['Anime worlds, 3000 at the start', 'ანიმეს სამყაროები, საწყისი თანხა 3000'],
  ['A short game for 4 people', 'მოკლე თამაში 4 კაცზე'],
];

/** `base`: what the AI is asked to change, else the board on the table. `own`: an own published build it belongs to. `wish`: the text with it has been taken along already. `made`: the board that came back. */
export function AiModal({ base, own, wish: asked, made, onClose }: { base?: Build; own?: string; wish?: string; made?: Build; onClose: () => void }) {
  const L = useL();
  const T = useT();
  const [from, setFrom] = useState<Build>(() => {
    const { room } = useStore.getState();
    return base ?? (room ? { settings: room.settings, recipe: room.recipe } : { settings: DEFAULT_SETTINGS, recipe: MAPS[0] });
  });
  const [wish, setWish] = useState(asked ?? '');
  const [taken, setTaken] = useState(asked !== undefined); // the text is on the clipboard: now the second sheet is lit
  useEffect(() => (taken ? keepErrand({ kind: 'ai', base: from, build: own, wish }) : undefined), [taken, from, wish]);
  const [answer, setAnswer] = useState('');
  const [reading, setReading] = useState<Reading | null>(made ? { build: made, notes: [] } : null);
  const field = useRef<HTMLTextAreaElement>(null);
  const second = useRef<HTMLElement>(null);
  const file = useRef<HTMLInputElement>(null);

  const take = () => {
    sfx('click');
    void copy(aiPrompt(from, wish, useStore.getState().lang));
    setTaken(true);
  };
  useEffect(() => { if (taken) second.current!.scrollIntoView({ block: 'nearest' }); }, [taken]); // on a phone: ready for the way back
  const bring = (text: string) => {
    setAnswer(text);
    if (!text.trim()) return setReading(null);
    const got = readAnswer(text, from, uid());
    sfx('problem' in got ? 'decline' : 'build');
    setReading(got);
  };
  const paste = async () => {
    try {
      bring(await navigator.clipboard.readText());
    } catch { // not allowed, or not on a secure page
      field.current!.focus();
      toast('Paste it into the field: Ctrl+V, or hold your finger on it.', 'ჩასვი ამ ველში: Ctrl+V, ან თითი დააყოვნე.');
    }
  };
  useEffect(() => { // Ctrl+V works everywhere, also in the wrong field
    const onPaste = (e: ClipboardEvent) => {
      const text = e.clipboardData?.getData('text') ?? '';
      if ((reading && !('problem' in reading)) || (e.target instanceof HTMLTextAreaElement && e.target !== field.current && !text.includes('{'))) return;
      e.preventDefault();
      bring(text);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  });

  if (reading && !('problem' in reading)) {
    const more = () => { setFrom(reading.build); setWish(''); setAnswer(''); setReading(null); setTaken(false); };
    return <Result {...reading} own={own} onMore={more} onClose={onClose} />;
  }
  const problem = reading && 'problem' in reading ? reading.problem : null;
  return (
    <Modal title={<span className="px">{L('Make a board with AI', 'ააწყვე AI-ით')}</span>} onClose={onClose} width={1120}>
      <div className="bu-ai">
        <section className={`on-paper ${taken ? '' : 'now'}`}>
          <h3><i>1</i>{L('Say what you want', 'თქვი, რა გინდა')}</h3>
          <textarea
            className="bu-wish" value={wish} rows={3} maxLength={600} aria-label={L('What do you want?', 'რა გინდა?')}
            placeholder={L('Countries, cities, money, rules… in your own words', 'ქვეყნები, ქალაქები, ფული, წესები… შენი სიტყვებით')} onChange={(e) => { setWish(e.target.value); setTaken(false); }}
          />
          <div className="bu-ideas">
            {IDEAS.map(([en, ka]) => <button key={en} type="button" onClick={() => { sfx('click'); setTaken(false); setWish(wish.trim() ? `${wish.trim().replace(/[.,]$/, '')}. ${L(en, ka)}` : L(en, ka)); }}>{L(en, ka)}</button>)}
          </div>
          <p>{L('Pick your AI. We copy the text and open the chat, you just paste it there and send it.', 'აირჩიე AI. ტექსტს ჩვენ დავაკოპირებთ და ჩატს გავხსნით, შენ უბრალოდ იქ ჩასვი და გაგზავნე.')}</p>
          <div className="bu-take">
            {CHATS.map(([name, url]) => <a key={name} className="ui-btn lamp" href={url} target="_blank" rel="noreferrer" onClick={take}>{name}</a>)}
            <Button kind="dark" onClick={take}>{taken ? <Check /> : <Copy />}{taken ? L('Copied', 'დაკოპირდა') : L('Another AI: copy the text', 'სხვა AI: ტექსტის კოპირება')}</Button>
          </div>
        </section>
        <section ref={second} className={`on-paper ${taken ? 'now' : ''}`}>
          <h3><i>2</i>{L('Bring the answer back', 'მოიტანე პასუხი')}</h3>
          <p>{L('Copy what the AI wrote, the whole message if you like, and paste it here.', 'დააკოპირე, რაც AI-მ დაწერა, თუნდაც მთლიანი მესიჯი, და აქ ჩასვი.')}</p>
          <textarea ref={field} className={`bu-answer ${problem ? 'bad' : ''}`} value={answer} spellCheck={false} aria-label={L('The answer of the AI', 'AI-ის პასუხი')} placeholder={'{ … }'} onChange={(e) => bring(e.target.value)} />
          {problem && <p className="bu-problem" role="alert"><TriangleAlert /><span>{T(problem)}</span></p>}
          <div className="bu-take">
            <Button kind={taken ? 'lamp' : 'dark'} onClick={paste}><ClipboardPaste />{L('Paste', 'ჩასმა')}</Button>
            <Button kind="dark" onClick={() => file.current!.click()}><FolderOpen />{L('Open a file', 'ფაილის გახსნა')}</Button>
            <input ref={file} type="file" accept=".json,.txt,application/json,text/plain" hidden onChange={async (e) => { const [picked] = e.target.files ?? []; e.target.value = ''; if (picked) bring(await picked.text()); }} />
          </div>
        </section>
      </div>
    </Modal>
  );
}

/** What the AI has made, on the table for a look, with everything one may want to do next. */
function Result({ build, notes, own, onMore, onClose }: Extract<Reading, { build: Build }> & { own?: string; onMore: () => void; onClose: () => void }) {
  const L = useL();
  const T = useT();
  const room = useStore((s) => !!s.room);
  const isHost = useIsHost();
  const [saved, setSaved] = useState(false);
  const { recipe, settings } = build;
  const info = useMemo(() => infoOf(build, { id: 'draft', note: { en: '' }, by: { id: '', name: '' }, at: 0, plays: 0, likes: 0 }), [build]);
  const facts = useFacts(info);
  const rules = useDifferences(settings);
  const free = !room || isHost;
  const play = () => {
    if (!isOnline()) return;
    sfx('join');
    if (!room) return createRoom(build);
    send({ t: 'recipe', recipe });
    send({ t: 'settings', patch: rulesOf(settings) });
    onClose();
  };
  const change = () => {
    const studio = { kind: 'studio', recipe, rules: rulesOf(settings), build: own } as const;
    if (room) openModal({ ...studio, fresh: true });
    else createRoom(build, studio);
  };
  const keep = () => {
    const name = freeName(T(recipe.name)); // the AI seldom gives a changed board another name
    if (!saveTemplate(name, settings, name === T(recipe.name) ? recipe : { ...recipe, name: { en: name } })) return toast('This browser is out of space. Delete an old template.', 'ბრაუზერში ადგილი აღარ არის. ძველი შაბლონი წაშალე.');
    setSaved(true);
    toast('Saved. In a room you will find it under “Ready boards”.', 'შენახულია. ოთახში, „მზა დაფებში“ დაგხვდება.');
  };
  return (
    <Modal title={T(recipe.name)} onClose={onClose} width={1240}>
      <div className="lb-preview bu-open">
        <div>
          <div className="bu-card m-paper on-paper">
            <p className="bu-says">{L('It worked. Here is your board.', 'გამოვიდა. აი, შენი დაფა.')}</p>
            <p>{facts}</p>
            {rules.length > 0 && <ul>{rules.map(({ icon: Icon, text }) => <li key={text}><Icon />{text}</li>)}</ul>}
            {notes.map((note) => <p key={note.en} className="bu-problem"><TriangleAlert /><span>{T(note)}</span></p>)}
          </div>
          <div className="lb-preview-btns">
            {free && <Button size="big" className="bu-play" onClick={play}>{L('Play this board', 'ამ დაფით თამაში')}</Button>}
            {free && <Button kind="dark" onClick={change}><PencilRuler />{L('Change by hand', 'ხელით შეცვლა')}</Button>}
            <Button kind="dark" onClick={onMore}><RotateCcw />{L('Ask the AI for changes', 'AI-ს კიდევ სთხოვე')}</Button>
            <Button kind="dark" onClick={() => openModal({ kind: 'publish', build, replaces: own, back: { kind: 'ai', build: own, made: build } })}><Pin />{L('Publish for everybody', 'გამოაქვეყნე ყველასთვის')}</Button>
            <Button kind="dark" disabled={saved} onClick={keep}><Save />{saved ? L('Saved', 'შენახულია') : L('Save as a template', 'შაბლონად შენახვა')}</Button>
          </div>
          <ul>
            {info.groups.map((g, i) => <li key={i} style={{ '--c': g.color } as never}><Img image={recipe.groups.find((x) => x.name.en === g.name.en)!.image} /><b>{T(g.name)}</b></li>)}
          </ul>
        </div>
        <Whole recipe={recipe} rules={settings} />
      </div>
    </Modal>
  );
}
