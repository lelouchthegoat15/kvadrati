// Shared building blocks. Styles live in styles.css under .ui-*.
import { X } from 'lucide-react';
import { useEffect, useState, type ButtonHTMLAttributes, type CSSProperties, type ReactNode } from 'react';
import { PLAYER_COLORS, type ColorId, type ImageRef, type TokenId } from '../../../shared/types.ts';
import { Art } from '../art/index.tsx';
import { sfx } from '../audio.ts';
import { useL, useName, useStore } from '../store.ts';
import { Badge } from './Badge.tsx';

export { Badge };

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  kind?: 'lamp' | 'dark' | 'ghost' | 'danger' | 'ok';
  size?: 'small' | 'big';
};
export function Button({ kind = 'lamp', size, className = '', onClick, ...rest }: BtnProps) {
  return (
    <button
      type="button"
      className={`ui-btn ${kind} ${size ?? ''} ${className}`}
      onClick={(e) => { sfx('click'); onClick?.(e); }}
      {...rest}
    />
  );
}

/** Icon-only button; `label` is the tooltip and the accessible name. */
export function IconButton({ label, on, className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; on?: boolean }) {
  return <button type="button" title={label} aria-label={label} className={`ui-icon-btn ${on ? 'on' : ''} ${className}`} {...rest} />;
}

export function Switch({ on, onChange, label, disabled }: { on: boolean; onChange: (on: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} className="ui-switch"
      onClick={() => { sfx('switch'); onChange(!on); }}
    />
  );
}

export function Select<V extends string | number>({ value, options, onChange, label, disabled, small }: {
  value: V; options: { value: V; label: string }[]; onChange: (value: V) => void; label: string; disabled?: boolean; small?: boolean;
}) {
  return (
    <select
      className={`ui-select ${small ? 'small' : ''}`} aria-label={label} value={value} disabled={disabled}
      onChange={(e) => onChange(options[e.target.selectedIndex].value)}
    >
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}

export function Range({ value, max, min = 0, step = 1, onChange, label }: {
  value: number; min?: number; max: number; step?: number; onChange: (value: number) => void; label: string;
}) {
  const fill = max > min ? ((value - min) / (max - min)) * 100 : 0;
  return (
    <input
      type="range" className="ui-range" aria-label={label} min={min} max={max} step={step} value={value}
      style={{ '--fill': `${fill}%` } as CSSProperties} onChange={(e) => onChange(Number(e.target.value))}
    />
  );
}

/** Dialog. `paper` = light concrete (documents, deals); otherwise sky. */
export function Modal({ title, onClose, paper, width, className = '', children }: {
  title?: ReactNode; onClose: () => void; paper?: boolean; width?: number; className?: string; children: ReactNode;
}) {
  const L = useL();
  const [born] = useState(() => performance.now()); // the second half of a double click must not close it again
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="ui-veil" onMouseDown={(e) => e.target === e.currentTarget && performance.now() - born > 500 && onClose()}>
      <div
        role="dialog" aria-modal="true" className={`ui-modal ${paper ? 'paper on-paper' : ''} ${className}`}
        style={{ '--w': `${width ?? 560}px` } as CSSProperties}
      >
        <IconButton label={L('Close', 'დახურვა')} className="ui-close" onClick={onClose}><X /></IconButton>
        {title && <h2>{title}</h2>}
        {children}
      </div>
    </div>
  );
}

/** Any ImageRef: flag, built-in art, uploaded picture or emoji. Fills the given size. */
export function Img({ image, size, className = '' }: { image: ImageRef; size?: number | string; className?: string }) {
  const style: CSSProperties = size ? { width: size, height: size } : {};
  if (image.type === 'art') return <span className={`ui-img ${className}`} style={style}><Art id={image.id} /></span>;
  if (image.type === 'emoji') {
    return <span className={`ui-img emoji ${className}`} style={{ ...style, ...(typeof size === 'number' && { fontSize: size * 0.8 }) }}>{image.char}</span>;
  }
  return <img className={`ui-img ${className}`} style={style} src={image.type === 'flag' ? `/flags/${image.code}.svg` : image.data} alt="" draggable={false} />;
}

/** Piece + name of a seated player, by id. */
export function Who({ id, size = 20 }: { id: string; size?: number }) {
  const N = useName();
  const seat = useStore((s) => s.room?.game?.players[id] ?? s.room?.seats.find((x) => x.id === id));
  if (!seat) return null;
  return <span className="ui-who"><Badge token={seat.token} color={seat.color} size={size} /><b>{N(seat)}</b></span>;
}
