import { ING, type Diet } from '../data/ingredients';
import { RECIPES, type RecipeDef } from '../data/recipes';
import type { Macros } from './types';

export type AutoTag = 'High Protein' | 'Schnell' | 'Vegetarisch' | 'Vegan' | 'Low Carb';
export type Tag = AutoTag | NonNullable<RecipeDef['tags']>[number];

export interface Recipe extends RecipeDef {
  total: Macros & { fiber: number; grams: number };
  perServing: Macros & { fiber: number };
  allTags: Tag[];
  diet: Diet;
}

function sumIngredients(def: RecipeDef) {
  const t = { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, grams: 0 };
  for (const [id, g] of def.ingredients) {
    const ing = ING[id];
    if (!ing) throw new Error(`Unbekannte Zutat "${id}" in Rezept ${def.id}`);
    const k = g / 100;
    t.kcal += ing.kcal * k;
    t.protein += ing.p * k;
    t.carbs += ing.c * k;
    t.fat += ing.f * k;
    t.fiber += ing.fib * k;
    t.grams += g;
  }
  return t;
}

const DIET_RANK: Record<Diet, number> = { vegan: 0, tierisch: 1, fisch: 2, fleisch: 3 };

function build(def: RecipeDef): Recipe {
  const total = sumIngredients(def);
  const s = def.servings;
  const perServing = {
    kcal: Math.round(total.kcal / s),
    protein: Math.round(total.protein / s),
    carbs: Math.round(total.carbs / s),
    fat: Math.round(total.fat / s),
    fiber: Math.round(total.fiber / s),
  };
  const diet = def.ingredients
    .map(([id]) => ING[id].diet)
    .reduce<Diet>((a, b) => (DIET_RANK[b] > DIET_RANK[a] ? b : a), 'vegan');

  const tags: Tag[] = [];
  if ((perServing.protein * 4) / perServing.kcal >= 0.3 && perServing.protein >= 20) tags.push('High Protein');
  if (def.time <= 15) tags.push('Schnell');
  if (diet === 'vegan') tags.push('Vegan');
  if (diet === 'vegan' || diet === 'tierisch') tags.push('Vegetarisch');
  if (def.meal !== 'snack' && perServing.carbs <= 25) tags.push('Low Carb');
  tags.push(...(def.tags ?? []));

  return { ...def, total, perServing, allTags: tags, diet };
}

export const ALL_RECIPES: Recipe[] = RECIPES.map(build);
export const RECIPE_BY_ID: Record<string, Recipe> = Object.fromEntries(ALL_RECIPES.map((r) => [r.id, r]));

export const FILTER_TAGS: Tag[] = ['High Protein', 'Schnell', 'Meal Prep', 'Klassiker light', 'Vegetarisch', 'Vegan', 'Low Carb', 'Süß', 'Budget'];

/** Faktor, um eine Portion auf eine Ziel-kcal-Menge zu bringen. */
export function factorForKcal(r: Recipe, targetKcal: number): number {
  return targetKcal / r.perServing.kcal;
}

export function scaleGrams(g: number, unit: 'g' | 'ml' = 'g'): string {
  if (g >= 100) return `${Math.round(g / 5) * 5} ${unit}`;
  if (g >= 10) return `${Math.round(g)} ${unit}`;
  return `${Math.round(g * 2) / 2} ${unit}`.replace('.', ',');
}
