import {
  ArrowUpDown, Bot, ChevronDown, Coins, CopyPlus, Download, Flag, Gavel, Grid3x3, Landmark, LayoutGrid, Lock, Minus, PencilRuler, PiggyBank, Pin, Plus, Rows3, Save, Shuffle, StickyNote, Timer,
  Trash2, Trophy, Upload, Users, WandSparkles, Wallet,
} from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { cityCount, fitRecipe, MAX_ROW, MIN_ROW } from '../../../shared/board.ts';
import { DEFAULT_SETTINGS, MAX_PLAYERS, type BoardRecipe, type Currency, type GameSettings, type LocalText, type Template } from '../../../shared/types.ts';
import { sfx } from '../audio.ts';
import { MiniBoard } from '../board/BoardGrid.tsx';
import { formatMoney, openModal, send, toast, useIsHost, useL, useStore, useT } from '../store.ts';
import { deleteTemplate, exportTemplate, importTemplate, loadTemplates, saveTemplate } from '../studio/templates.ts';
import { Button, IconButton, Img, Select, Switch } from '../ui/index.tsx';
import './lobby.css';

type Icon = typeof Bot;
type RuleKey = 'doubleRent' | 'holidayCash' | 'auction' | 'noRentInLift' | 'mortgage' | 'evenBuild' | 'randomOrder' | 'notices';
export const HOUSE_RULES: { key: RuleKey; icon: Icon; name: LocalText; text: LocalText }[] = [
  {
    key: 'doubleRent', icon: CopyPlus,
    name: { en: 'Double rent on full sets', ka: 'სრულ კომპლექტზე ორმაგი ქირა' },
    text: { en: 'As long as nothing is built there.', ka: 'სანამ იქ სართული არ დგას.' },
  },
  {
    key: 'holidayCash', icon: PiggyBank,
    name: { en: 'Day-off jackpot', ka: 'შვებულების ჯეკპოტი' },
    text: { en: 'Whoever lands on Day off takes all the taxes paid.', ka: 'ვინც შვებულებაზე გაჩერდება, გადახდილ გადასახადებს წაიღებს.' },
  },
  {
    key: 'auction', icon: Gavel,
    name: { en: 'Auction', ka: 'აუქციონი' },
    text: { en: 'If you do not buy a square, everyone bids for it.', ka: 'უჯრას თუ არ იყიდი, აუქციონზე გადის.' },
  },
  {
    key: 'noRentInLift', icon: ArrowUpDown,
    name: { en: 'No rent while stuck in the lift', ka: 'ლიფტიდან ქირას ვერ აიღებ' },
    text: { en: 'Nobody pays a player who is stuck.', ka: 'ვინც გაჭედილია, იმას არავინ უხდის.' },
  },
  {
    key: 'mortgage', icon: Landmark,
    name: { en: 'Mortgage', ka: 'გირაო' },
    text: { en: 'Pledge a square for half its price, buy it back later.', ka: 'უჯრას ნახევარ ფასად დააგირავებ, მერე გამოისყიდი.' },
  },
  {
    key: 'evenBuild', icon: Rows3,
    name: { en: 'Build evenly', ka: 'თანაბარი მშენებლობა' },
    text: { en: 'Floors go up level by level across the set.', ka: 'კომპლექტში სართულები თანაბრად ემატება.' },
  },
  {
    key: 'randomOrder', icon: Shuffle,
    name: { en: 'Random order', ka: 'შემთხვევითი რიგი' },
    text: { en: 'Who goes first is drawn at the start.', ka: 'ვინ იქნება პირველი, დასაწყისში გათამაშდება.' },
  },
  {
    key: 'notices', icon: StickyNote,
    name: { en: 'Notices', ka: 'განცხადებები' },
    text: { en: 'Every 4th round one rule changes for a round.', ka: 'ყოველ მეოთხე წრეზე ერთი წესი ერთი წრით იცვლება.' },
  },
];

/** Puts a board on the table together with the money that belongs to it. */
export function putBoard(recipe: BoardRecipe, currency: Currency) {
  send({ t: 'recipe', recipe });
  send({ t: 'settings', patch: { currency } });
}

/** The picture of a board, framed by its own squares. */
export function BoardWindow({ recipe, row }: { recipe: BoardRecipe; row: number }) {
  return (
    <span className="lb-win" style={{ '--n': row } as CSSProperties}>
      <MiniBoard recipe={recipe} row={row} />
      <span><Img image={recipe.image} /></span>
    </span>
  );
}

/** How often a value has changed since it was first shown, and what it was before. */
function useChanges<V>(value: V) {
  const seen = useRef({ value, before: value, n: 0 });
  if (seen.current.value !== value) seen.current = { value, before: seen.current.value, n: seen.current.n + 1 };
  return seen.current;
}

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const endless = (n: number) => n || Infinity; // 0 stands for "no limit"

/** One list: what it is on the left, its control on the right. Guests, and everybody during the game, see the values instead. */
export function SettingsPanel({ readOnly }: { readOnly?: boolean }) {
  const L = useL();
  const T = useT();
  const isHost = useIsHost();
  const seated = useStore((s) => s.room!.seats.length);
  const settings = useStore((s) => s.room!.settings);
  const recipe = useStore((s) => s.room!.recipe);
  const build = useStore((s) => s.room!.build);
  const locked = readOnly || !isHost;
  const patch = (p: Partial<GameSettings>) => send({ t: 'settings', patch: p });
  const money = (n: number) => formatMoney(n, settings.currency);
  const { n: changes } = useChanges(settings);
  useEffect(() => { if (changes && locked) sfx('switch'); }, [changes]); // the host is at the cabinet

  const number = (icon: Icon, key: 'maxPlayers' | 'row' | 'startingCash' | 'salary' | 'turnSeconds' | 'maxRounds', name: string, values: number[], show: (n: number) => string, text?: string, order = (n: number) => n) => {
    const value = settings[key];
    return (
      <Line icon={icon} name={name} text={text}>
        {locked ? <Value>{show(value)}</Value> : (
          <Counter
            label={name} value={value} show={show} onChange={(n) => patch({ [key]: n })}
            values={(values.includes(value) ? values : [...values, value]).sort((a, b) => order(a) - order(b))}
          />
        )}
      </Line>
    );
  };
  const onOff = (icon: Icon, key: RuleKey | 'isPrivate' | 'allowBots', name: string, text: string) => (
    <Line key={key} icon={icon} name={name} text={text} press={!locked}>
      {locked ? <Value on={settings[key]}>{settings[key] ? L('on', 'ჩართულია') : L('off', 'გამორთულია')}</Value> : <Switch label={name} on={settings[key]} onChange={(on) => patch({ [key]: on })} />}
    </Line>
  );

  const fitted = fitRecipe(recipe, settings.row);
  const [cities, all] = [cityCount(fitted), cityCount(recipe)];
  return (
    <div className={`lb-set ${readOnly ? 'inside' : ''}`}>
      {locked && (
        <p className="lb-seal">
          {readOnly ? L('The rules stay as they are until the end of this game.', 'ამ თამაშის ბოლომდე წესები აღარ იცვლება.') : L('The host sets the rules.', 'წესებს მასპინძელი ირჩევს.')}
        </p>
      )}
      <div className="lb-set-in">
        <div>
          <section className="lb-now" aria-label={L('Board', 'დაფა')}>
            <BoardWindow recipe={recipe} row={settings.row} />
            <div>
              <h3>{T(recipe.name)}</h3>
              <p>{L(`${fitted.groups.length} sets, ${cities} cities`, `${fitted.groups.length} კომპლექტი, ${cities} ქალაქი`)}</p>
              {build && (readOnly ? <p>{L(`by ${build.by.name}`, `ავტორი: ${build.by.name}`)}</p>
                : <button type="button" className="lb-by" onClick={() => openModal({ kind: 'builds', id: build.id })}>{L(`by ${build.by.name}`, `ავტორი: ${build.by.name}`)}</button>)}
            </div>
            {!readOnly && (
              <div className="lb-now-btns">
                <Button kind="dark" size="small" onClick={() => openModal({ kind: 'maps' })}><LayoutGrid />{L('Ready boards', 'მზა დაფები')}</Button>
                <Button kind="dark" size="small" onClick={() => openModal({ kind: 'builds' })}><Pin />{L('Community builds', 'მოთამაშეების დაფები')}</Button>
                {isHost && <Button kind="dark" size="small" onClick={() => openModal({ kind: 'studio' })}><PencilRuler />{L('Build your own', 'შენი დაფის აწყობა')}</Button>}
                {isHost && <Button kind="dark" size="small" onClick={() => openModal({ kind: 'ai' })}><WandSparkles />{L('Make it with AI', 'AI-ით აწყობა')}</Button>}
              </div>
            )}
          </section>
          <section>
            {number(Users, 'maxPlayers', L('Players at most', 'მოთამაშეები, მაქსიმუმ'), range(Math.max(2, seated), MAX_PLAYERS), String)}
            {onOff(Bot, 'allowBots', L('Bots', 'ბოტები'), L('The computer may play as well.', 'კომპიუტერიც ითამაშებს.'))}
            {onOff(Lock, 'isPrivate', L('Private room', 'დახურული ოთახი'), L('Only with the code or the link.', 'მხოლოდ კოდით ან ბმულით შემოდიან.'))}
          </section>
          <section>
            <Line icon={Coins} name={L('Currency', 'ვალუტა')}>
              {locked ? <Value>{settings.currency === 'GEL' ? L('₾ lari', '₾ ლარი') : L('$ dollar', '$ დოლარი')}</Value> : (
                <div className="lb-seg" role="group" aria-label={L('Currency', 'ვალუტა')}>
                  {(['GEL', 'USD'] as const).map((c) => (
                    <button key={c} type="button" className={settings.currency === c ? 'on' : ''} aria-label={c} aria-pressed={settings.currency === c} onClick={() => { sfx('switch'); patch({ currency: c }); }}>{c === 'GEL' ? '₾' : '$'}</button>
                  ))}
                </div>
              )}
            </Line>
            {number(Wallet, 'startingCash', L('Starting cash', 'საწყისი თანხა'), [500, 1000, 1500, 2000, 2500, 3000, 4000, 5000], money)}
            {number(Flag, 'salary', L('Lap bonus', 'წრის ბონუსი'), [0, 100, 150, 200, 300, 400, 500, 1000], money, L('Each time you pass Start.', 'სტარტის ყოველი გავლისას.'))}
          </section>
          <section>
            {number(Timer, 'turnSeconds', L('Time per turn', 'დრო სვლაზე'), [30, 60, 90, 120, 180, 0], (n) => (n ? L(`${n} s`, `${n} წამი`) : L('No limit', 'ულიმიტო')), undefined, endless)}
            {number(Trophy, 'maxRounds', L('Game length', 'თამაშის ხანგრძლივობა'), [20, 30, 50, 80, 0], (n) => (n ? L(`${n} rounds`, `${n} წრე`) : L('To the end', 'ბოლომდე')),
              settings.maxRounds ? L('Then the richest player wins.', 'მერე ყველაზე მდიდარი იგებს.') : L('Until one player is left.', 'სანამ ერთი არ დარჩება.'), endless)}
          </section>
        </div>
        <div>
          <section>
            <h3>{L('House rules', 'სახლის წესები')}</h3>
            {HOUSE_RULES.map(({ key, icon, name, text }) => onOff(icon, key, T(name), T(text)))}
          </section>
          <section>
            {number(Grid3x3, 'row', L('Squares in a row', 'უჯრები რიგში'), range(MIN_ROW, MAX_ROW), String, cities < all
              ? L(`${cities} of ${all} cities fit.`, `${all} ქალაქიდან ${cities} ეტევა.`)
              : L(`${4 * (settings.row - 1)} squares in all.`, `სულ ${4 * (settings.row - 1)} უჯრა.`))}
          </section>
          {!readOnly && <Templates />}
        </div>
      </div>
    </div>
  );
}

/** `press`: the whole line works its switch. */
function Line({ icon: Icon, name, text, press, children }: { icon: Icon; name: string; text?: string; press?: boolean; children: ReactNode }) {
  const Tag = press ? 'label' : 'div';
  return <Tag className="lb-line"><Icon /><span><b>{name}</b>{text && <small>{text}</small>}</span>{children}</Tag>;
}

/** What is set, for those who cannot change it. It lights up when the host does. */
function Value({ on, children }: { on?: boolean; children: string }) {
  const { n } = useChanges(children);
  return <span key={n} className={`lb-value num ${on === undefined ? '' : on ? 'on' : 'off'} ${n ? 'new' : ''}`}>{children}</span>;
}

/** A number on a drum, with a key on either side. A click on the number itself opens the whole list. */
function Counter({ label, value, values, show, onChange }: { label: string; value: number; values: number[]; show: (n: number) => string; onChange: (value: number) => void }) {
  const L = useL();
  const { n, before } = useChanges(value);
  const at = values.indexOf(value);
  const step = (by: 1 | -1) => (
    <button
      type="button" className="lb-step" aria-label={`${label}: ${by > 0 ? L('more', 'მეტი') : L('less', 'ნაკლები')}`} disabled={!(at + by in values)}
      onClick={() => { sfx('switch'); onChange(values[at + by]); }}
    >
      {by > 0 ? <Plus /> : <Minus />}
    </button>
  );
  return (
    <div className="lb-num">
      {step(-1)}
      <span className="lb-drum">
        <b key={n} className={n ? (at > values.indexOf(before) ? 'up' : 'down') : ''}>{show(value)}</b>
        <Select small label={label} value={value} options={values.map((v) => ({ value: v, label: show(v) }))} onChange={onChange} />
      </span>
      {step(1)}
    </div>
  );
}

/** Rules and board, kept in this browser or in a file. Folded, because hardly anybody needs it before the first game. */
function Templates() {
  const L = useL();
  const T = useT();
  const isHost = useIsHost();
  const [list, setList] = useState(loadTemplates);
  const [name, setName] = useState('');
  const [doomed, setDoomed] = useState(''); // the one whose bin was clicked: a second click within a few seconds throws it away
  useEffect(() => {
    const timer = setTimeout(() => setDoomed(''), 4000);
    return () => clearTimeout(timer);
  }, [doomed]);
  const file = useRef<HTMLInputElement>(null);
  const refresh = () => setList(loadTemplates());
  const modal = useStore((s) => s.modal);
  useEffect(refresh, [modal]); // the Studio saves some as well

  const saveRoom = () => {
    const room = useStore.getState().room!;
    if (saveTemplate(name.trim(), room.settings, room.recipe)) setName('');
    else toast('This browser is out of space. Delete an old template.', 'ბრაუზერში ადგილი აღარ არის. ძველი შაბლონი წაშალე.');
    refresh();
  };
  const publish = () => {
    const { settings, recipe, build } = useStore.getState().room!;
    openModal({ kind: 'publish', build: { settings, recipe }, onTable: true, ...(build?.by.id === useStore.getState().me && { replaces: build.id }) });
  };
  const use = (t: Template) => { send({ t: 'settings', patch: t.settings }); send({ t: 'recipe', recipe: t.recipe }); };
  const load = async (picked?: File) => {
    if (!picked) return;
    const result = await importTemplate(picked);
    if (result?.stored) refresh();
    else if (result) toast('This browser is out of space. Delete an old template.', 'ბრაუზერში ადგილი აღარ არის. ძველი შაბლონი წაშალე.');
    else toast('This is not a Kvadrati template file', 'ეს KVADRATI-ს შაბლონის ფაილი არ არის');
    file.current!.value = '';
  };

  return (
    <details className="lb-files">
      <summary className="lb-line">
        <Save /><span><b>{L('Save or publish', 'შენახვა და გამოქვეყნება')}</b><small>{L('Keep this board with its rules, or share it with everybody.', 'შეინახე დაფა და წესები, ან ყველას გაუზიარე.')}</small></span><ChevronDown />
      </summary>
      {isHost && <Button kind="dark" size="small" onClick={publish}><Pin />{L('Publish for everybody', 'გამოაქვეყნე ყველასთვის')}</Button>}
      <form className="lb-save" onSubmit={(e) => { e.preventDefault(); if (name.trim()) saveRoom(); }}>
        <input className="ui-input" value={name} maxLength={40} aria-label={L('Template name', 'შაბლონის სახელი')} placeholder={L('Name it', 'დაარქვი სახელი')} onChange={(e) => setName(e.target.value)} />
        <Button type="submit" kind="dark" size="small" disabled={!name.trim()}>{L('Save', 'შენახვა')}</Button>
      </form>
      {list.map((t) => (
        <div key={t.id} className="lb-tpl m-paper on-paper">
          <BoardWindow recipe={t.recipe} row={t.settings.row ?? DEFAULT_SETTINGS.row} />
          <span><b>{t.name}</b>{t.name !== T(t.recipe.name) && <small>{T(t.recipe.name)}</small>}</span>
          <div>
            {isHost && <Button kind="dark" size="small" onClick={() => use(t)}>{L('Use', 'აირჩიე')}</Button>}
            <IconButton label={L('Save as a file', 'ფაილად შენახვა')} onClick={() => exportTemplate(t)}><Download /></IconButton>
            {doomed === t.id
              ? <Button kind="danger" size="small" onClick={() => { deleteTemplate(t.id); refresh(); }}>{L('Delete?', 'წავშალო?')}</Button>
              : <IconButton label={L('Delete', 'წაშლა')} onClick={() => setDoomed(t.id)}><Trash2 /></IconButton>}
          </div>
        </div>
      ))}
      <input ref={file} type="file" accept=".json,application/json" hidden onChange={(e) => load(e.target.files?.[0])} />
      <Button kind="dark" size="small" onClick={() => file.current!.click()}><Upload />{L('Open a file', 'ფაილიდან გახსნა')}</Button>
    </details>
  );
}
