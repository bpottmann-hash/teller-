import type { Session, SupabaseClient } from '@supabase/supabase-js';
import { useSyncExternalStore } from 'react';
import { cloudEnabled, SUPABASE_ANON_KEY, SUPABASE_URL } from '../config';
import { mergeStates } from './merge';
import { getState, normalize, onUserChange, setState, todayISO } from './store';
import type { AppState } from './types';

/**
 * Login + Sync mit Supabase. Ohne Konfiguration (config.ts leer) passiert hier nichts.
 * Strategie: lokaler Stand und Server-Stand werden zusammengeführt (lib/merge.ts),
 * dann wird das Ergebnis lokal gespeichert und hochgeladen.
 *
 * Sparsam: Die Supabase-Bibliothek wird erst geladen, wenn sie gebraucht wird
 * (gespeicherte Anmeldung oder Login). Beim Abgleich wird zuerst nur der Zeitstempel
 * geholt – der komplette Datenstand kommt nur, wenn ein anderes Gerät etwas geändert hat,
 * und hochgeladen wird nur, wenn sich hier etwas geändert hat.
 */
const AUTH_KEY = 'teller:auth';

let clientPromise: Promise<SupabaseClient> | null = null;
let client: SupabaseClient | null = null;

/** Supabase-Client (lädt die Bibliothek beim ersten Aufruf nach). */
export function getSupabase(): Promise<SupabaseClient | null> {
  if (!cloudEnabled) return Promise.resolve(null);
  if (!clientPromise) {
    clientPromise = import('@supabase/supabase-js').then(({ createClient }) => {
      const c = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true, storageKey: AUTH_KEY } });
      client = c;
      wire(c);
      return c;
    });
  }
  return clientPromise;
}
/** Client nur, wenn er schon geladen ist (z. B. fürs Fehlerprotokoll). */
export const peekSupabase = () => client;

type SyncStatus = {
  session: Session | null;
  status: 'aus' | 'bereit' | 'synchronisiert …' | 'fehler';
  lastSync: number | null;
  error?: string;
  /** gespeicherte Anmeldung wird gerade geladen */
  loading: boolean;
};
const storedSession = () => { try { return Boolean(localStorage.getItem(AUTH_KEY)); } catch { return false; } };
let status: SyncStatus = { session: null, status: cloudEnabled ? 'bereit' : 'aus', lastSync: null, loading: cloudEnabled && storedSession() };
const subs = new Set<() => void>();
const setStatus = (p: Partial<SyncStatus>) => { status = { ...status, ...p }; subs.forEach((s) => s()); };

export function useSync(): SyncStatus {
  return useSyncExternalStore((l) => { subs.add(l); return () => subs.delete(l); }, () => status);
}
export const currentSession = () => status.session;

// ── Was liegt (vermutlich) auf dem Server? ──
type Meta = { serverAt?: string; sig?: string };
const metaKey = (uid: string) => `teller:syncMeta:${uid}`;
const readMeta = (uid: string): Meta => { try { return JSON.parse(localStorage.getItem(metaKey(uid)) ?? '{}'); } catch { return {}; } };
const writeMeta = (uid: string, m: Meta) => { try { localStorage.setItem(metaKey(uid), JSON.stringify(m)); } catch { /* egal */ } };

/** JSON mit sortierten Schlüsseln (die Datenbank sortiert Schlüssel in JSONB um). */
function canonical(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canonical).join(',')}]`;
  if (v && typeof v === 'object') {
    return `{${Object.keys(v as object).sort().filter((k) => (v as Record<string, unknown>)[k] !== undefined)
      .map((k) => `${JSON.stringify(k)}:${canonical((v as Record<string, unknown>)[k])}`).join(',')}}`;
  }
  return JSON.stringify(v) ?? 'null';
}
/** kurzer Fingerabdruck (FNV-1a) */
export function signature(s: AppState): string {
  const str = canonical(s);
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return `${(h >>> 0).toString(36)}-${str.length}`;
}

let running: Promise<void> | null = null;
let again = false;

export function syncNow(): Promise<void> {
  if (!status.session) return Promise.resolve();
  if (running) { again = true; return running; }
  running = (async () => {
    const sb = await getSupabase();
    if (!sb || !status.session) return;
    const userId = status.session.user.id;
    setStatus({ status: 'synchronisiert …' });
    try {
      const meta = readMeta(userId);
      // 1) Hat ein anderes Gerät etwas geändert? Erst nur den Zeitstempel holen.
      const { data: head, error } = await sb.from('app_state').select('updated_at').eq('user_id', userId).maybeSingle();
      if (error) throw error;
      let remote: AppState | null = null;
      let serverSig = meta.sig;
      if (head && head.updated_at !== meta.serverAt) {
        const { data, error: e2 } = await sb.from('app_state').select('state, updated_at').eq('user_id', userId).maybeSingle();
        if (e2) throw e2;
        if (data?.state) {
          remote = normalize(data.state);
          serverSig = signature(remote);
        }
      }

      // 2) Apple-Health-Werte der letzten 60 Tage
      const health = await fetchHealth(sb);

      // Zusammenführen ohne await dazwischen – so geht keine gleichzeitige Eingabe verloren
      let merged = remote ? mergeStates(getState(), remote) : getState();
      merged = applyHealth(merged, health);
      setState(merged, 'sync');

      // 3) Hochladen – nur wenn sich gegenüber dem Server-Stand etwas geändert hat
      const sig = signature(merged);
      if (!head || sig !== serverSig) {
        const { data: up, error: upErr } = await sb.from('app_state')
          .upsert({ user_id: userId, state: merged, updated_at: new Date().toISOString() })
          .select('updated_at').single();
        if (upErr) throw upErr;
        writeMeta(userId, { serverAt: up?.updated_at, sig });
      } else {
        writeMeta(userId, { serverAt: head.updated_at, sig });
      }
      setStatus({ status: 'bereit', lastSync: Date.now(), error: undefined });
    } catch (e) {
      setStatus({ status: 'fehler', error: e instanceof Error ? e.message : String(e) });
    }
  })().finally(() => {
    running = null;
    if (again) { again = false; syncNow(); }
  });
  return running;
}

type HealthRow = { day: string; steps: number | null; active_kcal: number | null; weight_kg?: number | null };

async function fetchHealth(sb: SupabaseClient): Promise<HealthRow[]> {
  const since = new Date();
  since.setDate(since.getDate() - 60);
  // select('*'): funktioniert vor und nach dem Datenbank-Update (Spalte weight_kg kam in v0.7)
  const { data, error } = await sb.from('health_days').select('*').gte('day', todayISO(since));
  if (error) throw error;
  return (data ?? []) as HealthRow[];
}

function applyHealth(merged: AppState, health: HealthRow[]): AppState {
  if (!health.length) return merged;
  const extras = { ...merged.extras };
  let extrasChanged = false;
  for (const h of health) {
    const cur = extras[h.day] ?? { waterMl: 0 };
    if (cur.fromHealth && cur.steps === (h.steps ?? cur.steps) && cur.activeKcal === (h.active_kcal ?? cur.activeKcal)) continue;
    extras[h.day] = { ...cur, steps: h.steps ?? cur.steps, activeKcal: h.active_kcal ?? cur.activeKcal, fromHealth: true, t: Date.now() };
    extrasChanged = true;
  }
  if (extrasChanged) merged = { ...merged, extras };

  // Gewicht aus Apple Health – manuell eingetragene Werte am selben Tag haben Vorrang
  const weights = [...merged.weights];
  let changed = false;
  for (const h of health) {
    if (h.weight_kg == null) continue;
    const kg = Number(h.weight_kg);
    const i = weights.findIndex((w) => w.date === h.day);
    if (i === -1) { weights.push({ date: h.day, kg, t: Date.now(), fromHealth: true }); changed = true; }
    else if (weights[i].fromHealth && weights[i].kg !== kg) { weights[i] = { ...weights[i], kg, t: Date.now() }; changed = true; }
  }
  if (changed) {
    weights.sort((a, b) => a.date.localeCompare(b.date));
    const latest = weights.at(-1)!;
    const profile = merged.profile ? { ...merged.profile, weightKg: latest.kg } : merged.profile;
    merged = { ...merged, weights, profile, profileUpdatedAt: Date.now() };
  }
  return merged;
}

function wire(c: SupabaseClient) {
  c.auth.getSession().then(({ data }) => {
    setStatus({ session: data.session, loading: false });
    if (data.session) syncNow();
  }).catch(() => setStatus({ loading: false }));
  c.auth.onAuthStateChange((event, session) => {
    setStatus({ session, loading: false });
    if (event === 'SIGNED_IN') syncNow();
  });
}

let debounce: ReturnType<typeof setTimeout> | undefined;

/** Einmal beim App-Start aufrufen. */
export function initSync() {
  if (!cloudEnabled) return;
  // Mit gespeicherter Anmeldung: Bibliothek laden, sobald der Start-Bildschirm steht
  if (storedSession()) {
    const go = () => { getSupabase(); };
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
    if (w.requestIdleCallback) w.requestIdleCallback(go, { timeout: 1200 }); else setTimeout(go, 200);
  }
  onUserChange(() => {
    clearTimeout(debounce);
    debounce = setTimeout(syncNow, 2500);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') syncNow();
  });
}

export async function signIn(email: string, password: string) {
  const sb = (await getSupabase())!;
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) throw new Error(translate(error.message));
}

export async function signUp(email: string, password: string) {
  const sb = (await getSupabase())!;
  const { data, error } = await sb.auth.signUp({ email, password });
  if (error) throw new Error(translate(error.message));
  if (!data.session) throw new Error('Bitte bestätige zuerst die E-Mail (oder schalte „Confirm email" in Supabase aus).');
}

export async function signOut() {
  await syncNow();
  const sb = (await getSupabase())!;
  await sb.auth.signOut();
}

const randomToken = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');

async function sha256Hex(text: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}

const tokenKey = () => `teller:healthToken:${status.session?.user.id ?? ''}`;

/** Token, der auf diesem Gerät erzeugt wurde (der Server kennt nur noch den Hash). */
export function cachedHealthToken(): string | null {
  try { return localStorage.getItem(tokenKey()); } catch { return null; }
}

/** Gibt es für das Konto schon einen Token (z. B. im Kurzbefehl)? */
export async function hasHealthToken(): Promise<boolean> {
  const sb = (await getSupabase())!;
  const { data, error } = await sb.from('health_tokens').select('user_id').eq('user_id', status.session!.user.id).maybeSingle();
  if (error) throw error;
  return Boolean(data);
}

/** Neuen Token erzeugen. Gespeichert wird nur der SHA-256-Hash; der Klartext bleibt auf diesem Gerät. */
export async function createHealthToken(): Promise<string> {
  const sb = (await getSupabase())!;
  const token = randomToken();
  const { error } = await sb.from('health_tokens').upsert({ user_id: status.session!.user.id, token_hash: await sha256Hex(token) });
  if (error) throw error;
  try { localStorage.setItem(tokenKey(), token); } catch { /* egal */ }
  return token;
}

/** Konto und alle Daten auf dem Server löschen, danach lokal abmelden. */
export async function deleteAccount() {
  const sb = (await getSupabase())!;
  const uid = status.session?.user.id;
  // Eigene Rezeptfotos zuerst über die Storage-Schnittstelle entfernen (per SQL ist das nicht erlaubt)
  if (uid) {
    try {
      const { data: files } = await sb.storage.from('recipe-photos').list(uid, { limit: 1000 });
      if (files?.length) await sb.storage.from('recipe-photos').remove(files.map((f) => `${uid}/${f.name}`));
    } catch { /* weiter – das Konto wird trotzdem gelöscht */ }
  }
  const { error } = await sb.rpc('delete_my_account');
  if (error) throw new Error(error.message);
  try {
    localStorage.removeItem(tokenKey());
    if (uid) localStorage.removeItem(metaKey(uid));
  } catch { /* egal */ }
  await sb.auth.signOut({ scope: 'local' });
}

function translate(msg: string) {
  if (/invalid login/i.test(msg)) return 'E-Mail oder Passwort falsch.';
  if (/already registered/i.test(msg)) return 'Diese E-Mail ist schon registriert – bitte anmelden.';
  if (/at least 6/i.test(msg)) return 'Das Passwort braucht mindestens 6 Zeichen.';
  if (/valid email|invalid format/i.test(msg)) return 'Bitte eine gültige E-Mail-Adresse eingeben.';
  if (/failed to fetch|network/i.test(msg)) return 'Keine Verbindung zum Server. Bist du online?';
  if (/signups not allowed|signup is disabled/i.test(msg)) return 'Neue Konten sind gerade geschlossen. Frag Ben nach einem Zugang.';
  return msg;
}
