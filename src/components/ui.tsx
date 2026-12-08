import { useEffect, useState, type ReactNode } from 'react';
import type React from 'react';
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

type ToastAction = { label: string; run: () => void };
let pushToast: ((m: string, a?: ToastAction) => void) | null = null;
export const toast = (m: string, action?: ToastAction) => pushToast?.(m, action);

export function ToastHost() {
  const [msg, setMsg] = useState<{ m: string; a?: ToastAction } | null>(null);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    pushToast = (m, a) => { setMsg({ m, a }); clearTimeout(t); t = setTimeout(() => setMsg(null), a ? 5000 : 2200); };
    return () => { pushToast = null; };
  }, []);
  if (!msg) return null;
  return (
    <div className="toast" role="status">
      <span className="ellipsis">{msg.m}</span>
      {msg.a && <button className="toast-action" onClick={() => { msg.a!.run(); setMsg(null); }}>{msg.a.label}</button>}
    </div>
  );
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


const toText = (n: number | undefined) => (n == null || Number.isNaN(n) ? '' : String(n).replace('.', ','));
const parseNum = (s: string) => {
  const n = parseFloat(s.replace(',', '.'));
  return Number.isFinite(n) ? n : undefined;
};

/**
 * Zahlenfeld, das leer sein darf und Komma akzeptiert (deutsche iPhone-Tastatur).
 * Bewusst type="text" + inputMode, weil type="number" in Safari mit Komma und
 * führenden Nullen Probleme macht.
 */
export function NumInput({ value, onChange, decimal = true, className = 'input', ...rest }: {
  value: number | undefined;
  onChange: (v: number | undefined) => void;
  decimal?: boolean;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'>) {
  const [text, setText] = useState(toText(value));
  useEffect(() => {
    // Nur übernehmen, wenn sich der Wert von außen geändert hat
    if ((parseNum(text) ?? 0) !== (value ?? 0)) setText(toText(value));
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <input
      {...rest}
      className={className}
      type="text"
      inputMode={decimal ? 'decimal' : 'numeric'}
      enterKeyHint="done"
      value={text}
      onFocus={(e) => { e.target.select(); rest.onFocus?.(e); }}
      onChange={(e) => {
        const raw = e.target.value.replace(decimal ? /[^\d.,]/g : /\D/g, '');
        setText(raw);
        onChange(parseNum(raw));
      }}
    />
  );
}
