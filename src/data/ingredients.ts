/**
 * Basis-Lebensmittel mit Durchschnittswerten je 100 g (roh bzw. wie gekauft).
 * Werte sind gerundete Richtwerte nach gängigen Nährwerttabellen – für ein
 * genaues Produkt lieber den Barcode scannen.
 *
 * Felder: kcal, Protein, Kohlenhydrate, Fett, Ballaststoffe (alles je 100 g)
 * diet: 'fleisch' | 'fisch' | 'tierisch' (Milch, Ei, Honig) | 'vegan'
 * piece: typisches Stückgewicht in g (für Anzeige "1 Stück")
 */
import { EXTRA_ROWS } from './foods-extra';

export type Diet = 'fleisch' | 'fisch' | 'tierisch' | 'vegan';

export interface Ingredient {
  id: string;
  name: string;
  kcal: number;
  p: number;
  c: number;
  f: number;
  fib: number;
  diet: Diet;
  piece?: { g: number; label: string };
  group: string;
  unit: 'g' | 'ml';
}

type Row = [id: string, name: string, kcal: number, p: number, c: number, f: number, fib: number, diet: Diet, group: string, piece?: [number, string]];

const rows: Row[] = [
  // Fleisch & Fisch
  ['haehnchen', 'Hähnchenbrust', 110, 23, 0, 1.5, 0, 'fleisch', 'Fleisch & Fisch'],
  ['pute', 'Putenbrust', 107, 24, 0, 1, 0, 'fleisch', 'Fleisch & Fisch'],
  ['rinderhack', 'Rinderhack (5 % Fett)', 125, 21, 0, 5, 0, 'fleisch', 'Fleisch & Fisch'],
  ['steak', 'Rindersteak (Hüfte)', 120, 22, 0, 3.5, 0, 'fleisch', 'Fleisch & Fisch'],
  ['schweinefilet', 'Schweinefilet', 105, 21, 0, 2, 0, 'fleisch', 'Fleisch & Fisch'],
  ['schinken', 'Kochschinken (mager)', 105, 19, 1, 3, 0, 'fleisch', 'Fleisch & Fisch'],
  ['gefluegelwurst', 'Geflügel-Bratwurst', 160, 15, 1, 11, 0, 'fleisch', 'Fleisch & Fisch', [100, 'Wurst']],
  ['lachs', 'Lachsfilet', 200, 20, 0, 13, 0, 'fisch', 'Fleisch & Fisch', [125, 'Filet']],
  ['thunfisch', 'Thunfisch (eigener Saft, abgetropft)', 110, 25, 0, 1, 0, 'fisch', 'Fleisch & Fisch', [150, 'Dose']],
  ['garnelen', 'Garnelen', 80, 18, 0, 1, 0, 'fisch', 'Fleisch & Fisch'],
  ['kabeljau', 'Kabeljau', 77, 18, 0, 0.6, 0, 'fisch', 'Fleisch & Fisch'],

  // Eier & Milchprodukte
  ['ei', 'Ei (Gr. M)', 140, 12.5, 0.7, 9.5, 0, 'tierisch', 'Ei & Milch', [60, 'Ei']],
  ['eiklar', 'Eiklar', 48, 11, 0.7, 0.2, 0, 'tierisch', 'Ei & Milch'],
  ['magerquark', 'Magerquark', 67, 12, 4, 0.3, 0, 'tierisch', 'Ei & Milch'],
  ['skyr', 'Skyr natur', 63, 11, 4, 0.2, 0, 'tierisch', 'Ei & Milch'],
  ['griechjoghurt', 'Griechischer Joghurt (2 %)', 75, 9, 4, 2, 0, 'tierisch', 'Ei & Milch'],
  ['joghurt', 'Naturjoghurt (1,5 %)', 50, 4, 5, 1.5, 0, 'tierisch', 'Ei & Milch'],
  ['milch', 'Milch (1,5 %)', 47, 3.4, 4.9, 1.5, 0, 'tierisch', 'Ei & Milch'],
  ['huettenkaese', 'Hüttenkäse', 98, 12, 3, 4.3, 0, 'tierisch', 'Ei & Milch'],
  ['mozzarella', 'Mozzarella light', 165, 19, 1, 9, 0, 'tierisch', 'Ei & Milch', [125, 'Kugel']],
  ['feta', 'Feta', 260, 17, 0.5, 21, 0, 'tierisch', 'Ei & Milch'],
  ['parmesan', 'Parmesan', 390, 35, 0, 28, 0, 'tierisch', 'Ei & Milch'],
  ['kaeselight', 'Reibekäse light (30 %)', 270, 30, 0, 16, 0, 'tierisch', 'Ei & Milch'],
  ['frischkaese', 'Frischkäse light', 120, 10, 4, 7, 0, 'tierisch', 'Ei & Milch'],
  ['whey', 'Whey-Proteinpulver', 380, 78, 6, 5, 0, 'tierisch', 'Ei & Milch', [30, 'Messlöffel']],

  // Pflanzliche Proteine
  ['tofu', 'Tofu natur', 125, 13, 1.5, 7.5, 1, 'vegan', 'Pflanzliches Protein'],
  ['sojaschnetzel', 'Sojaschnetzel (trocken)', 330, 50, 15, 1.5, 17, 'vegan', 'Pflanzliches Protein'],
  ['kidney', 'Kidneybohnen (abgetropft)', 100, 7, 13, 0.5, 6, 'vegan', 'Pflanzliches Protein'],
  ['kichererbsen', 'Kichererbsen (abgetropft)', 120, 7, 15, 2.5, 5, 'vegan', 'Pflanzliches Protein'],
  ['linsen', 'Rote Linsen (trocken)', 330, 24, 50, 1.5, 11, 'vegan', 'Pflanzliches Protein'],
  ['edamame', 'Edamame (TK)', 120, 11, 9, 5, 5, 'vegan', 'Pflanzliches Protein'],
  ['sojadrink', 'Sojadrink ungesüßt', 33, 3.3, 0.5, 1.8, 0.5, 'vegan', 'Pflanzliches Protein'],

  // Getreide, Brot, Beilagen
  ['haferflocken', 'Haferflocken', 370, 13.5, 59, 7, 10, 'vegan', 'Getreide & Beilagen'],
  ['reis', 'Basmatireis (trocken)', 350, 7.5, 78, 0.6, 1, 'vegan', 'Getreide & Beilagen'],
  ['vkNudeln', 'Vollkornnudeln (trocken)', 340, 13, 64, 2.5, 8, 'vegan', 'Getreide & Beilagen'],
  ['nudeln', 'Nudeln (trocken)', 355, 12.5, 71, 1.5, 3, 'vegan', 'Getreide & Beilagen'],
  ['reisnudeln', 'Reisnudeln (trocken)', 360, 6, 80, 1, 1.5, 'vegan', 'Getreide & Beilagen'],
  ['kartoffeln', 'Kartoffeln', 72, 2, 15.5, 0.1, 2, 'vegan', 'Getreide & Beilagen'],
  ['suesskartoffel', 'Süßkartoffel', 86, 1.6, 20, 0.1, 3, 'vegan', 'Getreide & Beilagen'],
  ['couscous', 'Couscous (trocken)', 360, 12.5, 72, 1.5, 5, 'vegan', 'Getreide & Beilagen'],
  ['quinoa', 'Quinoa (trocken)', 365, 14, 64, 6, 7, 'vegan', 'Getreide & Beilagen'],
  ['gnocchi', 'Gnocchi (Kühlregal)', 160, 4, 33, 0.5, 2, 'vegan', 'Getreide & Beilagen'],
  ['mehl', 'Dinkel-Vollkornmehl', 340, 13, 65, 2.5, 9, 'vegan', 'Getreide & Beilagen'],
  ['panko', 'Paniermehl / Panko', 360, 12, 72, 2, 4, 'vegan', 'Getreide & Beilagen'],
  ['vkBrot', 'Vollkornbrot', 210, 7, 38, 1.5, 8, 'vegan', 'Getreide & Beilagen', [50, 'Scheibe']],
  ['wrap', 'Vollkorn-Wrap', 300, 9, 49, 7, 5, 'vegan', 'Getreide & Beilagen', [62, 'Wrap']],
  ['pita', 'Vollkorn-Fladenbrot', 250, 9, 47, 2, 6, 'vegan', 'Getreide & Beilagen', [100, 'Stück']],
  ['burgerbun', 'Vollkorn-Burgerbrötchen', 260, 10, 45, 4, 6, 'vegan', 'Getreide & Beilagen', [75, 'Brötchen']],
  ['reiswaffel', 'Reiswaffeln', 385, 8, 80, 3, 3.5, 'vegan', 'Getreide & Beilagen', [8, 'Waffel']],

  // Gemüse
  ['tomate', 'Tomaten', 18, 1, 3, 0.2, 1.2, 'vegan', 'Gemüse'],
  ['passiert', 'Passierte Tomaten', 30, 1.4, 5, 0.2, 1.3, 'vegan', 'Gemüse'],
  ['dosentomate', 'Gehackte Tomaten (Dose)', 22, 1.2, 3.5, 0.2, 1, 'vegan', 'Gemüse'],
  ['tomatenmark', 'Tomatenmark', 85, 4.5, 15, 0.5, 4, 'vegan', 'Gemüse'],
  ['gurke', 'Gurke', 13, 0.6, 2, 0.2, 0.5, 'vegan', 'Gemüse'],
  ['paprika', 'Paprika', 30, 1, 5, 0.3, 2, 'vegan', 'Gemüse', [160, 'Schote']],
  ['zwiebel', 'Zwiebel', 33, 1.2, 6.5, 0.1, 1.7, 'vegan', 'Gemüse', [80, 'Zwiebel']],
  ['knoblauch', 'Knoblauch', 140, 6, 28, 0.1, 2, 'vegan', 'Gemüse', [5, 'Zehe']],
  ['brokkoli', 'Brokkoli', 34, 3.5, 3, 0.4, 3, 'vegan', 'Gemüse'],
  ['zucchini', 'Zucchini', 20, 1.6, 2.5, 0.4, 1, 'vegan', 'Gemüse'],
  ['spinat', 'Spinat', 23, 2.8, 1, 0.4, 2.5, 'vegan', 'Gemüse'],
  ['salat', 'Blattsalat', 15, 1.2, 2, 0.2, 1.3, 'vegan', 'Gemüse'],
  ['kohl', 'Rot-/Weißkohl', 25, 1.4, 4, 0.2, 2.5, 'vegan', 'Gemüse'],
  ['karotte', 'Karotten', 36, 0.9, 7, 0.2, 3, 'vegan', 'Gemüse'],
  ['champignons', 'Champignons', 22, 3, 0.6, 0.3, 2, 'vegan', 'Gemüse'],
  ['mais', 'Mais (abgetropft)', 85, 2.8, 15, 1.2, 3, 'vegan', 'Gemüse'],
  ['erbsen', 'Erbsen (TK)', 80, 6, 10.5, 0.5, 5, 'vegan', 'Gemüse'],
  ['avocado', 'Avocado', 160, 2, 2, 15, 6.5, 'vegan', 'Gemüse', [140, 'Avocado (ohne Kern)']],
  ['fruehlingszwiebel', 'Frühlingszwiebeln', 30, 1.8, 5, 0.2, 2.5, 'vegan', 'Gemüse'],
  ['asiagemuese', 'Asia-Gemüsemischung (TK)', 35, 2, 5, 0.3, 3, 'vegan', 'Gemüse'],

  // Obst
  ['banane', 'Banane', 93, 1.2, 20, 0.2, 2, 'vegan', 'Obst', [120, 'Banane']],
  ['beeren', 'Beeren (TK)', 45, 1, 7, 0.4, 4, 'vegan', 'Obst'],
  ['apfel', 'Apfel', 54, 0.3, 12, 0.2, 2.4, 'vegan', 'Obst', [180, 'Apfel']],
  ['zitrone', 'Zitronensaft', 25, 0.4, 2.5, 0.2, 0, 'vegan', 'Obst'],

  // Fette, Nüsse, Saucen, Süßes
  ['olivenoel', 'Olivenöl', 884, 0, 0, 100, 0, 'vegan', 'Öle, Nüsse & Saucen'],
  ['rapsoel', 'Rapsöl', 884, 0, 0, 100, 0, 'vegan', 'Öle, Nüsse & Saucen'],
  ['erdnussbutter', 'Erdnussmus', 610, 25, 15, 50, 7, 'vegan', 'Öle, Nüsse & Saucen'],
  ['mandeln', 'Mandeln', 600, 21, 7, 52, 11, 'vegan', 'Öle, Nüsse & Saucen'],
  ['walnuesse', 'Walnüsse', 680, 15, 7, 65, 6, 'vegan', 'Öle, Nüsse & Saucen'],
  ['chia', 'Chiasamen', 490, 17, 8, 31, 34, 'vegan', 'Öle, Nüsse & Saucen'],
  ['tahin', 'Tahin (Sesammus)', 620, 18, 10, 55, 9, 'vegan', 'Öle, Nüsse & Saucen'],
  ['hummus', 'Hummus', 250, 7, 13, 18, 6, 'vegan', 'Öle, Nüsse & Saucen'],
  ['kokosmilch', 'Kokosmilch light', 75, 0.8, 2.5, 7, 0, 'vegan', 'Öle, Nüsse & Saucen'],
  ['sojasosse', 'Sojasoße', 60, 8, 6, 0.1, 0, 'vegan', 'Öle, Nüsse & Saucen'],
  ['ketchup', 'Ketchup (zuckerreduziert)', 60, 1.5, 11, 0.2, 1, 'vegan', 'Öle, Nüsse & Saucen'],
  ['bbq', 'BBQ-Soße', 150, 1, 35, 0.3, 1, 'vegan', 'Öle, Nüsse & Saucen'],
  ['salsa', 'Tomatensalsa', 35, 1.5, 6, 0.3, 1.5, 'vegan', 'Öle, Nüsse & Saucen'],
  ['senf', 'Senf', 90, 6, 5, 4.5, 2, 'vegan', 'Öle, Nüsse & Saucen'],
  ['bruehe', 'Gemüsebrühe (zubereitet)', 5, 0.3, 0.5, 0.2, 0, 'vegan', 'Öle, Nüsse & Saucen'],
  ['honig', 'Honig', 305, 0.4, 76, 0, 0, 'tierisch', 'Öle, Nüsse & Saucen'],
  ['ahornsirup', 'Ahornsirup', 260, 0, 67, 0, 0, 'vegan', 'Öle, Nüsse & Saucen'],
  ['kakao', 'Backkakao (stark entölt)', 300, 20, 11, 11, 30, 'vegan', 'Öle, Nüsse & Saucen'],
  ['zartbitter', 'Zartbitterschokolade (70 %)', 570, 8, 33, 42, 11, 'vegan', 'Öle, Nüsse & Saucen'],
];

export const INGREDIENTS: Ingredient[] = [...rows, ...EXTRA_ROWS].map(([id, name, kcal, p, c, f, fib, diet, group, piece]) => ({
  id, name, kcal, p, c, f, fib, diet, group, unit: group === 'Getränke' ? 'ml' : 'g',
  piece: piece ? { g: piece[0], label: piece[1] } : undefined,
}));

export const ING: Record<string, Ingredient> = Object.fromEntries(INGREDIENTS.map((i) => [i.id, i]));
