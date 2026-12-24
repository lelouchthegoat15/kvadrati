import { Link, QrCode, ScrollText, Share2 } from 'lucide-react';
import qrcode from 'qrcode-generator';
import { useId, useState } from 'react';
import { openModal, toast, useL, useStore } from '../store.ts';
import { Bulbs } from '../ui/Bulbs.tsx';
import { Button, IconButton } from '../ui/index.tsx';
import './lobby.css';

export async function copy(text: string) {
  // navigator.clipboard is missing on plain http, i.e. when friends play over the home network.
  if (navigator.clipboard) {
    await navigator.clipboard.writeText(text);
  } else {
    const field = document.createElement('textarea');
    field.value = text;
    field.style.cssText = 'position:fixed;opacity:0';
    document.body.append(field);
    field.select();
    document.execCommand('copy');
    field.remove();
  }
  toast('Copied', 'დაკოპირდა');
}

function Qr({ text }: { text: string }) {
  const qr = qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
  return <svg viewBox={`-2 -2 ${n + 4} ${n + 4}`} shapeRendering="crispEdges"><path d={d} fill="#000" /></svg>;
}

/** How friends get in: the code of the room, its link, and the link as a QR code. The same in the lobby and in the game. */
export function SharePanel() {
  const L = useL();
  const code = useStore((s) => s.room!.code);
  const lobby = useStore((s) => s.room!.phase === 'lobby');
  const [copied, setCopied] = useState(0);
  const qr = useId();
  const link = `${location.origin}/${code}`;
  const take = (text: string) => { void copy(text); setCopied(copied + 1); };
  return (
    <section className={`lb-share m-steel ${lobby ? '' : 'slim'}`}>
      <div>
        {lobby && <h3>{L('Send your friends ', 'გაუგზავნე მეგობრებს ')}<span>{L('the code or the link', 'კოდი ან ბმული')}</span></h3>}
        <button type="button" className="lb-screen m-glass" title={L('Copy the code', 'კოდის კოპირება')} aria-label={L(`Copy the code ${code}`, `კოდის კოპირება: ${code}`)} onClick={() => take(code)}>
          <Bulbs key={copied} className={copied ? 'blink' : ''} text={code} height={18} />
        </button>
        <Button kind="dark" size="small" className="lb-link" title={L('Copy link', 'ბმულის კოპირება')} onClick={() => take(link)}><Link /><span>{L('Copy link', 'ბმულის კოპირება')}</span></Button>
        {'share' in navigator && (
          <IconButton className="lb-send" label={L('Share', 'გაზიარება')} onClick={() => navigator.share({ title: 'Kvadrati', url: link }).catch(() => {})}><Share2 /></IconButton>
        )}
        <IconButton label={L('QR code', 'QR კოდი')} popoverTarget={qr}><QrCode /></IconButton>
        {!lobby && <Button kind="dark" size="small" className="lb-rules" onClick={() => openModal({ kind: 'settings' })}><ScrollText />{L('Rules', 'წესები')}</Button>}
      </div>
      <div id={qr} popover="auto" className="lb-qr m-paper" onClick={(e) => e.currentTarget.hidePopover()}>
        <b>{L('Point a phone at it', 'დაასკანერე ტელეფონით')}</b>
        <Qr text={link} />
        <p>{link.replace(/^https?:\/\//, '')}</p>
      </div>
    </section>
  );
}
