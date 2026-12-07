/**
 * Open Food Facts – freie Lebensmitteldatenbank (https://world.openfoodfacts.org).
 * Kostenlos, kein API-Key nötig. Wir fragen nur die Felder ab, die wir brauchen.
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
}

const FIELDS = 'code,product_name,product_name_de,brands,nutriments,serving_quantity,serving_size,image_front_small_url,quantity';
const BASE = 'https://world.openfoodfacts.org';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toItem(p: any): FoodItem | null {
  const n = p?.nutriments ?? {};
  let kcal = Number(n['energy-kcal_100g']);
  if (!kcal && n['energy_100g']) kcal = Number(n['energy_100g']) / 4.184;
  const name = (p.product_name_de || p.product_name || '').trim();
  if (!name || !Number.isFinite(kcal)) return null;
  const sq = Number(p.serving_quantity);
  return {
    key: `off:${p.code}`,
    name,
    brand: p.brands?.split(',')[0]?.trim(),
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
  };
}

export async function lookupBarcode(code: string): Promise<FoodItem | null> {
  const res = await fetch(`${BASE}/api/v2/product/${encodeURIComponent(code)}.json?fields=${FIELDS}&lc=de`);
  if (!res.ok) return null;
  const data = await res.json();
  if (data.status !== 1 && data.status !== 'success') return null;
  return toItem({ ...data.product, code });
}

export async function searchProducts(q: string, signal?: AbortSignal): Promise<FoodItem[]> {
  const url = `${BASE}/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=25&lc=de&cc=de&fields=${FIELDS}`;
  const res = await fetch(url, { signal });
  if (!res.ok) return [];
  const data = await res.json();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (data.products ?? []).map(toItem).filter(Boolean) as FoodItem[];
}
