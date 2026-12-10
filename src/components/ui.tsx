import { useEffect, useState, type ReactNode } from 'react';
import type React from 'react';
import { X } from 'lucide-react';

export function Bar({ value, max, color }: { value: number; max: number; color?: string }) {
  const pct = Math.min(100, max > 0 ? (value / max) * 100 : 0);
  return <div className="bar"><i style={{ width: `${pct}%`, background: color }} /></div>;
}

export function Sheet({ open, onClose, title, children, headerExtra }: { open: boolean; onClose: () => void; title: string; children: ReactNode; headerExtra?: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onKey); };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <>
      <div className="sheet-backdrop" onClick={onClose} />
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title}>
        <div className="sheet-head">
          <div className="sheet-grip" />
          <div className="row between">
            <h2>{title}</h2>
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

export function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: [T, ReactNode, string?][]; onChange: (v: T) => void; label?: string }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map(([v, l, aria]) => (
        <button key={v} className={v === value ? 'on' : ''} aria-pressed={v === value} aria-label={aria} onClick={() => onChange(v)}>{l}</button>
      ))}
    </div>
  );
}

export const fmt = (n: number) => Math.round(n).toLocaleString('de-DE');

/** „1 Favorit“, „3 Favoriten“ */
export const plural = (n: number, one: string, many: string) => `${fmt(n)} ${n === 1 ? one : many}`;

/** Milliliter als Liter: 0 → „0“, 250 → „0,25“, 1500 → „1,5“ */
export const liters = (ml: number) => (ml / 1000).toLocaleString('de-DE', { maximumFractionDigits: 2 });

/** Schalter im iOS-Stil. Darunter steckt ein echtes Kontrollkästchen (Screenreader, Tastatur). */
export function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; hint?: ReactNode }) {
  return (
    <label className="toggle-row">
      <span className="grow">
        <span className="tl">{label}</span>
        {hint && <span className="th">{hint}</span>}
      </span>
      <input type="checkbox" role="switch" className="switch-input" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="switch" aria-hidden="true" />
    </label>
  );
}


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
