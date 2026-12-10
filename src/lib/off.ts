import type { FoodExtra } from './types';

/**
 * Open Food Facts – freie Lebensmitteldatenbank (https://world.openfoodfacts.org).
 * Kostenlos, kein API-Key nötig. Wir fragen nur die Felder ab, die wir brauchen.
 *
 * Fair bleiben: OFF erlaubt ca. 10 Suchanfragen und 100 Produktabfragen pro Minute.
 * Deshalb: Ergebnisse zwischenspeichern (Suche 10 Min. im Speicher, Barcodes 30 Tage
 * auf dem Gerät), höchstens 8 Suchen pro Minute und „429 – zu viele Anfragen“ sauber melden.
 */
export interface FoodItem {
  key: string;
  name: string;
  brand?: string;
  image?: string;
  per100: { kcal: number; protein: number; carbs: number; fat: number };
  servingG?: number;
  servingLabel?: string;
  unit: 'g' | 'ml';
  source: 'openfoodfacts' | 'zutat' | 'eigen';
  customId?: string;
  /** Lebensmittelgruppe (nur Grundnahrungsmittel) – für das Symbol */
  group?: string;
  extra?: FoodExtra;
}

export class RateLimitError extends Error {
  constructor() { super('Open Food Facts bremst gerade – bitte kurz warten.'); }
}

const FIELDS = 'code,product_name,product_name_de,brands,nutriments,serving_quantity,serving_size,image_front_small_url,quantity,nutriscore_grade';
const BASE = 'https://world.openfoodfacts.org';

const num = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 10) / 10 : undefined;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function toItem(p: any): FoodItem | null {
  const n = p?.nutriments ?? {};
  let kcal = Number(n['energy-kcal_100g']);
  if (!kcal && n['energy_100g']) kcal = Number(n['energy_100g']) / 4.184;
  const name = (p?.product_name_de || p?.product_name || '').trim();
  if (!name || !Number.isFinite(kcal)) return null;
  const sq = Number(p.serving_quantity);
  const grade = String(p.nutriscore_grade ?? '').toLowerCase();
  const extra: FoodExtra = {
    nutriscore: /^[a-e]$/.test(grade) ? (grade as FoodExtra['nutriscore']) : undefined,
    sugar: num(n.sugars_100g),
    satFat: num(n['saturated-fat_100g']),
    salt: num(n.salt_100g),
    fiber: num(n.fiber_100g),
  };
  const hasExtra = Object.values(extra).some((v) => v !== undefined);
  return {
    key: `off:${p.code}`,
    name,
    brand: p.brands?.split(',')[0]?.trim() || undefined,
    image: p.image_front_small_url,
    per100: {
      kcal: Math.round(kcal),
      protein: Number(n.proteins_100g) || 0,
      carbs: Number(n.carbohydrates_100g) || 0,
      fat: Number(n.fat_100g) || 0,
    },
    servingG: sq > 0 ? sq : undefined,
    servingLabel: p.serving_size,
    unit: /\d\s*(ml|cl|l)\b/i.test(`${p.quantity ?? ''} ${p.serving_size ?? ''}`) ? 'ml' : 'g',
    source: 'openfoodfacts',
    extra: hasExtra ? extra : undefined,
  };
}

// ── Barcode-Zwischenspeicher auf dem Gerät ──
const CODE_KEY = 'teller:offcache';
const CODE_TTL = 30 * 24 * 3600 * 1000;
type CodeCache = Record<string, { t: number; item: FoodItem | null }>;
function readCodes(): CodeCache {
  try { return JSON.parse(localStorage.getItem(CODE_KEY) ?? '{}'); } catch { return {}; }
}
function writeCode(code: string, item: FoodItem | null) {
  try {
    const c = readCodes();
    c[code] = { t: Date.now(), item };
    // höchstens 200 Einträge behalten (die neuesten)
    const keep = Object.entries(c).sort((a, b) => b[1].t - a[1].t).slice(0, 200);
    localStorage.setItem(CODE_KEY, JSON.stringify(Object.fromEntries(keep)));
  } catch { /* Speicher voll – egal */ }
}

export async function lookupBarcode(code: string): Promise<FoodItem | null> {
  const hit = readCodes()[code];
  // Gefundene Produkte 30 Tage merken, „nicht gefunden“ nur 1 Tag (vielleicht trägt es jemand ein)
  if (hit && Date.now() - hit.t < (hit.item ? CODE_TTL : 24 * 3600 * 1000)) return hit.item;
  const res = await fetch(`${BASE}/api/v2/product/${encodeURIComponent(code)}.json?fields=${FIELDS}&lc=de`);
  if (res.status === 429) throw new RateLimitError();
  if (res.status === 404) { writeCode(code, null); return null; }
  if (!res.ok) throw new Error(`Open Food Facts antwortet nicht (${res.status})`);
  const data = await res.json();
  const item = data.status === 1 || data.status === 'success' ? toItem({ ...data.product, code }) : null;
  writeCode(code, item);
  return item;
}

// ── Suche ──
const searchCache = new Map<string, { t: number; items: FoodItem[] }>();
const SEARCH_TTL = 10 * 60 * 1000;
const recentSearches: number[] = [];
const MAX_PER_MINUTE = 8;

/** Darf gerade eine neue Suche raus? (eigenes Limit, unter dem von Open Food Facts) */
export function searchBudgetLeft(now = Date.now()): boolean {
  while (recentSearches.length && now - recentSearches[0] > 60_000) recentSearches.shift();
  return recentSearches.length < MAX_PER_MINUTE;
}

export function cachedSearch(q: string): FoodItem[] | undefined {
  const hit = searchCache.get(q.trim().toLowerCase());
  return hit && Date.now() - hit.t < SEARCH_TTL ? hit.items : undefined;
}

export async function searchProducts(q: string, signal?: AbortSignal): Promise<FoodItem[]> {
  const key = q.trim().toLowerCase();
  const cached = cachedSearch(key);
  if (cached) return cached;
  if (!searchBudgetLeft()) throw new RateLimitError();
  recentSearches.push(Date.now());
  const url = `${BASE}/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=25&lc=de&cc=de&fields=${FIELDS}`;
  const res = await fetch(url, { signal });
  if (res.status === 429) throw new RateLimitError();
  if (!res.ok) return [];
  const data = await res.json();
  const items = ((data.products ?? []).map(toItem).filter(Boolean) as FoodItem[]);
  searchCache.set(key, { t: Date.now(), items });
  return items;
}
