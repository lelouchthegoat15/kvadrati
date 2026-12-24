import { ChevronDown, Volume2, VolumeX } from 'lucide-react';
import { useId, useRef, type CSSProperties } from 'react';
import { setSound, sfx, useMusic, useSound } from '../audio.ts';
import { useL } from '../store.ts';
import { IconButton, Range, Switch } from './index.tsx';
import './sound.css';

const WIDTH = 304;
// The scale of the dial: from -52 to 52 degrees around a point below the glass.
const mark = (v: number, r: number) => { const a = (v * 104 - 142) * Math.PI / 180; return `${(60 + r * Math.cos(a)).toFixed(1)} ${(74 + r * Math.sin(a)).toFixed(1)}`; };

/** Mute button, and an arrow that lets the amplifier down. */
export function SoundControl() {
  const L = useL();
  const sound = useSound();
  const id = useId();
  const root = useRef<HTMLSpanElement>(null);
  const sliders = [
    { key: 'master', label: L('Volume', 'ხმა') },
    { key: 'effects', label: L('Effects', 'ეფექტები') },
    { key: 'music', label: L('Music', 'მუსიკა') },
  ] as const;
  const on = !sound.muted && sound.master > 0;
  const playing = on && sound.music > 0;
  const { tense } = useMusic();

  // The panel is a native popover (top layer, closes on Escape and outside click); only its place is ours.
  const place = (panel: HTMLElement) => {
    const at = root.current!.getBoundingClientRect();
    panel.style.left = `${Math.max(8, Math.min(at.left - 14, document.documentElement.clientWidth - WIDTH - 8))}px`;
    const below = at.bottom + 316 < innerHeight;
    panel.style.top = below ? `${at.bottom + 12}px` : 'auto';
    panel.style.bottom = below ? 'auto' : `${innerHeight - at.top + 12}px`;
  };

  return (
    <span className="sc" ref={root}>
      <IconButton
        label={sound.muted ? L('Unmute', 'ხმის ჩართვა') : L('Mute', 'ხმის გამორთვა')}
        onClick={() => { setSound({ muted: !sound.muted }); sfx('switch'); }}
      >
        {sound.muted ? <VolumeX /> : <Volume2 />}
      </IconButton>
      <IconButton label={L('Volume settings', 'ხმის პარამეტრები')} className="sc-more" popoverTarget={id}><ChevronDown /></IconButton>
      <div
        id={id} popover="auto" role="group" aria-label={L('Sound', 'ხმა')} className={`sc-panel m-steel ${on ? 'on' : ''}`}
        style={{ '--w': `${WIDTH}px` } as CSSProperties} onBeforeToggle={(e) => { if (e.newState === 'open') place(e.currentTarget); }}
      >
        <div className="sc-dial">
          <svg viewBox="0 0 120 60" aria-hidden="true">
            <path className="arc" d={`M${mark(0, 48)}A48 48 0 0 1 ${mark(0.8, 48)}`} />
            <path className="arc hot" d={`M${mark(0.8, 48)}A48 48 0 0 1 ${mark(1, 48)}`} />
            {Array.from({ length: 11 }, (_, i) => <path key={i} className={`tick ${i > 7 ? 'hot' : ''}`} d={`M${mark(i / 10, 48)}L${mark(i / 10, i % 5 ? 52 : 55)}`} />)}
            <g className="needle" style={{ rotate: `${on ? sound.master * 104 - 52 : -56}deg` }}><path d="M60 74V20" /></g>
          </svg>
        </div>
        <Switch on={!sound.muted} label={L('Sound', 'ხმა')} onChange={(v) => { setSound({ muted: !v }); }} />
        <div className="sc-now m-glass">
          <i className={playing ? 'on' : ''} aria-hidden="true"><i /><i /><i /><i /></i>
          <span>{!playing ? L('Silence', 'სიჩუმე') : tense ? L('Postscriptum remix', 'პოსტსკრიპტუმი, რემიქსი') : L('Weather forecast', 'ამინდის პროგნოზი')}</span>
        </div>
        {sliders.map(({ key, label }) => (
          <div
            key={key} className="sc-row"
            onPointerUp={() => { if (key !== 'music') sfx('buy'); }} // hear the new level
          >
            <span>{label}</span>
            <Range label={label} value={Math.round(sound[key] * 100)} max={100} step={5} onChange={(v) => setSound({ [key]: v / 100, muted: false })} />
            <span className="num">{Math.round(sound[key] * 100)}</span>
          </div>
        ))}
      </div>
    </span>
  );
}
