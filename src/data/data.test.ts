import { describe, expect, it } from 'vitest';
import { INGREDIENTS } from './ingredients';
import { RECIPES } from './recipes';
import { ALL_RECIPES } from '../lib/recipes';

describe('Datenbestand', () => {
  it('IDs sind eindeutig', () => {
    const ids = INGREDIENTS.map((i) => i.id);
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
    const rids = RECIPES.map((r) => r.id);
    expect(rids.filter((id, i) => rids.indexOf(id) !== i)).toEqual([]);
  });
  it('Nährwerte plausibel (Makro-kcal ≤ kcal + Toleranz)', () => {
    for (const i of INGREDIENTS) {
      const macro = i.p * 4 + i.c * 4 + i.f * 9;
      // Alkohol/Ballaststoffe erklären Abweichungen nach unten; nach oben darf es kaum abweichen
      expect(macro, i.name).toBeLessThanOrEqual(i.kcal * 1.15 + 8);
    }
  });
  it('alle Rezepte rechnen sich (Zutaten existieren)', () => {
    expect(ALL_RECIPES.length).toBe(RECIPES.length);
    for (const r of ALL_RECIPES) {
      expect(r.perServing.kcal, r.id).toBeGreaterThan(80);
      expect(r.perServing.kcal, r.id).toBeLessThan(1100);
    }
  });
});
