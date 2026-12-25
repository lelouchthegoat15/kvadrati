import { CircleHelp, LogOut, Maximize2, Minimize2 } from 'lucide-react';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { sfx } from '../audio.ts';
import { go, openModal, setLang, useL, useMySeat, useStore } from '../store.ts';
import { Button, IconButton, Img } from '../ui/index.tsx';
import { SoundControl } from '../ui/SoundControl.tsx';
import { Logo } from './Logo.tsx';
import './brand.css';

/** Shows the flag of the language you would switch to. */
export function LangSwitch() {
  const lang = useStore((s) => s.lang);
  const next = lang === 'ka' ? 'en' : 'ka', label = next === 'en' ? 'Switch to English' : 'ქართულად';
  return (
    <button
      type="button" className="ui-icon-btn lb-lang" lang={next} title={label} aria-label={label}
      onClick={() => { sfx('switch'); setLang(next); }}
    >
      <Img image={{ type: 'flag', code: next === 'en' ? 'gb' : 'ge' }} />
    </button>
  );
}

export function BrandBar() {
  const L = useL();
  const wide = useStore((s) => s.wide);
  const playing = useStore((s) => s.room?.phase === 'playing');
  const out = useStore((s) => s.room?.game?.players[s.me]?.out);
  const seat = useMySeat();
  const [asking, setAsking] = useState(false);
  const leave = () => (playing && seat && !out ? setAsking(true) : go('/'));

  if (asking) { // it lies over what is below, so that nothing moves
    return (
      <div className="lb-brand ask" onKeyDown={(e) => e.key === 'Escape' && setAsking(false)}>
        <div className="m-night">
          <p>{L('Give up your seat and leave?', 'თმობ ადგილს და გადიხარ?')}</p>
          <Button kind="danger" size="small" onClick={() => go('/')}>{L('Leave', 'გასვლა')}</Button>
          <Button kind="dark" size="small" autoFocus onClick={() => setAsking(false)}>{L('Stay', 'დარჩენა')}</Button>
        </div>
      </div>
    );
  }
  return (
    <div className="lb-brand">
      <button type="button" className="lb-home" title={L('Home page', 'მთავარი გვერდი')} onClick={leave}><Logo size="small" /></button>
      <div className="lb-tools m-night">
        <SoundControl />
        <LangSwitch />
        <IconButton label={L('How to play', 'როგორ ვითამაშოთ')} onClick={() => openModal({ kind: 'help' })}><CircleHelp /></IconButton>
        <IconButton className="lb-wide-btn" label={L('Board only', 'მხოლოდ დაფა')} onClick={() => useStore.setState({ wide: true })}><Maximize2 /></IconButton>
        <IconButton label={L('Leave the room', 'ოთახიდან გასვლა')} onClick={leave}><LogOut /></IconButton>
      </div>
      {wide && createPortal(
        <IconButton className="lb-unwide" label={L('Show the panels', 'პანელების დაბრუნება')} onClick={() => useStore.setState({ wide: false })}><Minimize2 /></IconButton>,
        document.body,
      )}
    </div>
  );
}
