import { describe, expect, it } from 'vitest';
import { estimateTdee } from './adaptive';
import { calcTargets, proteinBaseWeight } from './calc';
import type { DiaryEntry, Profile, WeightEntry } from './types';

const iso = (offset: number) => {
  const d = new Date('2026-12-28T12:00:00');
  d.setDate(d.getDate() + offset);
  return d.toISOString().slice(0, 10);
};
const entry = (date: string, kcal: number): DiaryEntry => ({ id: date + kcal, date, meal: 'mittag', name: 'x', amount: '1', source: 'schnell', kcal, protein: 0, carbs: 0, fat: 0, createdAt: 0 });

describe('Lernender Kalorienbedarf', () => {
  it('braucht genug Daten', () => {
    const r = estimateTdee([entry(iso(-1), 2000)], [], 3000, iso(0));
    expect(r.ready).toBe(false);
    expect(r.tdee).toBe(3000);
  });

  it('erkennt höheren Verbrauch als die Formel', () => {
    // 21 Tage je 2.500 kcal, Gewicht fällt 0,5 kg/Woche → Verbrauch ≈ 2.500 + 550 = 3.050
    const entries = Array.from({ length: 21 }, (_, i) => entry(iso(-21 + i), 2500));
    const weights: WeightEntry[] = Array.from({ length: 8 }, (_, i) => ({ date: iso(-21 + i * 3), kg: 95 - (i * 3 * 0.5) / 7 }));
    const r = estimateTdee(entries, weights, 2900, iso(0));
    expect(r.ready).toBe(true);
    expect(r.observedTdee).toBeGreaterThan(3000);
    expect(r.observedTdee).toBeLessThan(3100);
    expect(r.confidence).toBe(1);
    expect(r.tdee).toBe(3050);
  });

  it('deckelt extreme Abweichungen und ignoriert unvollständige Tage', () => {
    const entries = [
      ...Array.from({ length: 12 }, (_, i) => entry(iso(-14 + i), 1500)),
      entry(iso(-2), 300), // halb getrackt → zählt nicht
    ];
    const weights: WeightEntry[] = [{ date: iso(-14), kg: 90 }, { date: iso(-7), kg: 90 }, { date: iso(-1), kg: 90 }];
    const r = estimateTdee(entries, weights, 3000, iso(0));
    expect(r.loggedDays).toBe(12);
    expect(r.observedTdee).toBe(1500);
    // Abweichung -1.500 → gedeckelt auf -500, gewichtet mit 12/21
    expect(r.tdee).toBe(Math.round((3000 - 500 * (12 / 21)) / 10) * 10);
  });
});

describe('Protein nach Zielgewicht', () => {
  const p: Profile = { name: 'B', sex: 'm', age: 26, heightCm: 190, weightKg: 95, goalWeightKg: 85, job: 'student', everyday: 'viel', sport: '1-3', goal: 'abnehmen', pace: 'normal', createdAt: '' };
  it('nutzt beim Abnehmen das Zielgewicht', () => {
    expect(proteinBaseWeight(p)).toBe(85);
    expect(calcTargets(p).protein).toBe(170);
  });
  it('nie weniger als 85 % des Körpergewichts', () => {
    expect(proteinBaseWeight({ ...p, goalWeightKg: 60 })).toBeCloseTo(80.75);
  });
  it('bei anderen Zielen das Körpergewicht', () => {
    expect(proteinBaseWeight({ ...p, goal: 'aufbauen' })).toBe(95);
  });
});
