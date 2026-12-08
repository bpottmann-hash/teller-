import { useMemo } from 'react';
import { calcTargets, KCAL_PER_KG } from './calc';
import { todayISO, useAppState } from './store';
import type { DiaryEntry, Profile, Targets, WeightEntry } from './types';

/**
 * Lernender Kalorienbedarf.
 * Idee: Wer im Schnitt X kcal isst und dabei Y kg pro Woche abnimmt, verbraucht
 * tatsächlich X + Y × 7.700 ÷ 7 kcal am Tag. Die Formel liegt bei vielen Menschen
 * 10 % und mehr daneben – echte Daten korrigieren das.
 *
 * Vorsichtsregeln:
 * - Betrachtet die letzten 28 Tage ohne heute (heute ist noch nicht fertig).
 * - Nur Tage mit mind. 800 kcal zählen als „vollständig getrackt“.
 * - Mindestens 10 vollständige Tage und 3 Gewichtswerte über mind. 10 Tage.
 * - Gewichtstrend per linearer Regression (glättet Wasserschwankungen).
 * - Abweichung zur Formel max. ±500 kcal und anteilig nach Datenmenge gewichtet.
 */
export interface AdaptiveResult {
  ready: boolean;
  formulaTdee: number;
  tdee: number;            // verwendeter Wert
  observedTdee?: number;   // reiner Messwert
  avgIntake?: number;
  kgPerWeek?: number;
  loggedDays: number;
  weightPoints: number;
  confidence: number;      // 0–1
  reason?: string;
}

const WINDOW = 28, MIN_DAYS = 10, MIN_WEIGHTS = 3, MIN_SPAN = 10, MAX_SHIFT = 500, FULL_CONFIDENCE_DAYS = 21;

const dayNum = (iso: string) => Math.round(new Date(iso + 'T12:00:00').getTime() / 86400000);

export function estimateTdee(entries: DiaryEntry[], weights: WeightEntry[], formulaTdee: number, today = todayISO()): AdaptiveResult {
  const end = dayNum(today); // exklusiv
  const start = end - WINDOW;
  const perDay = new Map<number, number>();
  for (const e of entries) {
    const d = dayNum(e.date);
    if (d >= start && d < end) perDay.set(d, (perDay.get(d) ?? 0) + e.kcal);
  }
  const full = [...perDay.values()].filter((k) => k >= 800);
  const ws = weights.map((w) => ({ x: dayNum(w.date), y: w.kg })).filter((w) => w.x >= start && w.x <= end);
  const span = ws.length ? Math.max(...ws.map((w) => w.x)) - Math.min(...ws.map((w) => w.x)) : 0;
  const base = { ready: false, formulaTdee: Math.round(formulaTdee), tdee: Math.round(formulaTdee), loggedDays: full.length, weightPoints: ws.length, confidence: 0 };

  if (full.length < MIN_DAYS) return { ...base, reason: `Noch ${MIN_DAYS - full.length} vollständig getrackte Tage nötig` };
  if (ws.length < MIN_WEIGHTS || span < MIN_SPAN) return { ...base, reason: 'Wiege dich mindestens 3× über 10 Tage verteilt' };

  const avgIntake = full.reduce((a, k) => a + k, 0) / full.length;
  // lineare Regression: Steigung in kg pro Tag
  const mx = ws.reduce((a, w) => a + w.x, 0) / ws.length;
  const my = ws.reduce((a, w) => a + w.y, 0) / ws.length;
  const slope = ws.reduce((a, w) => a + (w.x - mx) * (w.y - my), 0) / ws.reduce((a, w) => a + (w.x - mx) ** 2, 0);

  const observed = avgIntake - slope * KCAL_PER_KG;
  const confidence = Math.min(1, full.length / FULL_CONFIDENCE_DAYS);
  const shift = Math.max(-MAX_SHIFT, Math.min(MAX_SHIFT, observed - formulaTdee)) * confidence;
  return {
    ...base, ready: true,
    tdee: Math.round((formulaTdee + shift) / 10) * 10,
    observedTdee: Math.round(observed),
    avgIntake: Math.round(avgIntake),
    kgPerWeek: +(slope * 7).toFixed(2),
    confidence,
  };
}

/** Ziele inkl. gelerntem Verbrauch (wenn eingeschaltet und genug Daten). */
export function useTargets(profile: Profile): { targets: Targets; adaptive: AdaptiveResult } {
  const { entries, weights, settings } = useAppState();
  return useMemo(() => {
    const formula = calcTargets(profile);
    const adaptive = estimateTdee(entries, weights, formula.tdee);
    const use = settings.adaptive && adaptive.ready;
    return { targets: use ? calcTargets(profile, adaptive.tdee) : formula, adaptive };
  }, [profile, entries, weights, settings.adaptive]);
}
