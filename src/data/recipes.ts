import { RECIPES_EXTRA_1 } from './recipes-extra-1';
import { RECIPES_EXTRA_2 } from './recipes-extra-2';
/**
 * Startbestand an Rezepten. Mengen gelten für das ganze Rezept (alle Portionen).
 * Nährwerte werden aus den Zutaten berechnet (siehe lib/recipes.ts), damit
 * Skalieren nach Portionen oder Ziel-kcal immer stimmt.
 * Gewürze & Kräuter stehen in "extras" und werden nicht mitgerechnet.
 */
export type RecipeMeal = 'fruehstueck' | 'hauptgericht' | 'snack';
export type ManualTag = 'Klassiker light' | 'Meal Prep' | 'Süß' | 'Budget';

export interface RecipeDef {
  id: string;
  title: string;
  emoji: string;
  meal: RecipeMeal;
  time: number; // Minuten
  servings: number;
  tags?: ManualTag[];
  ingredients: [id: string, grams: number, note?: string][];
  extras?: string[];
  steps: string[];
}

const BASE_RECIPES: RecipeDef[] = [
  // ───────────── Frühstück ─────────────
  {
    id: 'overnight-oats', title: 'Overnight Oats mit Skyr & Beeren', emoji: '🫐', meal: 'fruehstueck', time: 5, servings: 1, tags: ['Meal Prep', 'Süß'],
    ingredients: [['haferflocken', 60], ['skyr', 150], ['milch', 100], ['beeren', 100], ['chia', 10], ['honig', 10]],
    extras: ['Prise Zimt'],
    steps: ['Haferflocken, Chiasamen, Skyr, Milch und Zimt in einem Glas verrühren.', 'Abgedeckt über Nacht (mind. 4 h) in den Kühlschrank stellen.', 'Morgens mit Beeren und Honig toppen.'],
  },
  {
    id: 'protein-pancakes', title: 'Protein-Pancakes', emoji: '🥞', meal: 'fruehstueck', time: 15, servings: 1, tags: ['Süß'],
    ingredients: [['haferflocken', 50], ['ei', 60], ['eiklar', 90], ['banane', 60], ['magerquark', 80], ['rapsoel', 3], ['beeren', 80], ['ahornsirup', 10]],
    extras: ['½ TL Backpulver', 'Prise Salz'],
    steps: ['Haferflocken, Ei, Eiklar, Banane, Quark und Backpulver fein pürieren. 5 Min. quellen lassen.', 'Pfanne mit wenig Öl auspinseln, kleine Pancakes bei mittlerer Hitze ca. 2 Min. pro Seite backen.', 'Mit Beeren und Ahornsirup servieren.'],
  },
  {
    id: 'ruehrei-brot', title: 'Rührei mit Vollkornbrot & Tomate', emoji: '🍳', meal: 'fruehstueck', time: 10, servings: 1, tags: ['Budget'],
    ingredients: [['ei', 180], ['milch', 30], ['olivenoel', 5], ['vkBrot', 100], ['tomate', 150]],
    extras: ['Schnittlauch', 'Salz, Pfeffer'],
    steps: ['Eier mit Milch, Salz und Pfeffer verquirlen.', 'Öl in einer Pfanne erhitzen, Eier bei niedriger Hitze unter Rühren stocken lassen.', 'Mit Schnittlauch bestreuen und mit Brot und Tomaten servieren.'],
  },
  {
    id: 'quark-bowl', title: 'Quark-Bowl Erdnuss-Banane', emoji: '🥜', meal: 'fruehstueck', time: 5, servings: 1, tags: ['Süß'],
    ingredients: [['magerquark', 250], ['milch', 30], ['banane', 100], ['haferflocken', 30], ['erdnussbutter', 15]],
    extras: ['Zimt'],
    steps: ['Quark mit Milch cremig rühren.', 'Banane in Scheiben schneiden.', 'Quark mit Banane, Haferflocken, Erdnussmus und Zimt toppen.'],
  },
  {
    id: 'avocado-toast', title: 'Avocado-Toast mit Spiegelei', emoji: '🥑', meal: 'fruehstueck', time: 10, servings: 1,
    ingredients: [['vkBrot', 90], ['avocado', 60], ['zitrone', 5], ['ei', 120], ['tomate', 80]],
    extras: ['Chiliflocken', 'Salz, Pfeffer'],
    steps: ['Brot toasten.', 'Avocado mit Zitronensaft, Salz und Pfeffer zerdrücken und aufstreichen.', 'Eier in einer beschichteten Pfanne braten, mit Tomatenscheiben auf das Brot legen. Mit Chili bestreuen.'],
  },
  {
    id: 'fruehstueckswrap', title: 'Frühstücks-Wraps zum Mitnehmen', emoji: '🌯', meal: 'fruehstueck', time: 15, servings: 2, tags: ['Meal Prep'],
    ingredients: [['wrap', 124], ['ei', 240], ['eiklar', 100], ['schinken', 60], ['paprika', 100], ['spinat', 60], ['kaeselight', 40], ['rapsoel', 5]],
    extras: ['Salz, Pfeffer, Paprikapulver'],
    steps: ['Paprika würfeln und im Öl 3 Min. anbraten, Spinat zugeben.', 'Eier und Eiklar verquirlen, würzen, in die Pfanne geben und stocken lassen.', 'Rührei mit Schinken und Käse auf die Wraps verteilen, fest einrollen.', 'Tipp: In Alufolie gewickelt 3 Tage im Kühlschrank haltbar, kurz in der Pfanne erwärmen.'],
  },
  {
    id: 'tofu-scramble', title: 'Tofu-Scramble mit Gemüse', emoji: '🌱', meal: 'fruehstueck', time: 15, servings: 2,
    ingredients: [['tofu', 400], ['rapsoel', 10], ['zwiebel', 80], ['paprika', 150], ['spinat', 100], ['vkBrot', 160]],
    extras: ['½ TL Kurkuma', 'Kala Namak (Schwefelsalz) oder Salz', 'Pfeffer'],
    steps: ['Zwiebel und Paprika würfeln und im Öl 4 Min. anbraten.', 'Tofu mit den Händen in die Pfanne zerbröseln, mit Kurkuma, Salz und Pfeffer würzen, 5 Min. braten.', 'Spinat unterheben, bis er zusammenfällt. Mit Brot servieren.'],
  },
  {
    id: 'chia-pudding', title: 'Chia-Pudding mit Beeren', emoji: '🍓', meal: 'fruehstueck', time: 5, servings: 1, tags: ['Meal Prep', 'Süß'],
    ingredients: [['chia', 30], ['sojadrink', 200], ['ahornsirup', 10], ['beeren', 100], ['mandeln', 10]],
    extras: ['Vanille'],
    steps: ['Chiasamen mit Sojadrink, Vanille und Ahornsirup verrühren, nach 10 Min. nochmal umrühren.', 'Über Nacht kühl stellen.', 'Mit Beeren und gehackten Mandeln toppen.'],
  },

  // ───────────── Klassiker light ─────────────
  {
    id: 'protein-burger', title: 'Protein-Burger', emoji: '🍔', meal: 'hauptgericht', time: 25, servings: 2, tags: ['Klassiker light'],
    ingredients: [['burgerbun', 150], ['rinderhack', 250], ['kaeselight', 40], ['salat', 40], ['tomate', 100], ['gurke', 60], ['zwiebel', 40], ['ketchup', 30], ['senf', 10]],
    extras: ['Salz, Pfeffer, Paprikapulver'],
    steps: ['Hack mit Salz, Pfeffer und Paprika würzen, zu 2 flachen Patties formen.', 'In einer heißen Pfanne ohne Öl je Seite 3–4 Min. braten, kurz vor Ende Käse darauflegen.', 'Brötchen aufschneiden und kurz anrösten.', 'Mit Ketchup, Senf, Salat, Tomate, Gurke, Zwiebel und Patty belegen.'],
  },
  {
    id: 'doener-light', title: 'Hähnchen-Döner light', emoji: '🥙', meal: 'hauptgericht', time: 25, servings: 2, tags: ['Klassiker light'],
    ingredients: [['pita', 200], ['haehnchen', 300], ['rapsoel', 8], ['kohl', 150], ['salat', 60], ['tomate', 120], ['zwiebel', 50], ['griechjoghurt', 150], ['knoblauch', 5]],
    extras: ['Döner-/Gyrosgewürz', 'Chiliflocken', 'Salz, Minze'],
    steps: ['Hähnchen in dünne Streifen schneiden, mit Döner-Gewürz und Öl marinieren.', 'Joghurt mit gepresstem Knoblauch, Salz und Minze zur Soße verrühren.', 'Kohl fein hobeln, Salat, Tomate und Zwiebel schneiden.', 'Fleisch in einer sehr heißen Pfanne 5–6 Min. scharf anbraten.', 'Fladenbrot kurz aufbacken, aufschneiden und mit Fleisch, Gemüse, Soße und Chili füllen.'],
  },
  {
    id: 'doener-vegan', title: 'Veganer Döner mit Sojaschnetzeln', emoji: '🥙', meal: 'hauptgericht', time: 30, servings: 2, tags: ['Klassiker light'],
    ingredients: [['pita', 200], ['sojaschnetzel', 80], ['bruehe', 300], ['rapsoel', 15], ['kohl', 150], ['salat', 60], ['tomate', 120], ['zwiebel', 50], ['hummus', 60], ['zitrone', 10]],
    extras: ['Döner-/Gyrosgewürz', 'Chiliflocken'],
    steps: ['Sojaschnetzel 10 Min. in heißer Brühe einweichen, dann kräftig ausdrücken.', 'Mit Döner-Gewürz und Öl in einer heißen Pfanne 6–8 Min. knusprig braten.', 'Hummus mit Zitronensaft und etwas Wasser zur Soße verrühren.', 'Fladenbrot aufbacken und mit Schnetzeln, Gemüse und Soße füllen.'],
  },
  {
    id: 'protein-pizza', title: 'Protein-Pizza mit Quarkteig', emoji: '🍕', meal: 'hauptgericht', time: 35, servings: 2, tags: ['Klassiker light'],
    ingredients: [['mehl', 200], ['magerquark', 200], ['ei', 60], ['olivenoel', 5], ['passiert', 150], ['mozzarella', 125], ['schinken', 100], ['champignons', 120], ['paprika', 100]],
    extras: ['1 TL Backpulver', 'Oregano, Salz'],
    steps: ['Ofen auf 220 °C Ober-/Unterhitze vorheizen.', 'Mehl, Backpulver, Quark, Ei, Öl und eine Prise Salz zu einem glatten Teig kneten.', 'Teig auf Backpapier dünn ausrollen und 8 Min. vorbacken.', 'Mit passierten Tomaten (mit Oregano und Salz gewürzt) bestreichen, belegen, Mozzarella darauf zupfen.', 'Weitere 12–15 Min. backen.'],
  },
  {
    id: 'currywurst', title: 'Currywurst light mit Ofen-Pommes', emoji: '🌭', meal: 'hauptgericht', time: 35, servings: 2, tags: ['Klassiker light'],
    ingredients: [['kartoffeln', 600], ['rapsoel', 10], ['gefluegelwurst', 300], ['ketchup', 120], ['tomatenmark', 20]],
    extras: ['2 TL Currypulver', 'Paprika edelsüß', 'Salz'],
    steps: ['Ofen (oder Airfryer) auf 220 °C vorheizen. Kartoffeln in Stifte schneiden, mit Öl, Salz und Paprika mischen.', 'Pommes 25–30 Min. backen, nach der Hälfte wenden.', 'Würste in einer Pfanne ohne Fett rundum braun braten, in Scheiben schneiden.', 'Ketchup, Tomatenmark, Curry und 3 EL Wasser aufkochen und über die Wurst geben.'],
  },
  {
    id: 'schnitzel', title: 'Puten-Schnitzel mit Kartoffelsalat', emoji: '🥩', meal: 'hauptgericht', time: 35, servings: 2, tags: ['Klassiker light'],
    ingredients: [['pute', 300], ['ei', 60], ['panko', 50], ['rapsoel', 15], ['kartoffeln', 500], ['bruehe', 100], ['gurke', 150], ['zwiebel', 50], ['joghurt', 120], ['senf', 10]],
    extras: ['Dill', 'Essig', 'Salz, Pfeffer'],
    steps: ['Kartoffeln mit Schale 20 Min. kochen, pellen und in Scheiben schneiden.', 'Mit warmer Brühe, fein gehackter Zwiebel, Essig, Salz und Pfeffer mischen, ziehen lassen.', 'Joghurt, Senf, Dill und Gurkenscheiben unterheben.', 'Putenschnitzel flach klopfen, würzen, durch verquirltes Ei ziehen und in Panko wenden.', 'Im Öl pro Seite 3 Min. goldbraun braten (oder 12 Min. bei 200 °C im Airfryer).'],
  },
  {
    id: 'bolognese', title: 'Spaghetti Bolognese', emoji: '🍝', meal: 'hauptgericht', time: 35, servings: 4, tags: ['Klassiker light', 'Meal Prep'],
    ingredients: [['vkNudeln', 320], ['rinderhack', 500], ['olivenoel', 10], ['zwiebel', 120], ['karotte', 150], ['knoblauch', 10], ['passiert', 700], ['tomatenmark', 40], ['parmesan', 30]],
    extras: ['Oregano, Basilikum', 'Salz, Pfeffer', 'Prise Zucker'],
    steps: ['Zwiebel, Karotte und Knoblauch fein würfeln.', 'Hack im Öl krümelig anbraten, Gemüse zugeben und 5 Min. mitbraten.', 'Tomatenmark kurz anrösten, passierte Tomaten und Gewürze zugeben, 20 Min. köcheln.', 'Nudeln nach Packung kochen und mit Soße und Parmesan servieren.'],
  },
  {
    id: 'lasagne', title: 'Lasagne light mit Quark-Béchamel', emoji: '🧀', meal: 'hauptgericht', time: 60, servings: 4, tags: ['Klassiker light', 'Meal Prep'],
    ingredients: [['nudeln', 250, 'Lasagneplatten'], ['rinderhack', 500], ['zwiebel', 100], ['zucchini', 300], ['passiert', 700], ['tomatenmark', 30], ['magerquark', 400], ['milch', 100], ['mozzarella', 125]],
    extras: ['Muskat', 'Oregano', 'Salz, Pfeffer'],
    steps: ['Ofen auf 180 °C Umluft vorheizen.', 'Hack mit Zwiebel anbraten, gewürfelte Zucchini, Tomatenmark und passierte Tomaten zugeben, 10 Min. köcheln.', 'Quark mit Milch, Muskat, Salz und Pfeffer glatt rühren.', 'Abwechselnd Soße, Platten und Quarkcreme schichten, mit Quark abschließen und Mozzarella darauf verteilen.', '35–40 Min. backen.'],
  },
  {
    id: 'chili', title: 'Chili con Carne mit Reis', emoji: '🌶️', meal: 'hauptgericht', time: 40, servings: 4, tags: ['Meal Prep', 'Budget'],
    ingredients: [['rinderhack', 500], ['rapsoel', 10], ['zwiebel', 150], ['paprika', 300], ['tomatenmark', 40], ['dosentomate', 800], ['kidney', 250], ['mais', 200], ['reis', 240]],
    extras: ['Chili, Kreuzkümmel, Paprikapulver', 'Salz, Pfeffer', 'Optional: 1 Stück Zartbitterschokolade'],
    steps: ['Hack im Öl krümelig braten, Zwiebel und Paprika würfeln und mitbraten.', 'Tomatenmark und Gewürze kurz anrösten, Tomaten zugeben.', '20 Min. köcheln, dann Bohnen und Mais zugeben und 5 Min. ziehen lassen.', 'Reis nach Packung kochen und dazu servieren.'],
  },
  {
    id: 'burrito-bowl', title: 'Chicken Burrito Bowl', emoji: '🥗', meal: 'hauptgericht', time: 25, servings: 2,
    ingredients: [['reis', 140], ['haehnchen', 300], ['rapsoel', 5], ['kidney', 120], ['mais', 100], ['paprika', 150], ['salsa', 100], ['avocado', 80], ['griechjoghurt', 80], ['zitrone', 10]],
    extras: ['Taco-Gewürz oder Paprika + Kreuzkümmel', 'Koriander'],
    steps: ['Reis nach Packung kochen.', 'Hähnchen würfeln, würzen und im Öl 6–8 Min. braten. Paprika die letzten 3 Min. mitbraten.', 'Bohnen und Mais abspülen und kurz erwärmen.', 'Alles in Schüsseln anrichten, mit Salsa, Avocado, Joghurt und Limette/Zitrone toppen.'],
  },
  {
    id: 'pulled-chicken-wrap', title: 'BBQ Pulled-Chicken-Wrap', emoji: '🌯', meal: 'hauptgericht', time: 25, servings: 2, tags: ['Klassiker light'],
    ingredients: [['wrap', 124], ['haehnchen', 300], ['bbq', 60], ['kohl', 100], ['karotte', 80], ['joghurt', 60]],
    extras: ['Paprika geräuchert', 'Salz, Pfeffer'],
    steps: ['Hähnchen in Salzwasser 15 Min. gar ziehen lassen, dann mit zwei Gabeln zerrupfen.', 'Mit BBQ-Soße und geräuchertem Paprika mischen.', 'Kohl und Karotte fein raspeln und mit Joghurt zu Coleslaw verrühren.', 'Wraps mit Chicken und Coleslaw füllen und einrollen.'],
  },
  {
    id: 'butter-chicken', title: 'Butter Chicken light', emoji: '🍛', meal: 'hauptgericht', time: 35, servings: 4, tags: ['Meal Prep'],
    ingredients: [['haehnchen', 600], ['griechjoghurt', 150], ['rapsoel', 10], ['zwiebel', 150], ['knoblauch', 10], ['tomatenmark', 30], ['passiert', 400], ['kokosmilch', 200], ['reis', 280]],
    extras: ['2 TL Garam Masala', '1 TL Kurkuma', 'Ingwer', 'Koriander'],
    steps: ['Hähnchen würfeln, mit der Hälfte des Joghurts und 1 TL Garam Masala marinieren.', 'Zwiebel, Knoblauch und Ingwer im Öl andünsten, Tomatenmark und Gewürze kurz rösten.', 'Passierte Tomaten und Kokosmilch zugeben, 10 Min. köcheln.', 'Hähnchen zugeben und 10 Min. gar ziehen lassen, restlichen Joghurt unterrühren.', 'Mit Reis und Koriander servieren.'],
  },
  {
    id: 'gyros-pfanne', title: 'Gyros-Pfanne mit Tzatziki', emoji: '🇬🇷', meal: 'hauptgericht', time: 25, servings: 2, tags: ['Klassiker light'],
    ingredients: [['schweinefilet', 350], ['rapsoel', 10], ['zwiebel', 120], ['paprika', 150], ['griechjoghurt', 200], ['gurke', 150], ['knoblauch', 5], ['reis', 140]],
    extras: ['Gyrosgewürz', 'Salz'],
    steps: ['Reis kochen.', 'Gurke raspeln, ausdrücken und mit Joghurt, Knoblauch und Salz zu Tzatziki verrühren.', 'Fleisch in Streifen schneiden, mit Gyrosgewürz würzen und im Öl scharf anbraten.', 'Zwiebel und Paprika in Streifen zugeben und 4 Min. mitbraten. Mit Reis und Tzatziki servieren.'],
  },
  {
    id: 'fried-rice', title: 'Hähnchen-Fried-Rice', emoji: '🍚', meal: 'hauptgericht', time: 20, servings: 2, tags: ['Budget'],
    ingredients: [['reis', 140, 'am besten vom Vortag gekocht'], ['haehnchen', 250], ['rapsoel', 10], ['ei', 120], ['erbsen', 100], ['karotte', 100], ['fruehlingszwiebel', 30], ['sojasosse', 30]],
    extras: ['Knoblauch, Ingwer', 'Chili'],
    steps: ['Reis kochen und abkühlen lassen (am besten vom Vortag).', 'Hähnchen würfeln und im Öl im Wok anbraten, herausnehmen.', 'Karotte und Erbsen 3 Min. braten, Eier dazugeben und verrühren.', 'Reis, Hähnchen und Sojasoße zugeben, alles 3 Min. scharf braten. Mit Frühlingszwiebeln servieren.'],
  },
  {
    id: 'pad-thai', title: 'Pad Thai mit Garnelen', emoji: '🍤', meal: 'hauptgericht', time: 25, servings: 2,
    ingredients: [['reisnudeln', 140], ['garnelen', 250], ['rapsoel', 10], ['ei', 120], ['asiagemuese', 250], ['fruehlingszwiebel', 30], ['erdnussbutter', 20], ['sojasosse', 30], ['zitrone', 15]],
    extras: ['Chili', 'Knoblauch', 'Koriander'],
    steps: ['Reisnudeln nach Packung einweichen.', 'Erdnussmus, Sojasoße, Limetten-/Zitronensaft und 3 EL Wasser verrühren.', 'Garnelen im Öl 2 Min. braten, herausnehmen. Gemüse 4 Min. braten, Eier dazu und stocken lassen.', 'Nudeln, Soße und Garnelen zugeben, durchschwenken. Mit Frühlingszwiebeln servieren.'],
  },

  // ───────────── High Protein & Fitness ─────────────
  {
    id: 'lachs-ofen', title: 'Lachs mit Süßkartoffel & Brokkoli', emoji: '🐟', meal: 'hauptgericht', time: 35, servings: 2,
    ingredients: [['lachs', 250], ['suesskartoffel', 400], ['brokkoli', 300], ['olivenoel', 10], ['zitrone', 10]],
    extras: ['Salz, Pfeffer, Paprika', 'Dill'],
    steps: ['Ofen auf 200 °C vorheizen. Süßkartoffel würfeln, mit der Hälfte des Öls und Gewürzen aufs Blech geben, 15 Min. backen.', 'Brokkoli und Lachs dazulegen, mit restlichem Öl beträufeln und würzen.', 'Weitere 12–15 Min. backen. Mit Zitrone und Dill servieren.'],
  },
  {
    id: 'thunfisch-pasta', title: 'Schnelle Thunfisch-Pasta', emoji: '🍅', meal: 'hauptgericht', time: 15, servings: 2, tags: ['Budget'],
    ingredients: [['nudeln', 160], ['olivenoel', 8], ['zwiebel', 80], ['knoblauch', 5], ['dosentomate', 400], ['thunfisch', 150], ['parmesan', 15]],
    extras: ['Chili, Oregano', 'Salz, Pfeffer'],
    steps: ['Nudeln kochen.', 'Zwiebel und Knoblauch im Öl andünsten, Tomaten und Gewürze zugeben, 8 Min. köcheln.', 'Thunfisch unterheben und kurz erwärmen.', 'Mit den Nudeln mischen und mit Parmesan servieren.'],
  },
  {
    id: 'haehnchen-reis-prep', title: 'Meal-Prep: Hähnchen, Reis & Brokkoli', emoji: '📦', meal: 'hauptgericht', time: 30, servings: 4, tags: ['Meal Prep', 'Budget'],
    ingredients: [['haehnchen', 800], ['rapsoel', 15], ['sojasosse', 40], ['reis', 320], ['brokkoli', 600]],
    extras: ['Paprika, Knoblauchpulver', 'Salz, Pfeffer'],
    steps: ['Reis kochen.', 'Hähnchen würfeln, mit Gewürzen und Öl in der Pfanne 8–10 Min. braten, mit Sojasoße ablöschen.', 'Brokkoli 4 Min. dämpfen oder kochen.', 'Auf 4 Dosen verteilen – hält 4 Tage im Kühlschrank.'],
  },
  {
    id: 'steak-kartoffeln', title: 'Steak mit Kartoffeln & Kräuterquark', emoji: '🥔', meal: 'hauptgericht', time: 30, servings: 2,
    ingredients: [['steak', 400], ['kartoffeln', 500], ['brokkoli', 300], ['olivenoel', 10], ['magerquark', 150]],
    extras: ['Kräuter (Schnittlauch, Petersilie)', 'Salz, Pfeffer'],
    steps: ['Kartoffeln 20 Min. kochen, Brokkoli die letzten 5 Min. mitgaren.', 'Quark mit Kräutern, Salz und etwas Wasser glatt rühren.', 'Steaks trocken tupfen, im heißen Öl je Seite 2–3 Min. braten, 5 Min. ruhen lassen, dann salzen und pfeffern.'],
  },
  {
    id: 'lowcarb-pfanne', title: 'Low-Carb Hähnchen-Gemüse-Pfanne', emoji: '🥘', meal: 'hauptgericht', time: 20, servings: 2,
    ingredients: [['haehnchen', 400], ['olivenoel', 10], ['zwiebel', 80], ['zucchini', 250], ['paprika', 200], ['champignons', 200], ['frischkaese', 60]],
    extras: ['Italienische Kräuter', 'Salz, Pfeffer'],
    steps: ['Hähnchen würfeln, würzen und im Öl anbraten, herausnehmen.', 'Gemüse schneiden und 6–8 Min. braten.', 'Frischkäse mit 50 ml Wasser einrühren, Hähnchen zurück in die Pfanne geben und kurz köcheln.'],
  },
  {
    id: 'bauernsalat', title: 'Griechischer Salat mit Hähnchen', emoji: '🥗', meal: 'hauptgericht', time: 15, servings: 2,
    ingredients: [['haehnchen', 300], ['olivenoel', 15], ['gurke', 200], ['tomate', 250], ['paprika', 150], ['zwiebel', 50], ['feta', 80]],
    extras: ['Oregano', 'Essig', 'Oliven nach Wahl'],
    steps: ['Hähnchen würfeln, würzen und in 5 g Öl braten.', 'Gemüse grob schneiden, mit restlichem Öl, Essig, Oregano, Salz und Pfeffer mischen.', 'Feta darüberbröseln und Hähnchen dazugeben.'],
  },
  {
    id: 'caesar-wrap', title: 'Chicken-Caesar-Wrap', emoji: '🥬', meal: 'hauptgericht', time: 15, servings: 2,
    ingredients: [['wrap', 124], ['haehnchen', 250], ['salat', 100], ['parmesan', 15], ['griechjoghurt', 80], ['senf', 5], ['zitrone', 10]],
    extras: ['Knoblauch', 'Salz, Pfeffer'],
    steps: ['Hähnchen würzen, ohne Öl in einer beschichteten Pfanne braten und in Streifen schneiden.', 'Joghurt mit Senf, Zitrone, Knoblauch und der Hälfte des Parmesans zum Dressing verrühren.', 'Salat mit Dressing mischen, mit Hähnchen und restlichem Parmesan in die Wraps rollen.'],
  },

  // ───────────── Vegetarisch & Vegan ─────────────
  {
    id: 'linsen-curry', title: 'Rotes Linsen-Curry', emoji: '🍲', meal: 'hauptgericht', time: 30, servings: 4, tags: ['Meal Prep', 'Budget'],
    ingredients: [['rapsoel', 10], ['zwiebel', 150], ['karotte', 200], ['linsen', 250], ['dosentomate', 400], ['kokosmilch', 400], ['spinat', 150], ['reis', 240]],
    extras: ['2 TL Currypaste oder Currypulver', 'Ingwer, Knoblauch', 'Koriander'],
    steps: ['Zwiebel, Knoblauch, Ingwer und Karotte im Öl andünsten, Curry kurz mitrösten.', 'Linsen, Tomaten, Kokosmilch und 400 ml Wasser zugeben, 15–18 Min. köcheln.', 'Spinat unterheben. Mit Reis servieren.'],
  },
  {
    id: 'kichererbsen-pfanne', title: 'Kichererbsen-Spinat-Pfanne mit Feta', emoji: '🧆', meal: 'hauptgericht', time: 15, servings: 2,
    ingredients: [['olivenoel', 10], ['zwiebel', 80], ['kichererbsen', 400], ['tomate', 200], ['spinat', 200], ['feta', 80], ['couscous', 120]],
    extras: ['Kreuzkümmel, Paprika', 'Knoblauch'],
    steps: ['Couscous mit gleicher Menge kochendem Wasser übergießen, 5 Min. quellen lassen.', 'Zwiebel und Knoblauch im Öl andünsten, Kichererbsen und Gewürze 4 Min. mitbraten.', 'Tomaten und Spinat zugeben, bis der Spinat zusammenfällt. Mit Feta bestreuen.'],
  },
  {
    id: 'gnocchi-pfanne', title: 'Gnocchi-Pfanne Tomate-Mozzarella', emoji: '🍅', meal: 'hauptgericht', time: 20, servings: 2,
    ingredients: [['gnocchi', 500], ['olivenoel', 10], ['zwiebel', 60], ['tomate', 250, 'Kirschtomaten'], ['spinat', 100], ['mozzarella', 125]],
    extras: ['Basilikum', 'Salz, Pfeffer'],
    steps: ['Gnocchi im Öl 6–8 Min. goldbraun braten.', 'Zwiebel und halbierte Tomaten zugeben, 3 Min. mitbraten.', 'Spinat unterheben, Mozzarella zupfen und darauf schmelzen lassen. Mit Basilikum servieren.'],
  },
  {
    id: 'tofu-teriyaki', title: 'Teriyaki-Tofu mit Brokkoli', emoji: '🥦', meal: 'hauptgericht', time: 25, servings: 2,
    ingredients: [['tofu', 400], ['rapsoel', 10], ['brokkoli', 300], ['sojasosse', 40], ['ahornsirup', 15], ['reis', 140], ['fruehlingszwiebel', 20]],
    extras: ['Ingwer, Knoblauch', '1 TL Speisestärke', 'Sesam'],
    steps: ['Reis kochen.', 'Tofu trocken tupfen, würfeln und im Öl rundum knusprig braten.', 'Sojasoße, Ahornsirup, Ingwer, Knoblauch, Stärke und 4 EL Wasser verrühren.', 'Brokkoli 4 Min. dämpfen, mit Tofu und Soße in der Pfanne kurz einkochen lassen.'],
  },
  {
    id: 'suesskartoffel-bowl', title: 'Süßkartoffel-Bowl mit Tahin', emoji: '🍠', meal: 'hauptgericht', time: 35, servings: 2,
    ingredients: [['suesskartoffel', 400], ['kichererbsen', 240], ['olivenoel', 10], ['quinoa', 120], ['spinat', 80], ['tahin', 30], ['zitrone', 20]],
    extras: ['Paprika, Kreuzkümmel', 'Salz'],
    steps: ['Ofen auf 200 °C vorheizen. Süßkartoffel würfeln, mit Kichererbsen, Öl und Gewürzen 25 Min. rösten.', 'Quinoa nach Packung kochen.', 'Tahin mit Zitrone, Salz und Wasser zu einem cremigen Dressing rühren.', 'Alles mit Spinat in Schüsseln anrichten.'],
  },
  {
    id: 'shakshuka', title: 'Shakshuka', emoji: '🍳', meal: 'hauptgericht', time: 25, servings: 2, tags: ['Budget'],
    ingredients: [['olivenoel', 10], ['zwiebel', 100], ['paprika', 200], ['dosentomate', 400], ['ei', 300], ['feta', 40], ['vkBrot', 120]],
    extras: ['Kreuzkümmel, Paprika, Chili', 'Petersilie'],
    steps: ['Zwiebel und Paprika im Öl 5 Min. anbraten, Gewürze kurz mitrösten.', 'Tomaten zugeben und 8 Min. einköcheln.', 'Mulden formen, Eier hineinschlagen, Deckel drauf und 6–8 Min. stocken lassen.', 'Mit Feta und Petersilie bestreuen und mit Brot servieren.'],
  },

  // ───────────── Snacks & Süßes ─────────────
  {
    id: 'shake', title: 'Bananen-Erdnuss-Proteinshake', emoji: '🥤', meal: 'snack', time: 3, servings: 1, tags: ['Süß'],
    ingredients: [['whey', 30], ['milch', 300], ['banane', 100], ['erdnussbutter', 10]],
    steps: ['Alles in den Mixer geben und 30 Sek. mixen.'],
  },
  {
    id: 'skyr-schoko', title: 'Schoko-Skyr mit Beeren', emoji: '🍫', meal: 'snack', time: 3, servings: 1, tags: ['Süß'],
    ingredients: [['skyr', 250], ['kakao', 10], ['beeren', 80]],
    extras: ['Süßungsmittel nach Wahl (z. B. Erythrit)'],
    steps: ['Skyr mit Kakao und Süße glatt rühren.', 'Mit Beeren toppen.'],
  },
  {
    id: 'bananenbrot', title: 'Protein-Bananenbrot', emoji: '🍌', meal: 'snack', time: 60, servings: 8, tags: ['Süß', 'Meal Prep'],
    ingredients: [['banane', 300, 'sehr reif'], ['ei', 180], ['magerquark', 250], ['haferflocken', 200], ['whey', 60], ['walnuesse', 40], ['zartbitter', 40]],
    extras: ['1 Pck. Backpulver', 'Zimt'],
    steps: ['Ofen auf 180 °C vorheizen.', 'Bananen zerdrücken, mit Eiern und Quark verrühren.', 'Haferflocken (fein gemahlen), Whey, Backpulver und Zimt unterheben, Nüsse und gehackte Schokolade unterziehen.', 'In eine Kastenform füllen und 45–50 Min. backen. In 8 Scheiben schneiden.'],
  },
  {
    id: 'huettenkaese-snack', title: 'Hüttenkäse mit Gurke & Reiswaffeln', emoji: '🥒', meal: 'snack', time: 5, servings: 1,
    ingredients: [['huettenkaese', 200], ['gurke', 100], ['reiswaffel', 16]],
    extras: ['Schnittlauch', 'Pfeffer'],
    steps: ['Gurke würfeln und mit Hüttenkäse, Schnittlauch und Pfeffer mischen.', 'Auf die Reiswaffeln geben.'],
  },
  {
    id: 'edamame', title: 'Edamame mit Meersalz', emoji: '🫛', meal: 'snack', time: 5, servings: 1,
    ingredients: [['edamame', 200]],
    extras: ['Meersalz', 'Optional: Chiliflocken'],
    steps: ['Edamame 4 Min. in Salzwasser kochen.', 'Abgießen und mit Meersalz bestreuen.'],
  },
  {
    id: 'apfel-pb', title: 'Apfel mit Erdnussmus', emoji: '🍎', meal: 'snack', time: 2, servings: 1, tags: ['Süß'],
    ingredients: [['apfel', 180], ['erdnussbutter', 20]],
    extras: ['Zimt'],
    steps: ['Apfel in Spalten schneiden und mit Erdnussmus zum Dippen servieren.'],
  },
  {
    id: 'hummus-sticks', title: 'Hummus mit Gemüsesticks', emoji: '🥕', meal: 'snack', time: 5, servings: 1,
    ingredients: [['hummus', 80], ['karotte', 100], ['paprika', 100], ['gurke', 100]],
    steps: ['Gemüse in Sticks schneiden und mit Hummus servieren.'],
  },
];

export const RECIPES: RecipeDef[] = [...BASE_RECIPES, ...RECIPES_EXTRA_1, ...RECIPES_EXTRA_2];
