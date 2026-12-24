// The sheet of paper: everything about one thing. Whatever is written on it is on the board at once.
import { ArrowLeft, ArrowRight, ChevronRight, Pencil, Plus, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { autoPrice, buildCostFor } from '../../../shared/board.ts';
import type { CityDef, GroupDef, PlaceDef, TaxDef } from '../../../shared/types.ts';
import { useL, useMoney } from '../store.ts';
import { IconButton, Img } from '../ui/index.tsx';
import { DeckForm } from './DeckForm.tsx';
import { makeRoom, MAX_CITIES, moved, patchCity, patchIn, sourceOf, withCity, type Desk } from './draft.ts';
import { ColorPicker, Details, Field, Identity, NoteField, NumberField, NumberLine, RentTable, TextField, Translation, useText } from './fields.tsx';
import { kindOf, PRICE } from './places.ts';

/** What the board asks for a city as long as it has no price of its own. The last one of a set is a little dearer. */
function autoOf({ draft: { groups } }: Desk, set: GroupDef, city: CityDef) {
  const at = groups.findIndex((g) => g.id === set.id);
  return autoPrice(groups.length > 1 ? at / (groups.length - 1) : 0) + (set.cities.length > 1 && city.id === set.cities.at(-1)!.id ? 20 : 0);
}

export function Form({ desk }: { desk: Desk }) {
  const { draft, sel } = desk;
  if (!sel) return null;
  if (sel.kind === 'levels') return <LevelsForm desk={desk} />;
  if (sel.kind === 'deck') return <DeckForm key={sel.id} desk={desk} id={sel.id} />;
  if (sel.kind === 'corner') return <CornerForm key={sel.id} desk={desk} id={sel.id} />;
  if (sel.kind === 'set') {
    const set = draft.groups.find((g) => g.id === sel.id);
    return set && <SetForm key={set.id} desk={desk} set={set} />;
  }
  if (sel.kind === 'city') {
    const set = draft.groups.find((g) => g.cities.some((c) => c.id === sel.id));
    return set && <CityForm key={sel.id} desk={desk} set={set} city={set.cities.find((c) => c.id === sel.id)!} />;
  }
  const place = (draft[kindOf(sel.kind).key] as (PlaceDef | TaxDef)[]).find((p) => p.id === sel.id);
  if (!place) return null;
  return sel.kind === 'tax' ? <TaxForm key={place.id} desk={desk} tax={place as TaxDef} /> : <PlaceForm key={place.id} desk={desk} kind={sel.kind} place={place as PlaceDef} />;
}

/** What the quiet button below a sheet takes away; nothing for what every board needs. */
export function takeAway({ draft, sel, edit, toggle }: Desk): { city?: boolean; run: () => void } | null {
  if (sel?.kind === 'set') return { run: () => toggle(draft.groups.find((g) => g.id === sel.id)!) };
  if (sel?.kind === 'city') {
    const set = draft.groups.find((g) => g.cities.some((c) => c.id === sel.id));
    return set && set.cities.length > 1 ? { city: true, run: () => edit((d) => without(d, set, sel.id)) } : null;
  }
  if (sel?.kind === 'airport' || sel?.kind === 'company' || sel?.kind === 'tax') {
    const { key } = kindOf(sel.kind);
    return { run: () => edit((d) => ({ ...d, [key]: (d[key] as { id: string }[]).filter((p) => p.id !== sel.id) })) };
  }
  return null;
}
const without = (draft: Desk['draft'], set: GroupDef, city: string) => ({ ...draft, groups: patchIn(draft.groups, set.id, { cities: set.cities.filter((c) => c.id !== city) }) });

function SetForm({ desk, set }: { desk: Desk; set: GroupDef }) {
  const L = useL();
  const T = useText();
  const { draft, board, edit, select, sel, mine, forget } = desk;
  const { groups } = draft;
  const at = groups.indexOf(set);
  const patch = (p: Partial<GroupDef>, tag?: string) => edit((d) => ({ ...d, groups: patchIn(d.groups, set.id, p) }), tag && `${tag}-${set.id}`);
  const city = (id: string, p: Partial<CityDef>, tag: string) => edit((d) => patchCity(d, id, p), `${tag}-${id}`);
  const move = (to: number) => edit((d) => ({ ...d, groups: moved(d.groups, at, to) }));
  const laid = new Set(board.tiles.map((t) => t.id));
  return (
    <>
      <Identity now={set.image} value={set.image} color={set.color} onImage={(image) => image && patch({ image })}>
        <TextField big need fresh={!!sel?.made} label={['georgia', 'tbilisi'].includes(sourceOf(set.id)) ? L('Name', 'სახელი') : L('Name of the country', 'ქვეყნის სახელი')} value={set.name} onChange={(name) => patch({ name }, 'name')} />
        <Field label={L('Colour', 'ფერი')}><ColorPicker value={set.color} onChange={(color) => patch({ color }, 'color')} /></Field>
      </Identity>
      <section className="st-towns">
        <header><h3>{L('Cities', 'ქალაქები')}</h3><span className="st-label">{L('Price', 'ფასი')}</span></header>
        {set.cities.some((c) => !laid.has(c.id)) && <p className="st-facts">{L('The pale ones have no room on a board of this size.', 'მკრთალი ქალაქები ამ ზომის დაფაზე აღარ დაეტია.')}</p>}
        <ul>
          {set.cities.map((c, i) => (
            <li key={c.id} className={laid.has(c.id) ? '' : 'off'}>
              <TextField bare need label={L(`City ${i + 1}`, `ქალაქი ${i + 1}`)} value={c.name} onChange={(name) => city(c.id, { name }, 'name')} />
              <NumberField label={L(`Price: ${T(c.name)}`, `ფასი: ${T(c.name)}`)} auto={autoOf(desk, set, c)} min={10} max={2000} value={c.price} onChange={(price) => city(c.id, { price }, 'price')} />
              <IconButton label={L(`Remove: ${T(c.name)}`, `წაშლა: ${T(c.name)}`)} disabled={set.cities.length === 1} onClick={() => edit((d) => without(d, set, c.id))}><X /></IconButton>
            </li>
          ))}
        </ul>
        {set.cities.length < MAX_CITIES && (
          <button type="button" className="st-add" onClick={() => edit((d) => makeRoom({ ...d, groups: d.groups.map((g) => (g.id === set.id ? withCity(g) : g)) }, set.id))}><Plus />{L('Add a city', 'ქალაქის დამატება')}</button>
        )}
      </section>
      <div className="st-line">
        <span>{L('Its place, from cheap to dear', 'რიგი: იაფიდან ძვირამდე')}</span>
        <span className="st-order">
          <IconButton label={L('Cheaper', 'უფრო იაფი')} disabled={at === 0} onClick={() => move(at - 1)}><ArrowLeft /></IconButton>
          <b className="num">{at + 1} / {groups.length}</b>
          <IconButton label={L('Dearer', 'უფრო ძვირი')} disabled={at === groups.length - 1} onClick={() => move(at + 1)}><ArrowRight /></IconButton>
        </span>
      </div>
      <Details>
        <Translation value={set.name} onChange={(name) => patch({ name }, 'name')} />
        <Field label={L('Rent and more', 'ქირა და სხვა')}>
          <div className="st-links">
            {set.cities.map((c) => <button key={c.id} type="button" onClick={() => select({ kind: 'city', id: c.id })}>{T(c.name) || '—'}<ChevronRight /></button>)}
          </div>
        </Field>
        {mine.some((m) => m.id === set.id) && (
          <button type="button" className="st-quiet red" onClick={() => forget(set.id)}>{L('Delete this country for good', 'ამ ქვეყნის სამუდამოდ წაშლა')}</button>
        )}
      </Details>
    </>
  );
}

function CityForm({ desk, set, city }: { desk: Desk; set: GroupDef; city: CityDef }) {
  const L = useL();
  const T = useText();
  const M = useMoney();
  const auto = autoOf(desk, set, city);
  const price = city.price ?? auto;
  const patch = (p: Partial<CityDef>, tag: string) => desk.edit((d) => patchCity(d, city.id, p), `${tag}-${city.id}`);
  return (
    <>
      <Identity now={set.image} color={set.color}>
        <TextField big need label={L('Name of the city', 'ქალაქის სახელი')} value={city.name} onChange={(name) => patch({ name }, 'name')} />
        <button type="button" className="st-country" onClick={() => desk.select({ kind: 'set', id: set.id })}><Img image={set.image} /><span>{T(set.name)}</span><Pencil /></button>
      </Identity>
      <NumberLine label={L('Price', 'ფასი')} auto={auto} min={10} max={2000} value={city.price} onChange={(p) => patch({ price: p }, 'price')}>{L('Price', 'ფასი')}</NumberLine>
      <Details>
        <RentTable price={price} rents={city.rents} levels={desk.draft.levels} onChange={(rents) => patch({ rents }, 'rents')} />
        <p className="st-facts">{L(`One floor costs ${M(buildCostFor(price))}, a mortgage brings ${M(Math.floor(price / 2))}. Both follow the price.`, `ერთი სართული ${M(buildCostFor(price))} ღირს, გირაო ${M(Math.floor(price / 2))}-ს იძლევა. ორივე ფასს მიჰყვება.`)}</p>
        <Translation value={city.name} onChange={(name) => patch({ name }, 'name')} />
        <NoteField value={city.note} onChange={(note) => patch({ note }, 'note')} />
      </Details>
    </>
  );
}

function PlaceForm({ desk, kind, place }: { desk: Desk; kind: 'airport' | 'company'; place: PlaceDef }) {
  const L = useL();
  const T = useText();
  const { key, image, words } = kindOf(kind);
  const patch = (p: Partial<PlaceDef>, tag?: string) => desk.edit((d) => ({ ...d, [key]: patchIn(d[key] as PlaceDef[], place.id, p) }), tag && `${tag}-${place.id}`);
  return (
    <>
      <Identity now={place.image ?? image({})} value={place.image} onImage={(i) => patch({ image: i })}>
        <TextField big need label={T(words.name)} value={place.name} onChange={(name) => patch({ name }, 'name')} />
      </Identity>
      <NumberLine label={L('Price', 'ფასი')} auto={PRICE[kind]} min={10} max={2000} value={place.price} onChange={(price) => patch({ price }, 'price')}>{L('Price', 'ფასი')}</NumberLine>
      <Details>
        <Translation value={place.name} onChange={(name) => patch({ name }, 'name')} />
        <NoteField value={place.note} onChange={(note) => patch({ note }, 'note')} />
      </Details>
    </>
  );
}

function TaxForm({ desk, tax }: { desk: Desk; tax: TaxDef }) {
  const L = useL();
  const T = useText();
  const { image, words } = kindOf('tax');
  const flat = tax.mode === 'flat';
  const patch = (p: Partial<TaxDef>, tag?: string) => desk.edit((d) => ({ ...d, taxes: patchIn(d.taxes, tax.id, p) }), tag && `${tag}-${tax.id}`);
  return (
    <>
      <Identity now={image(tax)}>
        <TextField big need label={T(words.name)} value={tax.name} onChange={(name) => patch({ name }, 'name')} />
      </Identity>
      <Field label={L('What the player pays', 'რას იხდის მოთამაშე')}>
        <div className="st-from">
          <button type="button" className={`st-pick ${flat ? 'on' : ''}`} aria-pressed={flat} onClick={() => patch({ mode: 'flat', amount: 100 })}>{L('Always the same sum', 'ყოველთვის ერთ თანხას')}</button>
          <button type="button" className={`st-pick ${flat ? '' : 'on'}`} aria-pressed={!flat} onClick={() => patch({ mode: 'percent', amount: 10 })}>{L('A part of their cash', 'თავისი ფულის ნაწილს')}</button>
        </div>
      </Field>
      <NumberLine key={tax.mode} label={L('How much', 'რამდენი')} min={1} max={flat ? 2000 : 50} value={tax.amount} unit={flat ? undefined : '%'} onChange={(amount) => amount && patch({ amount }, 'amount')}>{L('How much', 'რამდენი')}</NumberLine>
      <Details>
        <Translation value={tax.name} onChange={(name) => patch({ name }, 'name')} />
        <NoteField value={tax.note} onChange={(note) => patch({ note }, 'note')} />
      </Details>
    </>
  );
}

function CornerForm({ desk, id }: { desk: Desk; id: keyof Desk['draft']['corners'] }) {
  const L = useL();
  const corner = desk.draft.corners[id];
  const patch = (p: Partial<typeof corner>, tag?: string) => desk.edit((d) => ({ ...d, corners: { ...d.corners, [id]: { ...d.corners[id], ...p } } }), tag && `${tag}-${id}`);
  const rule = {
    start: L('Whoever passes it gets the lap bonus.', 'ვინც გაივლის, წრის ბონუსს იღებს.'),
    lift: L('Players get stuck here. Others just walk by.', 'აქ იჭედებიან. დანარჩენები უბრალოდ ჩაივლიან.'),
    holiday: L('A rest, and the money that has piled up.', 'აქ ისვენებენ და დაგროვილ ფულს იღებენ.'),
    goToLift: L('Sends the player straight into the lift.', 'მოთამაშეს პირდაპირ ლიფტში უშვებს.'),
  }[id];
  return (
    <>
      <Identity now={corner.image ?? { type: 'art', id }} value={corner.image} onImage={(image) => patch({ image })}>
        <TextField big need label={L('Name of the corner', 'კუთხის სახელი')} value={corner.name} onChange={(name) => patch({ name }, 'name')} />
        <p className="st-facts">{rule}</p>
      </Identity>
      <Details><Translation value={corner.name} onChange={(name) => patch({ name }, 'name')} /></Details>
    </>
  );
}

function LevelsForm({ desk }: { desk: Desk }) {
  const L = useL();
  const lines = (field: (level: Desk['draft']['levels'][number], i: number, write: (name: Desk['draft']['levels'][number]) => void) => ReactNode) => desk.draft.levels.map((level, i) => (
    <li key={i}><i className={`st-house b${i + 1}`} />{field(level, i, (name) => desk.edit((d) => ({ ...d, levels: d.levels.map((l, n) => (n === i ? name : l)) }), `level-${i}`))}</li>
  ));
  return (
    <>
      <h2>{L('What the floors are called', 'რა ჰქვია სართულებს')}</h2>
      <ul className="st-storeys">{lines((level, i, write) => <TextField bare need label={L(`Floor ${i + 1}`, `სართული ${i + 1}`)} value={level} onChange={write} />)}</ul>
      <Details><ul className="st-storeys">{lines((level, i, write) => <Translation what={L(`Floor ${i + 1} in Georgian`, `სართული ${i + 1} ინგლისურად`)} value={level} onChange={write} />)}</ul></Details>
    </>
  );
}
