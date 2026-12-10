export type Sex = 'm' | 'w';
export type Goal = 'abnehmen' | 'halten' | 'aufbauen' | 'gesund';
export type Job = 'sitzend' | 'student' | 'gemischt' | 'koerperlich';
export type Everyday = 'wenig' | 'mittel' | 'viel';
export type Sport = '0' | '1-3' | '4-5' | '6+';
export type Pace = 'sanft' | 'normal' | 'zuegig';

export interface Profile {
  name: string;
  sex: Sex;
  age: number;
  heightCm: number;
  weightKg: number;
  goalWeightKg?: number;
  job: Job;
  everyday: Everyday;
  sport: Sport;
  goal: Goal;
  pace: Pace;
  createdAt: string;
}

export interface Macros {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface Targets extends Macros {
  bmr: number;
  tdee: number;
  pal: number;
  fiber: number;
  waterMl: number;
}

export type MealKey = 'fruehstueck' | 'mittag' | 'abend' | 'snack';

export interface DiaryEntry extends Macros {
  id: string;
  date: string; // YYYY-MM-DD
  meal: MealKey;
  name: string;
  amount: string; // z. B. "150 g" oder "1 Portion"
  source: 'zutat' | 'openfoodfacts' | 'rezept' | 'schnell' | 'eigen';
  createdAt: number;
  /** Grundlage zum Nachbearbeiten der Menge (fehlt bei älteren Einträgen, Rezepten, Schnell-Einträgen) */
  base?: { per100: Macros; unit: 'g' | 'ml'; grams: number };
}

export interface WeightEntry {
  date: string;
  kg: number;
  t?: number; // Änderungszeitpunkt (für Sync)
  fromHealth?: boolean;
}

export interface DayExtras {
  waterMl: number;
  steps?: number;
  activeKcal?: number;
  fromHealth?: boolean; // Schritte/aktive kcal kamen aus Apple Health
  t?: number;
}

/** Selbst angelegtes Lebensmittel (Werte je 100 g bzw. 100 ml). */
export interface CustomFood {
  id: string;
  name: string;
  brand?: string;
  unit: 'g' | 'ml';
  per100: { kcal: number; protein: number; carbs: number; fat: number };
  servingG?: number;
  servingLabel?: string;
  barcode?: string;
  createdAt: number;
}

/** Gemerktes Lebensmittel (Momentaufnahme, damit es auch offline klappt). */
/** Zusatzangaben aus Open Food Facts (je 100 g/ml). */
export interface FoodExtra {
  nutriscore?: 'a' | 'b' | 'c' | 'd' | 'e';
  sugar?: number;
  satFat?: number;
  salt?: number;
  fiber?: number;
}

export interface FavoriteFood {
  key: string;
  name: string;
  brand?: string;
  image?: string;
  unit: 'g' | 'ml';
  per100: { kcal: number; protein: number; carbs: number; fat: number };
  servingG?: number;
  servingLabel?: string;
  source: 'zutat' | 'openfoodfacts' | 'eigen';
  extra?: FoodExtra;
}

export type ThemePref = 'system' | 'hell' | 'dunkel';

export interface Settings {
  activityBonus: boolean; // Bonus-kcal für Bewegung über dem Alltagsniveau (Schritte oder aktive Energie)
  adaptive: boolean; // Kalorienbedarf aus echten Daten lernen
  theme: ThemePref; // Darstellung: wie das iPhone, immer hell oder immer dunkel
}

export interface AppState {
  version: 1;
  profile: Profile | null;
  entries: DiaryEntry[];
  weights: WeightEntry[];
  extras: Record<string, DayExtras>;
  favorites: string[]; // Rezept-IDs
  customFoods: CustomFood[];
  /** Rezeptfotos: Zeitstempel > 0 = Foto vorhanden, < 0 = entfernt (für Sync) */
  recipePhotos: Record<string, number>;
  foodFavorites: FavoriteFood[];
  settings: Settings;
  deleted: string[]; // gelöschte Eintrags-IDs (damit Sync sie nicht wiederbringt)
  profileUpdatedAt: number;
  updatedAt: number;
}
