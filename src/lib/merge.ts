import type { AppState, DayExtras, WeightEntry } from './types';

/**
 * Führt zwei Stände (z. B. iPhone und Server) zusammen, ohne Daten zu verlieren:
 * - Tagebuch: Vereinigung nach ID, gelöschte IDs bleiben gelöscht
 * - Gewicht & Tageswerte: pro Datum gewinnt die jüngere Änderung
 * - Profil, Einstellungen, Favoriten: der jüngere Stand gewinnt
 */
export function mergeStates(a: AppState, b: AppState): AppState {
  const deleted = [...new Set([...a.deleted, ...b.deleted])].slice(-1000);
  const del = new Set(deleted);

  const entries = new Map(a.entries.map((e) => [e.id, e]));
  for (const e of b.entries) if (!entries.has(e.id)) entries.set(e.id, e);
  const mergedEntries = [...entries.values()].filter((e) => !del.has(e.id)).sort((x, y) => x.createdAt - y.createdAt);

  const weights = new Map<string, WeightEntry>();
  for (const w of [...a.weights, ...b.weights]) {
    const cur = weights.get(w.date);
    if (!cur || (w.t ?? 0) > (cur.t ?? 0)) weights.set(w.date, w);
  }

  const extras: Record<string, DayExtras> = { ...a.extras };
  for (const [d, x] of Object.entries(b.extras)) {
    const cur = extras[d];
    if (!cur || (x.t ?? 0) > (cur.t ?? 0)) extras[d] = x;
  }

  const newer = b.updatedAt > a.updatedAt ? b : a;
  const profileSrc = b.profileUpdatedAt > a.profileUpdatedAt ? b : a;

  return {
    version: 1,
    profile: profileSrc.profile ?? a.profile ?? b.profile,
    profileUpdatedAt: Math.max(a.profileUpdatedAt, b.profileUpdatedAt),
    entries: mergedEntries,
    weights: [...weights.values()].sort((x, y) => x.date.localeCompare(y.date)),
    extras,
    favorites: newer.favorites,
    settings: newer.settings,
    deleted,
    updatedAt: Math.max(a.updatedAt, b.updatedAt),
  };
}
