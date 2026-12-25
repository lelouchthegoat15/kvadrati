import { sfx } from '../audio.ts';
import { openModal, useL, useStore } from '../store.ts';
import './builds.css';

/** On top of the ready boards and of the notice board: the way from one to the other. At home there is no room yet to put a ready one into. */
export function BoardTabs({ on }: { on: 'maps' | 'builds' }) {
  const L = useL();
  const room = useStore((s) => !!s.room);
  const builds = L('Community builds', 'მოთამაშეების დაფები');
  if (!room) return <h2 className="px bu-title" aria-label={builds} data-short={L('Builds', 'დაფები')}><span>{builds}</span></h2>;
  const tabs: ['maps' | 'builds', string, string][] = [['maps', L('Ready boards', 'მზა დაფები'), L('Ready', 'მზა')], ['builds', builds, L('Community', 'მოთამაშეების')]];
  return (
    <h2 className="bu-tabs">
      {tabs.map(([kind, label, short]) => <button key={kind} type="button" aria-pressed={on === kind} aria-label={label} data-short={short} onClick={() => { sfx('click'); openModal({ kind }); }}><span className="px">{label}</span></button>)}
    </h2>
  );
}
