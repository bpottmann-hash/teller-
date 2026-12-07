import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js';
import { useSyncExternalStore } from 'react';
import { cloudEnabled, SUPABASE_ANON_KEY, SUPABASE_URL } from '../config';
import { mergeStates } from './merge';
import { getState, normalize, onUserChange, setState, todayISO } from './store';

/**
 * Login + Sync mit Supabase. Ohne Konfiguration (config.ts leer) passiert hier nichts.
 * Strategie: lokaler Stand und Server-Stand werden zusammengeführt (lib/merge.ts),
 * dann wird das Ergebnis lokal gespeichert und hochgeladen.
 */
export const supabase: SupabaseClient | null = cloudEnabled
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'teller:auth' } })
  : null;

type SyncStatus = { session: Session | null; status: 'aus' | 'bereit' | 'synchronisiert …' | 'fehler'; lastSync: number | null; error?: string };
let status: SyncStatus = { session: null, status: cloudEnabled ? 'bereit' : 'aus', lastSync: null };
const subs = new Set<() => void>();
const setStatus = (p: Partial<SyncStatus>) => { status = { ...status, ...p }; subs.forEach((s) => s()); };

export function useSync(): SyncStatus {
  return useSyncExternalStore((l) => { subs.add(l); return () => subs.delete(l); }, () => status);
}

let running: Promise<void> | null = null;

export function syncNow(): Promise<void> {
  if (!supabase || !status.session) return Promise.resolve();
  if (running) return running;
  running = (async () => {
    const userId = status.session!.user.id;
    setStatus({ status: 'synchronisiert …' });
    try {
      // 1) App-Daten zusammenführen
      const { data, error } = await supabase.from('app_state').select('state').eq('user_id', userId).maybeSingle();
      if (error) throw error;
      let merged = data?.state ? mergeStates(getState(), normalize(data.state)) : getState();

      // 2) Apple-Health-Werte der letzten 60 Tage übernehmen
      const since = new Date();
      since.setDate(since.getDate() - 60);
      const { data: health, error: hErr } = await supabase.from('health_days').select('day, steps, active_kcal').gte('day', todayISO(since));
      if (hErr) throw hErr;
      if (health?.length) {
        const extras = { ...merged.extras };
        for (const h of health) {
          const cur = extras[h.day] ?? { waterMl: 0 };
          if (cur.fromHealth && cur.steps === h.steps && cur.activeKcal === h.active_kcal) continue;
          extras[h.day] = { ...cur, steps: h.steps ?? cur.steps, activeKcal: h.active_kcal ?? cur.activeKcal, fromHealth: true, t: Date.now() };
        }
        merged = { ...merged, extras };
      }

      setState(merged, 'sync');
      const { error: upErr } = await supabase.from('app_state').upsert({ user_id: userId, state: merged, updated_at: new Date().toISOString() });
      if (upErr) throw upErr;
      setStatus({ status: 'bereit', lastSync: Date.now(), error: undefined });
    } catch (e) {
      setStatus({ status: 'fehler', error: e instanceof Error ? e.message : String(e) });
    } finally {
      running = null;
    }
  })();
  return running;
}

let debounce: ReturnType<typeof setTimeout> | undefined;

/** Einmal beim App-Start aufrufen. */
export function initSync() {
  if (!supabase) return;
  supabase.auth.getSession().then(({ data }) => {
    setStatus({ session: data.session });
    if (data.session) syncNow();
  });
  supabase.auth.onAuthStateChange((event, session) => {
    setStatus({ session });
    if (event === 'SIGNED_IN') syncNow();
  });
  onUserChange(() => {
    clearTimeout(debounce);
    debounce = setTimeout(syncNow, 2500);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') syncNow();
  });
}

export async function signIn(email: string, password: string) {
  const { error } = await supabase!.auth.signInWithPassword({ email, password });
  if (error) throw new Error(translate(error.message));
}

export async function signUp(email: string, password: string) {
  const { data, error } = await supabase!.auth.signUp({ email, password });
  if (error) throw new Error(translate(error.message));
  if (!data.session) throw new Error('Bitte bestätige zuerst die E-Mail (oder schalte „Confirm email" in Supabase aus).');
}

export async function signOut() {
  await syncNow();
  await supabase!.auth.signOut();
}

const randomToken = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');

/** Persönlicher Schlüssel für den Kurzbefehl (wird beim ersten Mal angelegt). */
export async function getHealthToken(renew = false): Promise<string> {
  const userId = status.session!.user.id;
  if (renew) {
    const token = randomToken();
    const { error } = await supabase!.from('health_tokens').upsert({ user_id: userId, token });
    if (error) throw error;
    return token;
  }
  const { data, error } = await supabase!.from('health_tokens').select('token').eq('user_id', userId).maybeSingle();
  if (error) throw error;
  if (data?.token) return data.token;
  const { data: created, error: insErr } = await supabase!.from('health_tokens').insert({ user_id: userId }).select('token').single();
  if (insErr) throw insErr;
  return created.token;
}

function translate(msg: string) {
  if (/invalid login/i.test(msg)) return 'E-Mail oder Passwort falsch.';
  if (/already registered/i.test(msg)) return 'Diese E-Mail ist schon registriert – bitte anmelden.';
  if (/at least 6/i.test(msg)) return 'Das Passwort braucht mindestens 6 Zeichen.';
  if (/valid email|invalid format/i.test(msg)) return 'Bitte eine gültige E-Mail-Adresse eingeben.';
  return msg;
}
