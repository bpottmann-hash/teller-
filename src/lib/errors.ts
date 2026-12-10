import { APP_VERSION } from '../config';
import { currentSession, peekSupabase } from './sync';

/**
 * Fehlerprotokoll: Abstürze und unbehandelte Fehler landen (nur mit Konto) in der
 * Supabase-Tabelle `client_errors` – so sieht Ben Probleme, bevor jemand sie meldet.
 * Höchstens 5 Meldungen pro Sitzung, gleiche Meldungen nur einmal, keine Inhalte aus dem Tagebuch.
 */
const MAX = 5;
const seen = new Set<string>();
let sent = 0;

const IGNORE = [/ResizeObserver loop/i, /^Script error\.?$/i, /AbortError/i, /Load failed/i, /Failed to fetch/i, /NetworkError/i, /The operation was aborted/i];

export function reportError(message: string, stack?: string) {
  const msg = (message || '').trim();
  if (!msg || IGNORE.some((r) => r.test(msg))) return;
  const key = msg.slice(0, 160);
  if (seen.has(key) || sent >= MAX) return;
  seen.add(key);
  const sb = peekSupabase();
  if (!sb || !currentSession()) return;
  sent++;
  sb.from('client_errors').insert({
    message: msg.slice(0, 500),
    stack: stack?.slice(0, 2000) ?? null,
    url: `${location.pathname}${location.hash}`.slice(0, 300),
    ua: navigator.userAgent.slice(0, 300),
    version: APP_VERSION,
  }).then(() => {}, () => {}); // Tabelle fehlt (Migration v0.9 noch nicht ausgeführt) → still ignorieren
}

export function initErrorLog() {
  window.addEventListener('error', (e) => reportError(e.message, e.error?.stack));
  window.addEventListener('unhandledrejection', (e) => {
    const r = e.reason;
    reportError(r instanceof Error ? r.message : String(r ?? ''), r instanceof Error ? r.stack : undefined);
  });
}
