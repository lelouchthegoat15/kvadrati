// Step 1, and "add" in step 2: everything there is, as cards. A tap puts one on the board, another tap takes it off.
import { Check, Pencil, Plus, Search } from 'lucide-react';
import { useEffect, useMemo, useState, type HTMLAttributes, type ReactNode } from 'react';
import type { GroupDef, ImageRef, LocalText } from '../../../shared/types.ts';
import { toast, useL } from '../store.ts';
import { Img } from '../ui/index.tsx';
import { continentOf, makeRoom, mapGroups, matches, MAX_PLACES, MAX_TAXES, newSet, nounOf, READY, setDrag, sourceOf, uid, type Desk, type Source } from './draft.ts';
import { soft, useText } from './fields.tsx';
import { kindOf, type PlaceKind } from './places.ts';

/** `full`: why it cannot be put on the board now. */
function Card({ image, name, title, on, out, full, onTap, onEdit, ...rest }: {
  image: ImageRef; name: string; title?: string; on: boolean; out?: boolean; full?: string; onTap: () => void; onEdit: () => void;
} & HTMLAttributes<HTMLButtonElement>) {
  const L = useL();
  const off = !on && full;
  return (
    <div className={`st-card ${on ? 'on' : ''} ${off ? 'off' : ''}`}>
      <button type="button" aria-pressed={on} title={title} onClick={() => (off ? toast(full, full) : onTap())} {...rest}>
        <span className="st-pic"><Img image={image} />{on && <i><Check /></i>}</span>
        <b>{soft(name)}</b>
        {out && <em>{L('no room for it', 'არ დაეტია')}</em>}
      </button>
      {on && <button type="button" className="st-pen" title={L(`Change: ${name}`, `შეცვლა: ${name}`)} aria-label={L(`Change: ${name}`, `შეცვლა: ${name}`)} onClick={onEdit}><Pencil /></button>}
    </div>
  );
}

/** The first card: an empty place for one's own. */
function Make({ text, under, full, onMake }: { text: string; under: string; full?: string; onMake: () => void }) {
  return (
    <button type="button" className={`st-make ${full ? 'off' : ''}`} onClick={() => (full ? toast(full, full) : onMake())}>
      <i><Plus /></i><span><b>{text}</b><em>{under}</em></span>
    </button>
  );
}

function Head({ n, most, what, full, hint, query, onQuery, find, children }: {
  n: number; most: number; what: string; full?: string; hint: string; query: string; onQuery: (query: string) => void; find: string; children?: ReactNode;
}) {
  return (
    <header className="st-head">
      <h2 className="px"><b className="num">{n} / {most}</b> {what}</h2>
      <p className={full ? 'full' : ''}>{full ?? hint}</p>
      <label className="st-search"><Search /><input className="ui-input" placeholder={find} aria-label={find} value={query} onChange={(e) => onQuery(e.target.value)} /></label>
      {children}
    </header>
  );
}

const CONTINENTS: Record<string, LocalText> = {
  europe: { en: 'Europe', ka: 'ევროპა' }, asia: { en: 'Asia', ka: 'აზია' }, americas: { en: 'America', ka: 'ამერიკა' }, africa: { en: 'Africa', ka: 'აფრიკა' }, oceania: { en: 'Oceania', ka: 'ოკეანეთი' },
};

export function SetsStep({ desk }: { desk: Desk }) {
  const L = useL();
  const T = useText();
  const { draft, board, mine, most } = desk;
  const { groups } = draft;
  const count = (source: Source) => groups.filter((g) => sourceOf(g.id) === source).length;
  const sources: [Source, string][] = [
    ['world', L('World', 'მსოფლიო')], ['georgia', L('Georgia', 'საქართველო')], ['tbilisi', L('Tbilisi', 'თბილისი')], ['mine', L('Mine', 'ჩემი')],
  ];
  const [source, setSource] = useState<Source>(() => sources.map(([id]) => id).reduce((a, b) => (count(b) > count(a) ? b : a)));
  const [query, setQuery] = useState('');
  const all: Record<Source, GroupDef[]> = { ...READY, mine: [...groups.filter((g) => sourceOf(g.id) === 'mine' && !mine.some((m) => m.id === g.id)), ...mine] };
  // What was on the board when the list was opened comes first. It stays like that, so nothing jumps under the finger.
  const first = useMemo(() => groups.map((g) => g.id), [source]);
  const list = query.trim()
    ? (['mine', 'world', 'georgia', 'tbilisi'] as const).flatMap((s) => all[s]).filter((g, i, same) => (
      same.findIndex((x) => x.id === g.id) === i && matches(query, g.name, ...g.cities.map((c) => c.name), CONTINENTS[continentOf(g.id) ?? ''] ?? g.name)
    ))
    : [...first.flatMap((id) => all[source].find((g) => g.id === id) ?? []), ...all[source].filter((g) => !first.includes(g.id))];
  const full = groups.length >= most ? L('The board is full. A new one takes the place of another.', 'დაფა სავსეა. ახალი ერთ-ერთს ჩაანაცვლებს.') : undefined;
  const fill = () => desk.edit((d) => ({ ...d, groups: mapGroups(source) }));
  const clear = () => {
    desk.edit((d) => ({ ...d, groups: [] }));
    document.querySelector('.st-make')!.scrollIntoView({ block: 'end' }); // back to the beginning, there is a lot to choose now
  };
  const noun = nounOf(groups);
  const making = !!desk.sel?.made && desk.sel.kind === 'set';
  useEffect(() => { if (making) { setSource('mine'); setQuery(''); } }, [making]); // there the new one will be found

  return (
    <>
      <Head
        n={groups.length} most={most} what={L(noun.many, `${noun.ka} დაფაზე`)} full={full} query={query} onQuery={setQuery} find={L('Country or city', 'ქვეყანა ან ქალაქი')}
        hint={L('Tap a country and it is on the board. Tap again to take it off.', 'დააჭირე და დაფაზე გაჩნდება. კიდევ დააჭირე და მოიხსნება.')}
      >
        <div className="st-chips">
          {sources.map(([id, label]) => (
            <button key={id} type="button" className={source === id && !query.trim() ? 'on' : ''} aria-pressed={source === id && !query.trim()} onClick={() => { setSource(id); setQuery(''); }}>
              {label}{count(id) > 0 && <i className="num">{count(id)}</i>}
            </button>
          ))}
        </div>
      </Head>
      <div className="st-scroll" key={source}>
        <div className="st-cards">
          <Make onMake={() => desk.make(newSet(groups))} text={L('Make your own country', 'შექმენი შენი ქვეყანა')} under={L('Name, picture, cities', 'სახელი, სურათი, ქალაქები')} />
          {list.map((g) => {
            const now = groups.find((x) => x.id === g.id);
            const shown = now ?? g;
            return (
              <Card
                key={g.id} image={shown.image} name={T(shown.name) || '—'} title={shown.cities.map((c) => T(c.name)).join(', ')} on={!!now} out={!!now && !board.groups[g.id]}
                onTap={() => desk.toggle(g)} onEdit={() => desk.select({ kind: 'set', id: g.id })}
                {...(now ? {} : setDrag(desk, g))} onMouseEnter={() => desk.light(g.id)} onMouseLeave={() => desk.light(null)}
              />
            );
          })}
        </div>
        {!list.length && (
          <p className="st-none">
            {query.trim() ? L('Nothing found. Try another word, or make your own.', 'ვერაფერი მოიძებნა. სცადე სხვა სიტყვა ან შექმენი შენი.')
              : L('Countries you make are kept here for all your boards.', 'შენი შექმნილი ქვეყნები აქ დაგხვდება, ყველა დაფისთვის.')}
          </p>
        )}
        {source !== 'mine' && !groups.length && <button type="button" className="st-quiet" onClick={fill}>{L('Start with a ready-made set', 'დაიწყე მზა ნაკრებით')}</button>}
        {groups.length > 0 && !query.trim() && <button type="button" className="st-quiet" onClick={clear}>{L('Take them all off the board', 'ყველას მოხსნა დაფიდან')}</button>}
      </div>
    </>
  );
}

/** Airports, companies and taxes to choose from. */
export function PlacePicker({ desk, kind }: { desk: Desk; kind: PlaceKind }) {
  const L = useL();
  const T = useText();
  const { key, ready, image, fresh, words } = kindOf(kind);
  const [query, setQuery] = useState('');
  const here = desk.draft[key] as { id: string; name: LocalText; image?: ImageRef }[];
  const [first] = useState(here);
  const most = kind === 'tax' ? MAX_TAXES : MAX_PLACES;
  const full = here.length >= most ? L('That is the most. Take one off to add another.', 'მეტი აღარ ეტევა. ახლის დასამატებლად ერთი მოხსენი.') : undefined;
  const change = (next: unknown[]) => desk.edit((d) => makeRoom({ ...d, [key]: next }));
  const own = first.length + here.length; // of those that are ready, only one of each name: "წყალი" is in two sets
  const list = [...first, ...here, ...(ready as typeof here)].filter((p, i, all) => all.findIndex((x) => x.id === p.id || (i >= own && T(x.name) === T(p.name))) === i && matches(query, p.name));
  return (
    <>
      <Head
        n={here.length} most={most} what={T(words.many)} full={full} query={query} onQuery={setQuery} find={L('Search', 'ძებნა')}
        hint={L('Tap one and it is on the board. Tap again to take it off.', 'დააჭირე და დაფაზე გაჩნდება. კიდევ დააჭირე და მოიხსნება.')}
      />
      <div className="st-scroll">
        <div className="st-cards">
          <Make
            full={full} text={T(words.make)} under={T(words.under)}
            onMake={() => { const id = uid(); desk.create({ kind, id }, (d) => makeRoom({ ...d, [key]: [...d[key], { ...fresh, id }] })); }}
          />
          {list.map((p) => {
            const now = here.find((x) => x.id === p.id);
            return (
              <Card
                key={p.id} image={(now ?? p).image ?? image(now ?? p)} name={T((now ?? p).name) || '—'} on={!!now} full={full}
                onTap={() => change(now ? here.filter((x) => x.id !== p.id) : [...here, p])} onEdit={() => desk.select({ kind, id: p.id })}
              />
            );
          })}
        </div>
        {!list.length && <p className="st-none">{L('Nothing found. Try another word, or make your own.', 'ვერაფერი მოიძებნა. სცადე სხვა სიტყვა ან შექმენი შენი.')}</p>}
      </div>
    </>
  );
}
