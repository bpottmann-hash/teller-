import { useSyncExternalStore } from 'react';
import type { AppState, CustomFood, DayExtras, DiaryEntry, FavoriteFood, MealKey, Profile, Settings } from './types';

/**
 * Lokaler Speicher (localStorage). Die App funktioniert komplett offline;
 * ist man angemeldet, gleicht lib/sync.ts den Stand mit Supabase ab.
 */
const KEY = 'teller:v1';

export const emptyState = (): AppState => ({
  version: 1, profile: null, entries: [], weights: [], extras: {}, favorites: [], customFoods: [], foodFavorites: [], recipePhotos: {},
  settings: { activityBonus: true, adaptive: true, theme: 'system' }, deleted: [], profileUpdatedAt: 0, updatedAt: 0,
});

/** Ergänzt fehlende Felder (ältere Version oder Server-Daten). */
export function normalize(raw: Partial<AppState> | null | undefined): AppState {
  const e = emptyState();
  if (!raw) return e;
  return { ...e, ...raw, settings: { ...e.settings, ...(raw.settings ?? {}) }, deleted: raw.deleted ?? [], extras: raw.extras ?? {}, customFoods: raw.customFoods ?? [], foodFavorites: raw.foodFavorites ?? [], recipePhotos: raw.recipePhotos ?? {} };
}

function load(): AppState {
  try {
    return normalize(JSON.parse(localStorage.getItem(KEY) ?? 'null'));
  } catch {
    return emptyState();
  }
}

let state: AppState = load();
const listeners = new Set<() => void>();
const changeListeners = new Set<() => void>();

/** source 'sync' = Daten kamen vom Server → nicht sofort wieder hochladen */
export function setState(next: AppState, source: 'user' | 'sync' = 'user') {
  state = source === 'user' ? { ...next, updatedAt: Date.now() } : next;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* Speicher voll oder nicht verfügbar – App läuft trotzdem weiter */
  }
  listeners.forEach((l) => l());
  if (source === 'user') changeListeners.forEach((l) => l());
}
const set = (next: AppState) => setState(next, 'user');

export const getState = () => state;
export const onUserChange = (l: () => void) => { changeListeners.add(l); return () => changeListeners.delete(l); };
/** Jede Änderung (auch vom Sync) */
export const subscribe = (l: () => void) => { listeners.add(l); return () => listeners.delete(l); };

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

export const customToFavorite = (c: CustomFood): FavoriteFood => ({
  key: `eigen:${c.id}`, name: c.name, brand: c.brand, unit: c.unit, per100: c.per100,
  servingG: c.servingG, servingLabel: c.servingLabel, source: 'eigen',
});

export const actions = {
  saveProfile(profile: Profile) {
    const now = Date.now();
    const weights = [...state.weights.filter((w) => w.date !== todayISO()), { date: todayISO(), kg: profile.weightKg, t: now }]
      .sort((a, b) => a.date.localeCompare(b.date));
    set({ ...state, profile, weights, profileUpdatedAt: now });
  },
  addEntry(e: Omit<DiaryEntry, 'id' | 'createdAt'>): DiaryEntry {
    const entry = { ...e, id: uid(), createdAt: Date.now() };
    set({ ...state, entries: [...state.entries, entry] });
    return entry;
  },
  removeEntry(id: string): DiaryEntry | undefined {
    const entry = state.entries.find((e) => e.id === id);
    set({ ...state, entries: state.entries.filter((e) => e.id !== id), deleted: [...state.deleted, id].slice(-1000) });
    return entry;
  },
  /** Gelöschten Eintrag zurückholen (Rückgängig) */
  restoreEntry(entry: DiaryEntry) {
    // neue ID, damit ein bereits synchronisiertes „gelöscht“ den Eintrag nicht wieder entfernt
    set({ ...state, entries: [...state.entries, { ...entry, id: uid() }] });
  },
  updateEntry(id: string, patch: Partial<Omit<DiaryEntry, 'id' | 'createdAt'>>) {
    set({ ...state, entries: state.entries.map((e) => (e.id === id ? { ...e, ...patch } : e)) });
  },
  logWeight(date: string, kg: number) {
    const now = Date.now();
    const weights = [...state.weights.filter((w) => w.date !== date), { date, kg, t: now }].sort((a, b) => a.date.localeCompare(b.date));
    const isLatest = date >= (weights.at(-1)?.date ?? '');
    const profile = state.profile && isLatest ? { ...state.profile, weightKg: kg } : state.profile;
    set({ ...state, weights, profile, profileUpdatedAt: isLatest ? now : state.profileUpdatedAt });
  },
  setExtras(date: string, patch: Partial<DayExtras>) {
    const cur = state.extras[date] ?? { waterMl: 0 };
    set({ ...state, extras: { ...state.extras, [date]: { ...cur, ...patch, t: Date.now() } } });
  },
  toggleFavorite(id: string) {
    const f = state.favorites.includes(id) ? state.favorites.filter((x) => x !== id) : [...state.favorites, id];
    set({ ...state, favorites: f });
  },
  saveCustomFood(f: Omit<CustomFood, 'id' | 'createdAt'> & { id?: string }): CustomFood {
    const existing = f.id ? state.customFoods.find((c) => c.id === f.id) : undefined;
    const food: CustomFood = { ...f, id: f.id ?? uid(), createdAt: existing?.createdAt ?? Date.now() };
    const customFoods = existing ? state.customFoods.map((c) => (c.id === food.id ? food : c)) : [...state.customFoods, food];
    // gemerkten Favoriten mit aktualisieren
    const foodFavorites = state.foodFavorites.map((x) => (x.key === `eigen:${food.id}` ? { ...x, ...customToFavorite(food) } : x));
    set({ ...state, customFoods, foodFavorites });
    return food;
  },
  deleteCustomFood(id: string) {
    set({
      ...state,
      customFoods: state.customFoods.filter((c) => c.id !== id),
      foodFavorites: state.foodFavorites.filter((x) => x.key !== `eigen:${id}`),
      deleted: [...state.deleted, `eigen:${id}`].slice(-1000),
    });
  },
  toggleFoodFavorite(f: FavoriteFood) {
    const has = state.foodFavorites.some((x) => x.key === f.key);
    set({ ...state, foodFavorites: has ? state.foodFavorites.filter((x) => x.key !== f.key) : [f, ...state.foodFavorites] });
  },
  /** Alle Einträge einer Mahlzeit von einem anderen Tag übernehmen. */
  copyMeal(fromDate: string, toDate: string, meal: MealKey): number {
    const src = state.entries.filter((e) => e.date === fromDate && e.meal === meal);
    const now = Date.now();
    const copies = src.map((e, i) => ({ ...e, id: uid(), date: toDate, createdAt: now + i }));
    set({ ...state, entries: [...state.entries, ...copies] });
    return copies.length;
  },
  setRecipePhoto(id: string, has: boolean) {
    set({ ...state, recipePhotos: { ...state.recipePhotos, [id]: has ? Date.now() : -Date.now() } });
  },
  setSettings(patch: Partial<Settings>) {
    set({ ...state, settings: { ...state.settings, ...patch } });
  },
  exportJSON(): string {
    return JSON.stringify(state, null, 2);
  },
  importJSON(json: string) {
    const parsed = JSON.parse(json);
    if (parsed?.version !== 1) throw new Error('Unbekanntes Format');
    set(normalize(parsed));
  },
  reset() {
    set(emptyState());
  },
};
