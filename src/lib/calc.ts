import type { Everyday, Goal, Job, Pace, Profile, Sport, Targets } from './types';

/** Grundumsatz nach Mifflin-St Jeor (kcal/Tag). */
export function bmr(p: Pick<Profile, 'sex' | 'age' | 'heightCm' | 'weightKg'>): number {
  const base = 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age;
  return p.sex === 'm' ? base + 5 : base - 161;
}

const JOB_PAL: Record<Job, number> = {
  sitzend: 1.4, // Büro, überwiegend sitzend
  student: 1.4, // Vorlesung, Lernen
  gemischt: 1.55, // viel Stehen/Gehen (Verkauf, Pflege, Werkstatt)
  koerperlich: 1.75, // Bau, Lager, Handwerk
};
const EVERYDAY_ADD: Record<Everyday, number> = { wenig: 0, mittel: 0.03, viel: 0.06 };
const SPORT_ADD: Record<Sport, number> = { '0': 0, '1-3': 0.1, '4-5': 0.2, '6+': 0.3 };

/** Aktivitätsfaktor (PAL) aus Beruf, Alltagsbewegung und Sport. Begrenzt auf 1,2 – 2,2. */
export function pal(p: Pick<Profile, 'job' | 'everyday' | 'sport'>): number {
  const v = JOB_PAL[p.job] + EVERYDAY_ADD[p.everyday] + SPORT_ADD[p.sport];
  return Math.min(2.2, Math.max(1.2, Math.round(v * 100) / 100));
}

const GOAL_FACTOR: Record<Goal, Record<Pace, number>> = {
  abnehmen: { sanft: 0.88, normal: 0.8, zuegig: 0.75 },
  halten: { sanft: 1, normal: 1, zuegig: 1 },
  gesund: { sanft: 1, normal: 1, zuegig: 1 },
  aufbauen: { sanft: 1.05, normal: 1.1, zuegig: 1.15 },
};

/** Protein in g pro kg Bezugsgewicht. */
const PROTEIN_PER_KG: Record<Goal, number> = { abnehmen: 2.0, aufbauen: 2.0, halten: 1.8, gesund: 1.6 };
/** Fettanteil an den Kalorien. */
const FAT_SHARE: Record<Goal, number> = { abnehmen: 0.3, aufbauen: 0.27, halten: 0.3, gesund: 0.3 };

/**
 * Bezugsgewicht für Protein: Bei starkem Übergewicht (BMI > 30) wird nicht das volle
 * Körpergewicht genommen, sonst wären die Proteinmengen unrealistisch hoch.
 */
export function referenceWeight(p: Pick<Profile, 'heightCm' | 'weightKg'>): number {
  const h = p.heightCm / 100;
  const bmi = p.weightKg / (h * h);
  if (bmi <= 30) return p.weightKg;
  const w25 = 25 * h * h;
  return w25 + 0.25 * (p.weightKg - w25);
}

export function bmi(p: Pick<Profile, 'heightCm' | 'weightKg'>): number {
  const h = p.heightCm / 100;
  return p.weightKg / (h * h);
}

const round = (v: number, step = 1) => Math.round(v / step) * step;

/** Bezugsgewicht für Protein: beim Abnehmen das Zielgewicht (realistischer), sonst Körpergewicht. */
export function proteinBaseWeight(p: Pick<Profile, 'heightCm' | 'weightKg' | 'goal' | 'goalWeightKg'>): number {
  const ref = referenceWeight(p);
  if (p.goal === 'abnehmen' && p.goalWeightKg && p.goalWeightKg < ref) return Math.max(p.goalWeightKg, ref * 0.85);
  return ref;
}

/**
 * Ziele berechnen. Mit `tdeeOverride` (gelernter Verbrauch aus echten Daten, siehe adaptive.ts)
 * ersetzt der gelernte Wert die Formel.
 */
export function calcTargets(p: Profile, tdeeOverride?: number): Targets {
  const b = bmr(p);
  const f = pal(p);
  const tdee = tdeeOverride ?? b * f;
  let kcal = tdee * GOAL_FACTOR[p.goal][p.pace];
  // Sicherheitsuntergrenze
  const floor = p.sex === 'm' ? 1500 : 1200;
  kcal = Math.max(kcal, floor);
  kcal = round(kcal, 10);

  let protein = PROTEIN_PER_KG[p.goal] * proteinBaseWeight(p);
  // Protein nie mehr als 35 % der Kalorien
  protein = Math.min(protein, (kcal * 0.35) / 4);
  const fat = (kcal * FAT_SHARE[p.goal]) / 9;
  const carbs = Math.max(0, (kcal - protein * 4 - fat * 9) / 4);

  return {
    bmr: round(b),
    tdee: round(tdee, 10),
    pal: f,
    kcal,
    protein: round(protein),
    fat: round(fat),
    carbs: round(carbs),
    fiber: round((kcal / 1000) * 14),
    waterMl: round(p.weightKg * 35, 250),
  };
}

/** Energie in 1 kg Körpergewicht (Fett + Wasser, gängiger Näherungswert). */
export const KCAL_PER_KG = 7700;

/** Wochen bis zum Zielgewicht. */
export function weeksToGoal(p: Profile, t: Targets): number | null {
  if (!p.goalWeightKg) return null;
  const diffKg = p.weightKg - p.goalWeightKg;
  const dailyDelta = t.tdee - t.kcal; // positiv = Defizit
  if (diffKg > 0 && dailyDelta > 50) return Math.ceil((diffKg * KCAL_PER_KG) / (dailyDelta * 7));
  if (diffKg < 0 && dailyDelta < -50) {
    // Muskelaufbau: realistisch eher 0,25–0,5 kg/Monat → konservativ rechnen
    return Math.ceil(Math.abs(diffKg) / 0.1);
  }
  return null;
}

export const GOAL_LABEL: Record<Goal, string> = {
  abnehmen: 'Fett verlieren',
  halten: 'Gewicht halten',
  aufbauen: 'Muskeln aufbauen',
  gesund: 'Gesünder essen',
};
export const JOB_LABEL: Record<Job, string> = {
  sitzend: 'Bürojob / überwiegend sitzend',
  student: 'Studium / Schule',
  gemischt: 'Viel stehen & gehen',
  koerperlich: 'Körperlich anstrengend',
};
export const EVERYDAY_LABEL: Record<Everyday, string> = {
  wenig: 'Wenig – meist Auto/ÖPNV',
  mittel: 'Mittel – ab und zu zu Fuß/Rad',
  viel: 'Viel – fast alles zu Fuß/Rad',
};
export const SPORT_LABEL: Record<Sport, string> = {
  '0': 'Kein Sport',
  '1-3': '1–3× pro Woche',
  '4-5': '4–5× pro Woche',
  '6+': '6× oder öfter',
};
export const PACE_LABEL: Record<Pace, string> = {
  sanft: 'Sanft',
  normal: 'Normal',
  zuegig: 'Zügig',
};

/** Schritte, die im Aktivitätsfaktor (Alltag) schon eingerechnet sind. */
export const BASELINE_STEPS: Record<Everyday, number> = { wenig: 5000, mittel: 7500, viel: 10000 };

/** Aktive Energie, die im Aktivitätsfaktor schon steckt: Gesamtumsatz − Grundumsatz − ca. 10 % für die Verdauung. */
export function expectedActiveKcal(p: Profile): number {
  const b = bmr(p);
  return Math.max(0, b * pal(p) * 0.9 - b);
}

const round10 = (v: number) => Math.round(v / 10) * 10;

/**
 * Bonus aus Schritten: grob 0,0005 kcal je Schritt und kg Körpergewicht (≈ 0,05 kcal/Schritt bei 95 kg).
 * Nur Schritte über dem Alltagsniveau zählen, max. 600 kcal.
 */
export function stepsBonus(p: Pick<Profile, 'everyday' | 'weightKg'>, steps: number | undefined): number {
  if (!steps) return 0;
  const extra = steps - BASELINE_STEPS[p.everyday];
  if (extra <= 0) return 0;
  return Math.min(600, round10(extra * 0.0005 * p.weightKg));
}

/**
 * Bonus aus aktiver Energie (Apple Health): zählt, was über der im PAL eingeplanten Bewegung liegt.
 * Nur 80 %, weil Uhren und iPhone aktive Kalorien eher überschätzen. Max. 800 kcal.
 * So zählt auch Krafttraining, bei dem kaum Schritte zusammenkommen.
 */
export function energyBonus(p: Profile, activeKcal: number | undefined): number {
  if (!activeKcal) return 0;
  const surplus = activeKcal - expectedActiveKcal(p);
  if (surplus <= 0) return 0;
  return Math.min(800, round10(surplus * 0.8));
}

export interface BonusInfo {
  kcal: number;
  source: 'schritte' | 'energie' | null;
}

/** Bewegungsbonus des Tages: der größere der beiden Werte (nie beide zusammen, sonst doppelt gezählt). */
export function activityBonusInfo(p: Profile, day: { steps?: number; activeKcal?: number } | undefined): BonusInfo {
  const s = stepsBonus(p, day?.steps);
  const e = energyBonus(p, day?.activeKcal);
  const kcal = Math.min(800, Math.max(s, e));
  return { kcal, source: kcal <= 0 ? null : e > s ? 'energie' : 'schritte' };
}

export const activityBonus = (p: Profile, day: { steps?: number; activeKcal?: number } | undefined) => activityBonusInfo(p, day).kcal;
