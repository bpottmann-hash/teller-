import { useSyncExternalStore } from 'react';
import type { AppState, DayExtras, DiaryEntry, Profile } from './types';

/**
 * Lokaler Speicher (localStorage). Bewusst simpel gehalten, damit später
 * Supabase als Sync-Schicht dazukommen kann, ohne die Screens anzufassen.
 */
const KEY = 'teller:v1';

const empty: AppState = { version: 1, profile: null, entries: [], weights: [], extras: {}, favorites: [] };

function load(): AppState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return empty;
    return { ...empty, ...JSON.parse(raw) };
  } catch {
    return empty;
  }
}

let state: AppState = load();
const listeners = new Set<() => void>();

function set(next: AppState) {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* Speicher voll oder nicht verfügbar – App läuft trotzdem weiter */
  }
  listeners.forEach((l) => l());
}

export function useAppState(): AppState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
}

export const todayISO = (d = new Date()) => {
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return z.toISOString().slice(0, 10);
};

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

export const actions = {
  saveProfile(profile: Profile) {
    const weights = state.weights.some((w) => w.date === todayISO())
      ? state.weights.map((w) => (w.date === todayISO() ? { ...w, kg: profile.weightKg } : w))
      : [...state.weights, { date: todayISO(), kg: profile.weightKg }];
    set({ ...state, profile, weights });
  },
  addEntry(e: Omit<DiaryEntry, 'id' | 'createdAt'>) {
    set({ ...state, entries: [...state.entries, { ...e, id: uid(), createdAt: Date.now() }] });
  },
  removeEntry(id: string) {
    set({ ...state, entries: state.entries.filter((e) => e.id !== id) });
  },
  logWeight(date: string, kg: number) {
    const weights = [...state.weights.filter((w) => w.date !== date), { date, kg }].sort((a, b) => a.date.localeCompare(b.date));
    const profile = state.profile && date >= (weights.at(-1)?.date ?? '') ? { ...state.profile, weightKg: kg } : state.profile;
    set({ ...state, weights, profile });
  },
  setExtras(date: string, patch: Partial<DayExtras>) {
    const cur = state.extras[date] ?? { waterMl: 0 };
    set({ ...state, extras: { ...state.extras, [date]: { ...cur, ...patch } } });
  },
  toggleFavorite(id: string) {
    const f = state.favorites.includes(id) ? state.favorites.filter((x) => x !== id) : [...state.favorites, id];
    set({ ...state, favorites: f });
  },
  exportJSON(): string {
    return JSON.stringify(state, null, 2);
  },
  importJSON(json: string) {
    const parsed = JSON.parse(json);
    if (parsed?.version !== 1) throw new Error('Unbekanntes Format');
    set({ ...empty, ...parsed });
  },
  reset() {
    set(empty);
  },
};
