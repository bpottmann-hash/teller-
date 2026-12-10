import {
  Apple, Banana, Bean, Beef, Beer, CakeSlice, Candy, Carrot, Cherry, Citrus, Coffee, Cookie, Croissant, CupSoda, Donut, Drumstick,
  Droplet, Egg, Fish, Grape, Ham, Hamburger, IceCreamCone, LeafyGreen, Martini, Milk, Nut, Package, Pizza, Popcorn, Salad,
  Sandwich, ScanBarcode, Soup, Sprout, Utensils, Wheat, Wine, type LucideIcon,
} from 'lucide-react';
import type { FoodItem } from '../lib/off';

/**
 * Symbol für ein Lebensmittel: Kategorie-Icon auf einer leicht eingefärbten Fläche.
 * Produkte aus Open Food Facts zeigen ihr Packungsfoto, wenn es eins gibt.
 */
const GROUP: Record<string, [LucideIcon, string]> = {
  'Fleisch & Fisch': [Drumstick, '#B0654E'],
  'Ei & Milch': [Milk, '#C9A227'],
  'Pflanzliches Protein': [Bean, '#7E8F2E'],
  'Getreide & Beilagen': [Wheat, '#C08A2E'],
  'Gemüse': [Carrot, '#5E8C4A'],
  'Obst': [Apple, '#B23A63'],
  'Öle, Nüsse & Saucen': [Droplet, '#9A7A2E'],
  'Getränke': [CupSoda, '#3B82C4'],
  'Brot & Frühstück': [Croissant, '#B9802E'],
  'Aufschnitt & Käse': [Ham, '#B5576A'],
  'Fast Food & Fertiggerichte': [Utensils, '#C24A2E'],
  'Snacks & Süßes': [Cookie, '#7A5640'],
};

// Feiner nach Zutat, wo das Gruppen-Symbol daneben läge
const BY_ID: Record<string, LucideIcon> = {
  // Getränke
  kaffee: Coffee, espresso: Coffee, kaffeeMilch: Coffee, cappuccino: Coffee, latte: Coffee, milchkaffee: Coffee, haferCappuccino: Coffee, eiskaffee: Coffee, tee: Coffee,
  bier: Beer, bier0: Beer, radler: Beer, weizen: Beer, weisswein: Wine, rotwein: Wine, sekt: Wine, spritz: Wine, ginTonic: Martini, longdrink: Martini, schnaps: Martini,
  vollmilch: Milk, haferdrink: Milk, mandeldrink: Milk, sojadrink: Milk, buttermilch: Milk, kakaoDrink: Milk, proteindrink: Milk,
  apfelsaft: Citrus, osaft: Citrus, multisaft: Citrus, smoothie: Citrus, apfelschorle: Citrus,
  // Obst
  banane: Banana, beeren: Cherry, heidelbeeren: Cherry, himbeeren: Cherry, erdbeeren: Cherry, trauben: Grape, rosinen: Grape,
  orange: Citrus, mandarine: Citrus, zitrone: Citrus, limette: Citrus,
  // Gemüse
  spinat: LeafyGreen, salat: LeafyGreen, rucola: LeafyGreen, feldsalat: LeafyGreen, kohl: LeafyGreen, lauch: LeafyGreen, fruehlingszwiebel: LeafyGreen, sauerkraut: LeafyGreen,
  brokkoli: Sprout, blumenkohl: Sprout, asiagemuese: Salad, avocado: Salad, gurke: Salad, tomate: Salad, paprika: Salad, zucchini: Salad, aubergine: Salad,
  // Fleisch & Fisch
  lachs: Fish, thunfisch: Fish, garnelen: Fish, kabeljau: Fish, raeucherlachs: Fish, forelle: Fish, seelachs: Fish, thunfischOel: Fish,
  steak: Beef, rinderhack: Beef, hackGemischt: Beef, rindergulasch: Beef, schweinenacken: Beef, schweinefilet: Beef, frikadelle: Beef,
  schinken: Ham, gefluegelwurst: Ham, wiener: Ham, bratwurst: Ham, leberkaese: Ham,
  // Ei & Milch
  ei: Egg, eiklar: Egg,
  // Pflanzlich
  tofu: Sprout, raeuchertofu: Sprout, tempeh: Sprout, seitan: Sprout, sojaschnetzel: Sprout, veggiePatty: Hamburger, falafel: Sprout,
  // Getreide & Brot
  kartoffeln: Utensils, kartoffelnGekocht: Utensils, bratkartoffeln: Utensils, pueree: Utensils, pommesOfen: Utensils, suesskartoffel: Carrot,
  vkBrot: Sandwich, toast: Sandwich, vkToast: Sandwich, mischbrot: Sandwich, broetchen: Sandwich, vkBroetchen: Sandwich, knaecke: Sandwich, wrap: Sandwich, pita: Sandwich, burgerbun: Hamburger, weizentortilla: Sandwich,
  // Öle, Nüsse & Saucen
  mandeln: Nut, walnuesse: Nut, erdnussbutter: Nut, mandelmus: Nut, sesam: Nut, chia: Nut, leinsamen: Nut, kuerbiskerne: Nut,
  // Fast Food
  pizzaMargherita: Pizza, pizzaSalami: Pizza, cheeseburger: Hamburger, bigBurger: Hamburger, chickenBurger: Hamburger, doenerImbiss: Sandwich, duerum: Sandwich, gyrosTeller: Utensils, sushi: Fish, lasagneFertig: Soup,
  // Snacks
  vollmilchschoko: Candy, gummibaerchen: Candy, zartbitter: Candy, popcorn: Popcorn, chips: Popcorn, salzstangen: Popcorn, vanilleeis: IceCreamCone, donut: Donut, kuchen: CakeSlice, kaesekuchen: CakeSlice,
  erdnuesse: Nut, cashews: Nut, studentenfutter: Nut,
};

export function foodIcon(item: Pick<FoodItem, 'key' | 'source' | 'group'>): { Icon: LucideIcon; tint: string } {
  if (item.source === 'eigen') return { Icon: Package, tint: '#2D6A4F' };
  if (item.source === 'openfoodfacts') return { Icon: ScanBarcode, tint: '#6B7F8E' };
  const id = item.key.startsWith('ing:') ? item.key.slice(4) : '';
  const [GroupIcon, tint] = GROUP[item.group ?? ''] ?? [Utensils, '#7C8781'];
  return { Icon: BY_ID[id] ?? GroupIcon, tint };
}

export default function FoodIcon({ item, large }: { item: Pick<FoodItem, 'key' | 'source' | 'group' | 'image' | 'name'>; large?: boolean }) {
  if (item.image) {
    const s = large ? 64 : 40;
    return <img src={item.image} alt="" loading="lazy" width={s} height={s} style={{ width: s, height: s, borderRadius: large ? 16 : 12, objectFit: 'cover', flexShrink: 0, background: 'var(--surface-2)' }} />;
  }
  const { Icon, tint } = foodIcon(item);
  return (
    <span className={`food-icon ${large ? 'lg' : ''}`} style={{ ['--tint' as string]: tint }} aria-hidden="true">
      <Icon size={large ? 28 : 20} strokeWidth={1.9} />
    </span>
  );
}
