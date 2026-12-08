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
      // select('*'): funktioniert vor und nach dem Datenbank-Update (Spalte weight_kg kam in v0.7)
      const { data: health, error: hErr } = await supabase.from('health_days').select('*').gte('day', todayISO(since));
      if (hErr) throw hErr;
      if (health?.length) {
        const extras = { ...merged.extras };
        for (const h of health) {
          const cur = extras[h.day] ?? { waterMl: 0 };
          if (cur.fromHealth && cur.steps === h.steps && cur.activeKcal === h.active_kcal) continue;
          extras[h.day] = { ...cur, steps: h.steps ?? cur.steps, activeKcal: h.active_kcal ?? cur.activeKcal, fromHealth: true, t: Date.now() };
        }
        merged = { ...merged, extras };

        // Gewicht aus Apple Health – manuell eingetragene Werte am selben Tag haben Vorrang
        const weights = [...merged.weights];
        let changed = false;
        for (const h of health as { day: string; weight_kg?: number | null }[]) {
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
  const { data, error } = await supabase!.from('health_tokens').select('user_id').eq('user_id', status.session!.user.id).maybeSingle();
  if (error) throw error;
  return Boolean(data);
}

/** Neuen Token erzeugen. Gespeichert wird nur der SHA-256-Hash; der Klartext bleibt auf diesem Gerät. */
export async function createHealthToken(): Promise<string> {
  const token = randomToken();
  const { error } = await supabase!.from('health_tokens').upsert({ user_id: status.session!.user.id, token_hash: await sha256Hex(token) });
  if (error) throw error;
  try { localStorage.setItem(tokenKey(), token); } catch { /* egal */ }
  return token;
}

/** Konto und alle Daten auf dem Server löschen, danach lokal abmelden. */
export async function deleteAccount() {
  const { error } = await supabase!.rpc('delete_my_account');
  if (error) throw new Error(error.message);
  try { localStorage.removeItem(tokenKey()); } catch { /* egal */ }
  await supabase!.auth.signOut({ scope: 'local' });
}

function translate(msg: string) {
  if (/invalid login/i.test(msg)) return 'E-Mail oder Passwort falsch.';
  if (/already registered/i.test(msg)) return 'Diese E-Mail ist schon registriert – bitte anmelden.';
  if (/at least 6/i.test(msg)) return 'Das Passwort braucht mindestens 6 Zeichen.';
  if (/valid email|invalid format/i.test(msg)) return 'Bitte eine gültige E-Mail-Adresse eingeben.';
  return msg;
}
