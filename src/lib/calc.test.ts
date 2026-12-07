import { describe, expect, it } from 'vitest';
import { bmr, calcTargets, pal } from './calc';
import type { Profile } from './types';

const ben: Profile = {
  name: 'Ben', sex: 'm', age: 26, heightCm: 190, weightKg: 95,
  job: 'student', everyday: 'viel', sport: '1-3', goal: 'abnehmen', pace: 'normal',
  createdAt: '2026-12-07',
};

describe('Rechenkern', () => {
  it('Grundumsatz nach Mifflin-St Jeor', () => {
    expect(bmr(ben)).toBeCloseTo(2012.5, 1);
    expect(bmr({ ...ben, sex: 'w' })).toBeCloseTo(1846.5, 1);
  });
  it('PAL Student, viel Alltagsbewegung, 1–3× Sport', () => {
    expect(pal(ben)).toBe(1.56);
  });
  it('Ziele und Makros gehen auf', () => {
    for (const goal of ['abnehmen', 'halten', 'aufbauen', 'gesund'] as const) {
      const t = calcTargets({ ...ben, goal });
      const sum = t.protein * 4 + t.carbs * 4 + t.fat * 9;
      expect(Math.abs(sum - t.kcal)).toBeLessThan(15);
      expect(t.carbs).toBeGreaterThan(100);
    }
    const loss = calcTargets(ben);
    expect(loss.tdee).toBe(3140);
    expect(loss.kcal).toBe(2510);
    expect(loss.protein).toBe(190);
  });
  it('Untergrenze greift', () => {
    const t = calcTargets({ ...ben, sex: 'w', heightCm: 150, weightKg: 45, age: 60, job: 'sitzend', everyday: 'wenig', sport: '0', pace: 'zuegig' });
    expect(t.kcal).toBe(1200);
  });
});

import { activityBonus } from './calc';
describe('Bewegungsbonus', () => {
  it('erst über dem Alltagsniveau', () => {
    expect(activityBonus(ben, 9000)).toBe(0);
    expect(activityBonus(ben, 14000)).toBe(190); // 4.000 × 0,0475
    expect(activityBonus(ben, 60000)).toBe(600);
    expect(activityBonus(ben, undefined)).toBe(0);
  });
});
