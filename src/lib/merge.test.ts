import { describe, expect, it } from 'vitest';
import { mergeStates } from './merge';
import { emptyState } from './store';
import type { DiaryEntry } from './types';

const entry = (id: string, createdAt: number): DiaryEntry => ({
  id, createdAt, date: '2026-12-07', meal: 'mittag', name: id, amount: '1', source: 'schnell', kcal: 100, protein: 1, carbs: 1, fat: 1,
});

describe('Sync-Zusammenführung', () => {
  it('vereint Einträge beider Geräte', () => {
    const a = { ...emptyState(), entries: [entry('a', 1)], updatedAt: 1 };
    const b = { ...emptyState(), entries: [entry('b', 2)], updatedAt: 2 };
    expect(mergeStates(a, b).entries.map((e) => e.id)).toEqual(['a', 'b']);
  });
  it('gelöschte Einträge kommen nicht zurück', () => {
    const a = { ...emptyState(), entries: [], deleted: ['x'], updatedAt: 5 };
    const b = { ...emptyState(), entries: [entry('x', 1)], updatedAt: 2 };
    expect(mergeStates(a, b).entries).toHaveLength(0);
    expect(mergeStates(b, a).entries).toHaveLength(0);
  });
  it('jüngeres Gewicht pro Tag gewinnt', () => {
    const a = { ...emptyState(), weights: [{ date: '2026-12-07', kg: 95, t: 1 }] };
    const b = { ...emptyState(), weights: [{ date: '2026-12-07', kg: 94.5, t: 2 }, { date: '2026-12-06', kg: 95.2, t: 1 }] };
    expect(mergeStates(a, b).weights).toEqual([{ date: '2026-12-06', kg: 95.2, t: 1 }, { date: '2026-12-07', kg: 94.5, t: 2 }]);
  });
  it('jüngeres Profil gewinnt', () => {
    const p = { name: 'Ben', sex: 'm', age: 26, heightCm: 190, weightKg: 95, job: 'student', everyday: 'viel', sport: '1-3', goal: 'abnehmen', pace: 'normal', createdAt: 'x' } as const;
    const a = { ...emptyState(), profile: { ...p }, profileUpdatedAt: 10 };
    const b = { ...emptyState(), profile: { ...p, goal: 'halten' as const }, profileUpdatedAt: 20 };
    expect(mergeStates(a, b).profile?.goal).toBe('halten');
    expect(mergeStates({ ...a, profile: null, profileUpdatedAt: 0 }, b).profile?.goal).toBe('halten');
  });
  it('eigene Lebensmittel: vereinigt, gelöschte bleiben weg', () => {
    const food = (id: string, name: string) => ({ id, name, unit: 'g' as const, per100: { kcal: 100, protein: 1, carbs: 1, fat: 1 }, createdAt: 1 });
    const a = { ...emptyState(), customFoods: [food('x', 'Alt'), food('y', 'Y')], updatedAt: 1 };
    const b = { ...emptyState(), customFoods: [food('x', 'Neu'), food('z', 'Z')], deleted: ['eigen:y'], updatedAt: 2 };
    const m = mergeStates(a, b);
    expect(m.customFoods.map((c) => c.id).sort()).toEqual(['x', 'z']);
    expect(m.customFoods.find((c) => c.id === 'x')?.name).toBe('Neu');
  });
});
