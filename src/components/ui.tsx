import { useEffect, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';

export function Ring({ value, max, size = 150, stroke = 12, children }: { value: number; max: number; size?: number; stroke?: number; children?: ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.min(1, max > 0 ? value / max : 0);
  return (
    <div style={{ position: 'relative', width: size, height: size }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,.25)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#fff" strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - pct)} style={{ transition: 'stroke-dashoffset .6s ease' }} />
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', textAlign: 'center' }}>{children}</div>
    </div>
  );
}

export function Bar({ value, max, color }: { value: number; max: number; color?: string }) {
  const pct = Math.min(100, max > 0 ? (value / max) * 100 : 0);
  return <div className="bar"><i style={{ width: `${pct}%`, background: color }} /></div>;
}

export function Sheet({ open, onClose, title, children, headerExtra }: { open: boolean; onClose: () => void; title: string; children: ReactNode; headerExtra?: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [open]);
  if (!open) return null;
  return (
    <>
      <div className="sheet-backdrop" onClick={onClose} />
      <div className="sheet" role="dialog" aria-label={title}>
        <div className="sheet-head">
          <div className="sheet-grip" />
          <div className="row between">
            <h3 style={{ fontSize: 20, fontWeight: 800 }}>{title}</h3>
            <button className="icon-btn" onClick={onClose} aria-label="Schließen"><X size={18} /></button>
          </div>
          {headerExtra}
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </>
  );
}

let pushToast: ((m: string) => void) | null = null;
export const toast = (m: string) => pushToast?.(m);

export function ToastHost() {
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    pushToast = (m) => { setMsg(m); clearTimeout(t); t = setTimeout(() => setMsg(null), 2200); };
    return () => { pushToast = null; };
  }, []);
  return msg ? <div className="toast">{msg}</div> : null;
}

export function Seg<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="seg">
      {options.map(([v, l]) => (
        <button key={v} className={v === value ? 'on' : ''} onClick={() => onChange(v)}>{l}</button>
      ))}
    </div>
  );
}

export const fmt = (n: number) => Math.round(n).toLocaleString('de-DE');

export const RECIPE_BG: Record<string, string> = {
  fruehstueck: 'linear-gradient(135deg,#fff1d6,#ffe0b8)',
  hauptgericht: 'linear-gradient(135deg,#dff4e8,#c4ead6)',
  snack: 'linear-gradient(135deg,#fde4ec,#f9cfdd)',
};
