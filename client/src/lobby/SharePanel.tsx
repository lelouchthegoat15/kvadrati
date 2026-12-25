import { Link, ScrollText, Share2 } from 'lucide-react';
import { useState } from 'react';
import { openModal, toast, useL, useStore } from '../store.ts';
import { Bulbs } from '../ui/Bulbs.tsx';
import { IconButton } from '../ui/index.tsx';
import './lobby.css';

export async function copy(text: string) {
  // This way it is done before the click is over: the click may also be on a link that leads away from here.
  // It works on plain http too, i.e. when friends play over the home network. There navigator.clipboard is missing.
  const before = document.activeElement as HTMLElement | null;
  const field = document.createElement('textarea');
  field.value = text;
  field.style.cssText = 'position:fixed;opacity:0';
  document.body.append(field);
  field.select();
  const done = document.execCommand('copy');
  field.remove();
  before?.focus({ preventScroll: true });
  if (!done) await navigator.clipboard.writeText(text);
  toast('Copied', 'დაკოპირდა');
}

/** How friends get in: the code of the room and its link. In the game also the rules of the room. */
export function SharePanel() {
  const L = useL();
  const code = useStore((s) => s.room!.code);
  const lobby = useStore((s) => s.room!.phase === 'lobby');
  const [copied, setCopied] = useState(0);
  const link = `${location.origin}/${code}`;
  const take = (text: string) => { void copy(text); setCopied(copied + 1); };
  return (
    <section className="lb-share m-steel">
      {lobby && <h3>{L('Invite your friends', 'მოიწვიე მეგობრები')}</h3>}
      <button type="button" className="lb-screen m-glass" title={L('Copy the code', 'კოდის კოპირება')} aria-label={L(`Copy the code ${code}`, `კოდის კოპირება: ${code}`)} onClick={() => take(code)}>
        <Bulbs key={copied} className={copied ? 'blink' : ''} text={code} height={18} />
      </button>
      <IconButton className="lb-copy" label={L('Copy link', 'ბმულის კოპირება')} onClick={() => take(link)}><Link /></IconButton>
      {'share' in navigator && (
        <IconButton className="lb-send" label={L('Share', 'გაზიარება')} onClick={() => navigator.share({ title: 'Kvadrati', url: link }).catch(() => {})}><Share2 /></IconButton>
      )}
      {!lobby && <IconButton label={L('Room rules', 'ოთახის წესები')} onClick={() => openModal({ kind: 'settings' })}><ScrollText /></IconButton>}
    </section>
  );
}
