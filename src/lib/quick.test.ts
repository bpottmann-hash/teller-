import { describe, expect, it } from 'vitest';
import { quickPicks, shortAmount } from './quick';
import type { DiaryEntry, FavoriteFood } from './types';

const e = (p: Partial<DiaryEntry>): DiaryEntry => ({
  id: Math.random().toString(36), date: '2026-12-09', meal: 'fruehstueck', name: 'Haferflocken', amount: '60 g', source: 'zutat',
  kcal: 220, protein: 8, carbs: 35, fat: 4, createdAt: 1, ...p,
});
const skyr: FavoriteFood = { key: 'ing:skyr', name: 'Skyr natur', unit: 'g', per100: { kcal: 63, protein: 11, carbs: 4, fat: 0.2 }, source: 'zutat' };

describe('Ein-Tipp-Einträge', () => {
  it('Favorit mit zuletzt gegessener Menge', () => {
    const entries = [e({ name: 'Skyr natur', amount: '250 g', base: { per100: skyr.per100, unit: 'g', grams: 250 }, kcal: 158 })];
    const [p] = quickPicks(entries, [skyr], 'fruehstueck', '2026-12-10');
    expect(p.name).toBe('Skyr natur');
    expect(p.amount).toBe('250 g');
    expect(p.entry.kcal).toBe(158);
  });
  it('Favorit ohne Verlauf: 100 g', () => {
    const [p] = quickPicks([], [skyr], 'abend', '2026-12-10');
    expect(p.amount).toBe('100 g');
    expect(p.entry.kcal).toBe(63);
  });
  it('Gewohnheiten erst ab 2× zu dieser Mahlzeit, ohne Doppelte', () => {
    const entries = [e({ date: '2026-12-08' }), e({ date: '2026-12-09' }), e({ name: 'Banane', date: '2026-12-09' }), e({ name: 'Pizza', meal: 'abend', date: '2026-12-01' }), e({ name: 'Pizza', meal: 'abend', date: '2026-12-02' })];
    const picks = quickPicks(entries, [], 'fruehstueck', '2026-12-10');
    expect(picks.map((p) => p.name)).toEqual(['Haferflocken']);
  });
  it('alte Einträge (über 6 Wochen) zählen nicht', () => {
    const entries = [e({ date: '2026-10-01' }), e({ date: '2026-10-02' })];
    expect(quickPicks(entries, [], 'fruehstueck', '2026-12-10')).toEqual([]);
  });
  it('Mengen kurz', () => {
    expect(shortAmount('1 × Becher (150 g)')).toBe('150 g');
    expect(shortAmount('1 Portion (520 kcal)')).toBe('1 Portion');
    expect(shortAmount('250 ml')).toBe('250 ml');
  });
});
