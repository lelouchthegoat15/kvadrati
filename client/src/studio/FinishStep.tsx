// Step 3, the cover sheet: name, picture, what is on the board, keep it or send it to a friend.
import { Download, FolderOpen, Pin, Save } from 'lucide-react';
import { useRef } from 'react';
import { cityCount, MAX_ROW, MIN_ROW } from '../../../shared/board.ts';
import { useL } from '../store.ts';
import { nounOf, type Desk } from './draft.ts';
import { Details, Identity, Stepper, TextField, Translation } from './fields.tsx';

export function FinishStep({ desk, onRow, blocked, taken, saved, onSave, onExport, onImport, onPublish }: {
  desk: Desk; onRow: (row: number) => void; blocked: boolean; saved: boolean;
  /** Another board of this player already has this name. */
  taken: boolean;
  onSave: () => void; onExport: () => void; onImport: (file: File) => void; onPublish: () => void;
}) {
  const L = useL();
  const { draft, board, row, edit } = desk;
  const file = useRef<HTMLInputElement>(null);
  const cities = board.tiles.filter((t) => t.kind === 'property').length;
  const left = cityCount(draft) - cities;
  const taxes = board.tiles.filter((t) => t.kind === 'tax').length;
  const noun = nounOf(draft.groups);
  const facts: [number, string, string, string][] = [
    [draft.groups.length, noun.one, noun.many, noun.ka], [cities, 'city', 'cities', 'ქალაქი'], [board.airports.length, 'airport', 'airports', 'აეროპორტი'], [board.companies.length, 'company', 'companies', 'კომპანია'], [taxes, 'tax', 'taxes', 'გადასახადი'],
  ];
  return (
    <>
      <Identity now={draft.image} value={draft.image} onImage={(image) => image && edit((d) => ({ ...d, image }))}>
        <TextField big need label={L('Name of your board', 'შენი დაფის სახელი')} value={draft.name} onChange={(name) => edit((d) => ({ ...d, name }), 'name')} />
        <p className="st-facts">{facts.filter(([n]) => n > 0).map(([n, one, many, ka]) => `${n}\u00a0${L(n === 1 ? one : many, ka)}`).join(', ')}.</p>
      </Identity>
      <div className="st-line">
        <span>
          {L('Squares in a row', 'უჯრები რიგში')}
          {left > 0 && <em>{L(`${left} ${left === 1 ? 'city has' : 'cities have'} no room. A longer row makes room for them.`, `${left} ქალაქი არ დაეტია. გრძელ რიგში მეტი ეტევა.`)}</em>}
        </span>
        <Stepper label={L('Squares in a row', 'უჯრები რიგში')} value={row} min={MIN_ROW} max={MAX_ROW} onChange={onRow} />
      </div>
      <section className="st-keep">
        <h3>{L('Let everybody play it', 'ყველამ ითამაშოს')}</h3>
        <div className="st-from">
          <button type="button" className="st-pick up" disabled={blocked} onClick={onPublish}><Pin />{L('Publish for everybody', 'გამოაქვეყნე ყველასთვის')}</button>
        </div>
        <p className="st-facts">{L('It goes up among the community builds, and anybody can play it.', 'მოთამაშეების დაფებში გამოჩნდება და ნებისმიერი ითამაშებს.')}</p>
      </section>
      <section className="st-keep">
        <h3>{L('Keep it for later', 'შეინახე შემდეგისთვის')}</h3>
        <div className="st-from">
          <button type="button" className="st-pick" disabled={blocked || saved} onClick={onSave}><Save />{saved ? L('Saved', 'შენახულია') : L('Save as a template', 'შაბლონად შენახვა')}</button>
          <button type="button" className="st-pick" disabled={blocked} onClick={onExport}><Download />{L('Save to a file', 'ფაილად შენახვა')}</button>
          <button type="button" className="st-pick" onClick={() => file.current!.click()}><FolderOpen />{L('Open a file', 'ფაილის გახსნა')}</button>
          <input ref={file} type="file" accept=".json,application/json" hidden onChange={(e) => { const [picked] = e.target.files ?? []; if (picked) onImport(picked); e.target.value = ''; }} />
        </div>
        <p className="st-facts">
          {taken && !saved ? L('You already have a board with this name. Saving replaces it.', 'ამ სახელით დაფა უკვე გაქვს. შენახვა მას ჩაანაცვლებს.')
            : L('A template waits for you under “Ready boards”. A file you can send to a friend.', 'შაბლონი „მზა დაფებში“ დაგხვდება. ფაილი მეგობარს გაუგზავნე.')}
        </p>
      </section>
      <Details><Translation value={draft.name} onChange={(name) => edit((d) => ({ ...d, name }), 'name')} /></Details>
    </>
  );
}
