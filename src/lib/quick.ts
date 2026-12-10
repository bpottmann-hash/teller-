import type { DiaryEntry, FavoriteFood, MealKey } from './types';

/**
 * Ein-Tipp-Einträge unter leeren Mahlzeiten:
 * zuerst gemerkte Lebensmittel (Favoriten), dann, was man zu dieser Mahlzeit
 * regelmäßig isst (mind. 2× in den letzten 6 Wochen). Menge = zuletzt gegessene Menge,
 * sonst eine Portion, sonst 100 g/ml.
 */
export type NewEntry = Omit<DiaryEntry, 'id' | 'createdAt' | 'date' | 'meal'>;
export interface QuickPick { key: string; name: string; amount: string; kcal: number; entry: NewEntry }

const entryName = (f: Pick<FavoriteFood, 'name' | 'brand' | 'source'>) => (f.brand && f.source === 'openfoodfacts' ? `${f.name} (${f.brand})` : f.name);
const fmtNum = (n: number) => Math.round(n).toLocaleString('de-DE');

export function fromFavorite(f: FavoriteFood, last?: DiaryEntry): NewEntry {
  const grams = last?.base?.grams ?? f.servingG ?? 100;
  const k = grams / 100;
  const amount = last?.base ? last.amount
    : f.servingG ? `1 × ${f.servingLabel ?? 'Portion'} (${fmtNum(grams)} ${f.unit})` : `${fmtNum(grams)} ${f.unit}`;
  return {
    name: entryName(f), amount, source: f.source,
    kcal: Math.round(f.per100.kcal * k), protein: +(f.per100.protein * k).toFixed(1),
    carbs: +(f.per100.carbs * k).toFixed(1), fat: +(f.per100.fat * k).toFixed(1),
    base: { per100: f.per100, unit: f.unit, grams },
  };
}

const copy = (e: DiaryEntry): NewEntry => ({ name: e.name, amount: e.amount, source: e.source, kcal: e.kcal, protein: e.protein, carbs: e.carbs, fat: e.fat, base: e.base });

export function quickPicks(entries: DiaryEntry[], favorites: FavoriteFood[], meal: MealKey, today: string, max = 3): QuickPick[] {
  const since = new Date(today + 'T12:00:00');
  since.setDate(since.getDate() - 42);
  const sinceIso = since.toISOString().slice(0, 10);
  const recent = entries.filter((e) => e.date >= sinceIso && e.date <= today);

  // letzte Verwendung je Name (für die Menge)
  const lastByName = new Map<string, DiaryEntry>();
  for (const e of recent) {
    const prev = lastByName.get(e.name);
    if (!prev || e.date > prev.date || (e.date === prev.date && e.createdAt > prev.createdAt)) lastByName.set(e.name, e);
  }

  const picks: QuickPick[] = [];
  const used = new Set<string>();
  const push = (key: string, entry: NewEntry) => {
    if (used.has(entry.name) || picks.length >= max) return;
    used.add(entry.name);
    picks.push({ key, name: entry.name.replace(/ \(.+\)$/, ''), amount: shortAmount(entry.amount), kcal: entry.kcal, entry });
  };

  // wie oft zu dieser Mahlzeit gegessen
  const count = new Map<string, number>();
  for (const e of recent) if (e.meal === meal) count.set(e.name, (count.get(e.name) ?? 0) + 1);

  // Favoriten: die zu dieser Mahlzeit häufigen zuerst
  const favs = favorites.map((f, i) => ({ f, i, n: count.get(entryName(f)) ?? 0 })).sort((a, b) => b.n - a.n || a.i - b.i);
  for (const { f } of favs) push(f.key, fromFavorite(f, lastByName.get(entryName(f))));

  // Gewohnheiten zu dieser Mahlzeit
  const habits = [...count.entries()].filter(([, n]) => n >= 2)
    .sort((a, b) => b[1] - a[1] || (lastByName.get(b[0])!.date.localeCompare(lastByName.get(a[0])!.date)));
  for (const [name] of habits) push(`h:${name}`, copy(lastByName.get(name)!));

  return picks;
}

/** „1 × Becher (150 g)“ → „150 g“, „1 Portion (520 kcal)“ → „1 Portion“ */
export function shortAmount(a: string): string {
  const m = a.match(/\((\d[\d.,]*\s*(g|ml))\)$/);
  if (m) return m[1];
  return a.replace(/\s*\(.+\)$/, '');
}
