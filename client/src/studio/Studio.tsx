// Building a board at an architect's desk. Three steps: what lies in the drawer on the left is chosen, on the right is the board as it will be.
// Whatever is changed opens as a sheet of paper in the same drawer. The yellow button is always in the same place and leads on.
import { ArrowRight, Check, Eye, List, Redo2, TriangleAlert, Undo2, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { buildBoard } from '../../../shared/board.ts';
import { MAPS } from '../../../shared/content/maps.ts';
import { cleanRecipe } from '../../../shared/validate.ts';
import type { BoardRecipe, GameSettings, GroupDef } from '../../../shared/types.ts';
import { BoardGrid } from '../board/BoardGrid.tsx';
import { isOnline, openModal, read, save as remember, send, toast, useIsHost, useL, useStore, useT } from '../store.ts';
import { Button, IconButton, Img } from '../ui/index.tsx';
import { PlacePicker, SetsStep } from './Cards.tsx';
import { dropLast, finish, loadSets, mostSets, nounOf, preview, problems, selOfTile, sourceOf, storeSets, tileOfSel, uid, withSet, type Desk, type Problem, type Sel, type Step } from './draft.ts';
import { soft } from './fields.tsx';
import { FinishStep } from './FinishStep.tsx';
import { Form, takeAway } from './Forms.tsx';
import { ListsStep } from './ListsStep.tsx';
import type { PlaceKind } from './places.ts';
import { Marks, Plan } from './Plan.tsx';
import { exportTemplate, freeName, importTemplate, loadTemplates, nameFor, saveTemplate } from './templates.ts';
import './studio.css';

interface History { past: BoardRecipe[]; now: BoardRecipe; future: BoardRecipe[]; tag?: string; at: number }
/** A board that was left without being saved or thrown away: the page was closed, the connection was lost. */
interface Unfinished { draft: BoardRecipe; row: number; rules?: Partial<GameSettings>; build?: string }

const MAX_UNDO = 100;
const TYPING_PAUSE = 1500; // changes to the same field within this time are one undo step

/** A changed "World" is not the world any more: it starts as "My board". */
function own(recipe: BoardRecipe): BoardRecipe {
  if (!MAPS.some((m) => m.id === recipe.id)) return structuredClone(recipe);
  const names = loadTemplates().map((t) => t.name);
  let n = 1;
  const name = () => (n > 1 ? { en: `My board ${n}`, ka: `ჩემი დაფა ${n}` } : { en: 'My board', ka: 'ჩემი დაფა' });
  while (names.includes(name().en) || names.includes(name().ka)) n++;
  return { ...structuredClone(recipe), name: name() };
}

/** Starts from `start`, or from the board on the table. `rules` go with the board when it is used. `build`: the own published one that is being changed. `fresh`: this board is nowhere else yet. */
export function Studio({ start, fresh, onClose, ...given }: { start?: BoardRecipe; rules?: Partial<GameSettings>; build?: string; fresh?: boolean; onClose: () => void }) {
  const L = useL();
  const T = useT();
  const isHost = useIsHost();
  const canPlay = useStore((s) => s.room?.phase === 'lobby') && isHost;
  const [room] = useState(() => useStore.getState().room!);
  const [boardId] = useState(uid);
  const [history, setHistory] = useState<History>(() => ({ past: [], now: own(start ?? room.recipe), future: [], at: 0 }));
  const draft = history.now;
  const [{ rules, build }, setGiven] = useState(given); // they change with the board: an unfinished one has its own
  const [row, setRow] = useState(rules?.row ?? room.settings.row);
  const [saved, setSaved] = useState({ draft: fresh ? null : draft, row });
  const [step, setStep] = useState<Step>(1);
  const [adding, setAdding] = useState<PlaceKind | null>(null); // step 2: choosing from the cards
  const [sel, setSel] = useState<Sel | null>(null);
  const [looking, setLooking] = useState(false); // phone: the board is in front
  const [leaving, setLeaving] = useState(false);
  const [found, setFound] = useState<Unfinished | null>(() => JSON.parse(read('unfinished') || 'null'));
  const [waiting, setWaiting] = useState<{ set: GroupDef; own?: boolean } | null>(null); // the board is full: who makes room for this one?
  const [mine, setMine] = useState(loadSets);
  const [hand, setHand] = useState<GroupDef | null>(null);
  const [lit, light] = useState<string | null>(null);
  const shelf = useRef(new Map<string, { set: GroupDef; at: number }>()); // sets that were taken off the board, as they were
  const [templates, setTemplates] = useState(() => loadTemplates().map((t) => t.name));

  const board = useMemo(() => buildBoard(preview(draft), row), [draft, row]);
  const issues = useMemo(() => problems(draft), [draft]);
  const most = useMemo(() => mostSets(draft, row), [draft, row]);
  const dirty = draft !== saved.draft || row !== saved.row;
  const known = templates.includes(T(draft.name)); // a template of this player has this name
  const kept = known && !dirty;
  const blocked = issues.length > 0;

  useEffect(() => {
    if (!dirty || found) return;
    const timer = setTimeout(() => remember('unfinished', JSON.stringify({ draft, row, rules, build } satisfies Unfinished)), 300);
    return () => clearTimeout(timer);
  }, [draft, row, dirty, found]);
  const settled = () => remember('unfinished', '');

  const edit = useCallback<Desk['edit']>((change, tag) => setHistory((h) => {
    const now = change(h.now);
    const at = Date.now();
    const joined = !!tag && tag === h.tag && at - h.at < TYPING_PAUSE;
    return { past: joined ? h.past : [...h.past.slice(-MAX_UNDO), h.now], now, future: [], tag, at };
  }), []);
  const undo = () => setHistory((h) => (h.past.length ? { past: h.past.slice(0, -1), now: h.past.at(-1)!, future: [h.now, ...h.future], at: 0 } : h));
  const redo = () => setHistory((h) => (h.future.length ? { past: [...h.past, h.now], now: h.future[0], future: h.future.slice(1), at: 0 } : h));

  const keep = (sets: GroupDef[]) => {
    setMine(sets);
    if (!storeSets(sets)) toast('This browser is out of space: the country stays on this board only.', 'ბრაუზერში ადგილი აღარ არის: ქვეყანა მხოლოდ ამ დაფაზე დარჩება.');
  };
  /** Another sheet, or none. A new thing nobody wrote on goes back; own countries are kept for the next board. */
  const select = (next: Sel | null) => {
    if (sel?.made === draft) setHistory((h) => ({ past: h.past.slice(0, -1), now: h.past.at(-1)!, future: [], at: 0 }));
    else if (sel?.kind === 'set' || sel?.kind === 'city') {
      const set = draft.groups.find((g) => g.id === sel.id || g.cities.some((c) => c.id === sel.id));
      if (set && sourceOf(set.id) === 'mine' && !mine.includes(set)) keep(mine.some((m) => m.id === set.id) ? mine.map((m) => (m.id === set.id ? set : m)) : [set, ...mine]);
    }
    setSel(next);
    setLooking(false);
  };
  const create: Desk['create'] = (next, change) => { const made = change(draft); edit(() => made); setSel({ ...next, made }); };
  const takeOff = (id: string) => {
    const at = draft.groups.findIndex((g) => g.id === id);
    shelf.current.set(id, { set: draft.groups[at], at });
    return at;
  };
  const lay = (set: GroupDef, own?: boolean, at = draft.groups.length, out?: string) => {
    if (!out && draft.groups.length >= most) return setWaiting({ set, own });
    const put = (d: BoardRecipe) => withSet(d, set, at, out);
    if (own) create({ kind: 'set', id: set.id }, put);
    else edit(put);
  };
  const desk: Desk = {
    draft, board, row, edit, sel, select, create, mine, most, hand, lit, light,
    make: (set) => lay(set, true),
    forget: (id) => { keep(mine.filter((m) => m.id !== id)); edit((d) => ({ ...d, groups: d.groups.filter((g) => g.id !== id) })); setSel(null); },
    toggle: (set, at) => {
      if (draft.groups.some((g) => g.id === set.id)) {
        takeOff(set.id);
        return edit((d) => ({ ...d, groups: d.groups.filter((g) => g.id !== set.id) }));
      }
      const old = shelf.current.get(set.id);
      lay(old?.set ?? set, false, at ?? old?.at);
    },
    arriving: !!hand && !draft.groups.some((g) => g.id === hand.id),
    take: (set) => { setHand(set); if (!set) light(null); },
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { if (leaving || waiting) { setLeaving(false); setWaiting(null); } else if (sel) select(null); else setLooking(false); }
      if (!(e.ctrlKey || e.metaKey) || e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'KeyZ' && !e.shiftKey) { e.preventDefault(); undo(); }
      if (e.code === 'KeyY' || (e.code === 'KeyZ' && e.shiftKey)) { e.preventDefault(); redo(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const close = () => {
    const last = sel?.made === draft ? history.past.at(-1) : draft;
    select(null);
    if (last === saved.draft && row === saved.row) onClose();
    else setLeaving(true);
  };
  const go = (to: Step) => { select(null); setAdding(null); setStep(to); };
  const show = ({ sel: at, step: to }: Problem) => (at ? select(at) : go(to!));
  const pick = (i: number) => select(selOfTile(board, i));

  /** The board as the server will take it, or null with a word about it. */
  const ready = () => {
    const recipe = cleanRecipe(finish(draft, boardId));
    if (!recipe) toast('Something on this board is not right yet. Check the countries and cards.', 'ამ დაფაზე რაღაც ჯერ არ არის რიგზე. გადაამოწმე ქვეყნები და ბარათები.');
    return recipe;
  };
  const settings = () => ({ ...(useStore.getState().room?.settings ?? room.settings), ...rules, row });
  /** Keeps the board as a template. False when that did not work. `asked`: the button says that a board of the same name goes. */
  const save = (recipe = ready(), asked = true) => {
    if (!recipe) return false;
    const name = T(recipe.name);
    if (!saveTemplate(asked || (build && !fresh) ? name : nameFor(name, [draft.id, boardId]), settings(), recipe)) {
      toast('This browser is out of space. Save the board to a file instead.', 'ბრაუზერში ადგილი აღარ არის. შეინახე დაფა ფაილად.');
      return false;
    }
    setTemplates(loadTemplates().map((t) => t.name));
    setSaved({ draft, row });
    settled();
    return true;
  };
  const exportFile = () => {
    const recipe = ready();
    if (recipe) exportTemplate({ id: boardId, name: T(recipe.name), savedAt: Date.now(), settings: settings(), recipe });
  };
  const importFile = async (file: File) => {
    const result = await importTemplate(file);
    if (!result) return toast('This file is not a KVADRATI board.', 'ეს ფაილი KVADRATI-ს დაფა არ არის.');
    const { recipe, name, settings: { row: long } } = result.template;
    edit(() => (templates.includes(T(recipe.name)) ? { ...recipe, name: { en: name } } : recipe)); // or it would replace the own board of that name
    setRow(long);
    setTemplates(loadTemplates().map((t) => t.name));
    toast('The board from the file is open.', 'ფაილიდან დაფა გახსნილია.');
  };
  const play = () => {
    const recipe = isOnline() && ready();
    if (!recipe) return;
    if (dirty) save(recipe, false);
    send({ t: 'recipe', recipe });
    send({ t: 'settings', patch: { ...rules, row } });
    settled();
    onClose();
    toast('This is the board of your room now.', 'ოთახში ახლა ეს დაფა დევს.');
  };
  const carryOn = ({ draft: now, ...rest }: Unfinished) => {
    const recipe = fresh && ready(); // the board from the AI is nowhere else yet
    if (recipe && saveTemplate(freeName(T(recipe.name)), settings(), recipe)) toast('The new board is among your templates.', 'ახალი დაფა შაბლონებში შევინახეთ.');
    setHistory({ past: [], now, future: [], at: 0 });
    setRow(rest.row);
    setGiven({ rules: rest.rules, build: rest.build });
    setTemplates(loadTemplates().map((t) => t.name));
    setFound(null);
  };
  const publish = () => {
    const recipe = ready();
    if (!recipe) return;
    const kept = !dirty || save(recipe, false);
    settled();
    // Closing the sheet leads back here: without room in the browser the board is nowhere else.
    openModal({ kind: 'publish', build: { recipe, settings: settings() }, replaces: build, back: { kind: 'studio', recipe, rules: { ...rules, row }, build, fresh: !kept } });
  };

  const noun = nounOf(draft.groups);
  const steps: [Step, string, string][] = [
    [1, L(noun.step[0], noun.step[1]), L(noun.short[0], noun.short[1])],
    [2, L('Airports, companies, cards', 'აეროპორტები, კომპანიები, ბარათები'), L('Other squares', 'სხვა უჯრები')],
    [3, L('Name and play', 'სახელი და თამაში'), L('Play', 'თამაში')],
  ];
  const [issue] = issues;
  const off = takeAway(desk);
  const main = sel || adding ? <Button size="big" onClick={() => (sel ? select(null) : setAdding(null))}><Check />{L('Done', 'მზადაა')}</Button>
    : step < 3 ? <Button size="big" onClick={() => go((step + 1) as Step)}>{L('Next', 'შემდეგი')}<ArrowRight /></Button>
    : canPlay ? <Button size="big" disabled={blocked} onClick={play}>{L('Play on this board', 'ამ დაფით ვთამაშობთ')}</Button>
    : <Button size="big" disabled={blocked || kept} onClick={() => save()}>{kept ? L('Saved', 'შენახულია') : L('Save', 'შენახვა')}</Button>;
  const wrong = [...new Set(issues.flatMap((x) => (x.sel ? tileOfSel(board, x.sel) ?? [] : [])))];
  const glow = sel?.kind === 'set' ? sel.id : lit;

  return (
    <div className={`st ${looking ? 'looking' : ''} ${sel ? 'writing' : ''}`} role="dialog" aria-modal="true" aria-label={L('Build your own board', 'შენი დაფის აწყობა')}>
      <header className="st-top">
        <nav className="st-steps" aria-label={L('Steps', 'ნაბიჯები')}>
          {steps.map(([id, label, short]) => (
            <button key={id} type="button" className={`${step === id ? 'on' : ''} ${issues.some((x) => x.step === id) ? 'wrong' : ''}`} aria-current={step === id ? 'step' : undefined} onClick={() => go(id)}>
              <i className="px">{id}</i><b data-short={short}><span>{label}</span></b>
            </button>
          ))}
        </nav>
        <h1 className="px">{L('Build a board', 'დაფის აწყობა')}</h1>
        <div className="st-tools">
          <IconButton label={L('Undo the last change', 'ბოლო ცვლილების გაუქმება')} disabled={!history.past.length} onClick={undo}><Undo2 /></IconButton>
          <IconButton label={L('Do it again', 'გაუქმებულის დაბრუნება')} disabled={!history.future.length} onClick={redo}><Redo2 /></IconButton>
        </div>
        <IconButton label={L('Close', 'დახურვა')} onClick={close}><X /></IconButton>
        <div className="st-ticks num" aria-hidden>{Array.from({ length: 44 }, (_, i) => <i key={i}>{i}</i>)}</div>
      </header>

      <div className="st-body">
        <section className="st-drawer">
          <div className="st-page" inert={!!sel} key={`${step}${adding}`}>
            {adding ? <PlacePicker desk={desk} kind={adding} /> : step === 1 ? <SetsStep desk={desk} /> : step === 2 ? <ListsStep desk={desk} onAdd={setAdding} /> : (
              <div className="st-sheet on-paper"><div className="st-scroll">
                <FinishStep
                  desk={desk} onRow={setRow} blocked={blocked} saved={kept} taken={known}
                  onSave={() => { if (save()) toast('Saved. You will find it under “Ready boards”.', 'შენახულია. „მზა დაფებში“ დაგხვდება.'); }} onExport={exportFile} onImport={importFile} onPublish={publish}
                />
              </div></div>
            )}
          </div>
          {sel && (
            <div className="st-sheet over on-paper" key={'id' in sel ? sel.id : sel.kind}>
              <IconButton className="st-x" label={L('Back', 'უკან')} onClick={() => select(null)}><X /></IconButton>
              <div className="st-scroll"><Form desk={desk} /></div>
            </div>
          )}
          <footer className="st-foot">
            {issue && !sel && (
              <p role="status" className="bad"><TriangleAlert /><span>{T(issue)}</span>{(issue.sel || issue.step !== step) && <button type="button" onClick={() => show(issue)}>{L('Show me', 'მაჩვენე')}</button>}</p>
            )}
            {!issue && step === 3 && !canPlay && !sel && <p>{L('Only the host can put a board on the table, before the game starts.', 'დაფას მხოლოდ მასპინძელი ცვლის, თამაშის დაწყებამდე.')}</p>}
            {sel ? off && <Button kind="dark" className="st-off" onClick={() => { off.run(); setSel(null); }}>{off.city ? L('Remove this city', 'ქალაქის წაშლა') : L('Take off the board', 'დაფიდან მოხსნა')}</Button>
              : <Button kind="dark" className="st-see" onClick={() => setLooking(true)}><Eye />{L('See the board', 'დაფის ნახვა')}</Button>}
            {main}
          </footer>
        </section>

        <main className="st-stage" {...dropLast(desk)}>
          <i className="st-thing pencil" /><i className="st-thing eraser" /><i className="st-thing cup" />
          <div className="st-board">
            <BoardGrid board={board} selected={tileOfSel(board, sel)} onTile={pick}><Plan desk={desk} ready={!blocked} /></BoardGrid>
            <Marks board={board} wrong={wrong} lit={glow ? board.groups[glow]?.tiles ?? [] : []} />
          </div>
          <p className="st-tip">{L('Tap any square to change it.', 'დააჭირე ნებისმიერ უჯრას და შეცვალე.')}</p>
          <Button className="st-back" onClick={() => setLooking(false)}><List />{L('Back to the list', 'უკან სიაში')}</Button>
        </main>
      </div>

      {found && (
        <Ask text={L(`“${T(found.draft.name)}” was not saved last time. Carry on with it?`, `ბოლოს „${T(found.draft.name)}“ არ შეინახე. გავაგრძელოთ?`)}>
          <Button kind="dark" onClick={() => { settled(); setFound(null); }}>{L('No, delete it', 'არა, წაშალე')}</Button>
          <Button onClick={() => carryOn(found)}>{L('Carry on', 'გავაგრძელოთ')}</Button>
        </Ask>
      )}
      {waiting && (
        <Ask text={L('The board is full. Which one comes off?', 'დაფა სავსეა. რომელი მოვხსნათ?')} above={(
          <div className="st-swap">
            {draft.groups.map((g) => (
              <button key={g.id} type="button" onClick={() => { setWaiting(null); lay(waiting.set, waiting.own, takeOff(g.id), g.id); }}><Img image={g.image} /><span>{soft(T(g.name)) || '—'}</span></button>
            ))}
          </div>
        )}>
          <Button kind="dark" onClick={() => setWaiting(null)}>{L('Cancel', 'გაუქმება')}</Button>
        </Ask>
      )}
      {leaving && (
        <Ask text={L('Your changes are not saved yet.', 'ცვლილებები ჯერ შენახული არ არის.')} above={issue && <p className="st-missing">{T(issue)}</p>}>
          <Button kind="dark" onClick={() => setLeaving(false)}>{L('Stay here', 'აქ დარჩენა')}</Button>
          <Button kind="danger" onClick={() => { settled(); onClose(); }}>{L('Leave without saving', 'გასვლა შენახვის გარეშე')}</Button>
          <Button disabled={blocked} onClick={() => { if (save()) onClose(); }}>{L('Save and leave', 'შენახვა და გასვლა')}</Button>
        </Ask>
      )}
    </div>
  );
}

/** A slip of paper that wants an answer first. `above`: what stands above the buttons. */
const Ask = ({ text, above, children }: { text: string; above?: ReactNode; children: ReactNode }) => (
  <div className="st-veil"><div className="st-ask on-paper" role="alertdialog" aria-label={text}><h2>{text}</h2>{above}<footer>{children}</footer></div></div>
);
