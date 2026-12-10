import { memo, useMemo } from 'react';
import { ING } from '../data/ingredients';
import type { Recipe } from '../lib/recipes';
import { useResolvedTheme, type Theme } from '../lib/theme';

/**
 * Generierte Rezeptbilder, solange es kein Foto gibt: das Gericht angerichtet von oben.
 * Je nach Gericht ein Teller, eine Schüssel, eine Pfanne, ein Brett, ein Glas oder eine
 * Auflaufform – darauf die echten Zutaten als erkennbare Formen (Reis mit Körnern,
 * Hähnchen in Scheiben, Brokkoli-Röschen, Spiegelei …), nicht als Konfetti.
 *
 * Ausgabe als SVG-Bild (data-URL): ein einziges Bild-Element pro Karte, das der
 * Browser einmal rastert – die Rezeptliste mit 150 Karten bleibt so flüssig.
 * Alles ist deterministisch (gleiches Rezept = gleiches Bild).
 */

type Rand = () => number;
function rng(seed: string): Rand {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}
const f = (n: number) => Math.round(n * 100) / 100;
const TAU = Math.PI * 2;

type Zone = { x: number; y: number; r: number };

class Pic {
  out: string[] = [];
  rand: Rand;
  constructor(rand: Rand) { this.rand = rand; }
  raw(s: string) { this.out.push(s); }
  between(a: number, b: number) { return a + this.rand() * (b - a); }
  pick<T>(a: readonly T[]): T { return a[Math.floor(this.rand() * a.length) % a.length]; }
  circle(x: number, y: number, r: number, fill: string, more = '') { this.raw(`<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${fill}"${more}/>`); }
  ring(x: number, y: number, r: number, stroke: string, w: number, more = '') { this.raw(`<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="none" stroke="${stroke}" stroke-width="${f(w)}"${more}/>`); }
  ellipse(x: number, y: number, rx: number, ry: number, rot: number, fill: string, more = '') {
    this.raw(`<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(rx)}" ry="${f(ry)}" transform="rotate(${f(rot)} ${f(x)} ${f(y)})" fill="${fill}"${more}/>`);
  }
  /** Rechteck um den Mittelpunkt x,y */
  rect(x: number, y: number, w: number, h: number, rot: number, fill: string, rx = 0, more = '') {
    this.raw(`<rect x="${f(x - w / 2)}" y="${f(y - h / 2)}" width="${f(w)}" height="${f(h)}" rx="${f(rx)}" transform="rotate(${f(rot)} ${f(x)} ${f(y)})" fill="${fill}"${more}/>`);
  }
  path(d: string, fill: string, more = '') { this.raw(`<path d="${d}" fill="${fill}"${more}/>`); }
  line(d: string, stroke: string, w: number, more = '') { this.raw(`<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${f(w)}" stroke-linecap="round" stroke-linejoin="round"${more}/>`); }
  blob(x: number, y: number, r: number, fill: string, wobble = 0.16, more = '') { this.path(blobPath(x, y, r, this.rand, wobble), fill, more); }
  /** Punkte in einer Zone mit Mindestabstand */
  spots(z: Zone, n: number, minD: number): [number, number][] {
    const pts: [number, number][] = [];
    for (let tries = 0; pts.length < n && tries < n * 40; tries++) {
      const a = this.rand() * TAU, d = Math.sqrt(this.rand()) * z.r;
      const x = z.x + Math.cos(a) * d, y = z.y + Math.sin(a) * d;
      if (pts.every(([px, py]) => (px - x) ** 2 + (py - y) ** 2 >= minD * minD)) pts.push([x, y]);
    }
    return pts;
  }
}

function blobPath(cx: number, cy: number, r: number, rand: Rand, wobble = 0.16, n = 10) {
  const pts = Array.from({ length: n }, (_, k) => {
    const a = (k / n) * TAU;
    const rr = r * (1 - wobble / 2 + rand() * wobble);
    return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr];
  });
  let d = `M${f((pts[0][0] + pts[n - 1][0]) / 2)} ${f((pts[0][1] + pts[n - 1][1]) / 2)}`;
  for (let k = 0; k < n; k++) {
    const [x, y] = pts[k];
    const [nx, ny] = pts[(k + 1) % n];
    d += `Q${f(x)} ${f(y)} ${f((x + nx) / 2)} ${f((y + ny) / 2)}`;
  }
  return d + 'Z';
}

/** Farbe aufhellen (+) oder abdunkeln (−), amt −1…1 */
function shade(hex: string, amt: number) {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v: number) => Math.round(amt >= 0 ? v + (255 - v) * amt : v * (1 + amt));
  const r = ch((n >> 16) & 255), g = ch((n >> 8) & 255), b = ch(n & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

// ─────────────────────────── Zutaten → Form & Farbe ───────────────────────────
type Kind =
  | 'grain' | 'pasta' | 'noodle' | 'potato' | 'fries' | 'mash' | 'bread' | 'oats' | 'creamy' | 'cottage' | 'sauce' | 'lentil'
  | 'meat' | 'beef' | 'mince' | 'sausage' | 'patty' | 'ball' | 'nugget' | 'fish' | 'tuna' | 'shrimp' | 'egg' | 'cube' | 'ham' | 'stew'
  | 'legume' | 'pea' | 'corn' | 'leaf' | 'shred' | 'tomato' | 'floret' | 'strip' | 'round' | 'berry' | 'wedge' | 'fcube' | 'avocado'
  | 'mushroom' | 'onion' | 'herb' | 'nut' | 'seed' | 'cheese' | 'mozza' | 'slice' | 'dollop' | 'drizzle' | 'dust' | 'choco' | 'lemon'
  | 'mixveg' | 'none';

const KIND: Record<string, [Kind, string?]> = {
  // Beilagen
  reis: ['grain', '#F6F1E3'], reisGekocht: ['grain', '#F6F1E3'], couscous: ['grain', '#EBD49A'], quinoa: ['grain', '#E5D2A8'], bulgur: ['grain', '#DCC089'],
  nudeln: ['pasta', '#F0C96E'], nudelnGekocht: ['pasta', '#F0C96E'], vkNudeln: ['pasta', '#C9985A'], vkNudelnGekocht: ['pasta', '#C9985A'], spaetzle: ['pasta', '#F2CF6E'], tortellini: ['pasta', '#EFC97A'],
  reisnudeln: ['noodle', '#F2E9D4'], instantnudeln: ['noodle', '#EFD08A'],
  kartoffeln: ['potato', '#EDCB72'], kartoffelnGekocht: ['potato', '#EDCB72'], bratkartoffeln: ['potato', '#E2AA48'], gnocchi: ['potato', '#F2DE9E'], suesskartoffel: ['potato', '#E8833A'],
  pommesOfen: ['fries', '#EDC055'], pueree: ['mash', '#F3E3A6'],
  vkBrot: ['bread', '#A87A4E'], mischbrot: ['bread', '#C09060'], toast: ['bread', '#E6C38C'], vkToast: ['bread', '#C9A06A'], broetchen: ['bread', '#D9A45E'], vkBroetchen: ['bread', '#B98A55'],
  knaecke: ['bread', '#C9A06A'], reiswaffel: ['bread', '#EFE2C2'], pita: ['bread', '#E8C68E'], wrap: ['bread', '#EED9A8'], weizentortilla: ['bread', '#EED9A8'], burgerbun: ['bread', '#D9A04E'],
  haferflocken: ['oats', '#E3CD98'], muesli: ['oats', '#D9BC86'], granola: ['oats', '#C99A55'], cornflakes: ['oats', '#E7B44E'],
  // Milchprodukte & Aufstriche
  skyr: ['creamy', '#F8F7F2'], magerquark: ['creamy', '#F8F6EE'], quark20: ['creamy', '#F7F3E6'], joghurt: ['creamy', '#F7F6F0'], griechjoghurt: ['creamy', '#F7F4EA'],
  joghurt35: ['creamy', '#F7F4EA'], fruchtjoghurt: ['creamy', '#F2D2DA'], sojaghurt: ['creamy', '#F3EFE3'], proteinpudding: ['creamy', '#8A5A3E'],
  huettenkaese: ['cottage', '#F6F3EA'], frischkaese: ['dollop', '#F7F5EE'], frischkaeseVoll: ['dollop', '#F7F5EE'], schmand: ['dollop', '#F6F2E6'], sahne: ['dollop', '#FAF6EC'],
  hummus: ['dollop', '#DFC08C'], tahin: ['drizzle', '#D9B98A'], pesto: ['dollop', '#5E7D2E'], ajvar: ['dollop', '#C9502E'], marmelade: ['dollop', '#B02A3A'],
  mozzarella: ['mozza', '#FBFAF5'], mozzarellaVoll: ['mozza', '#FBFAF5'], feta: ['cube', '#F7F5EE'], halloumi: ['cube', '#EBD9A8'],
  parmesan: ['cheese', '#F2E8C4'], kaeselight: ['cheese', '#F2DE93'], gouda: ['slice', '#F2D27A'], emmentaler: ['slice', '#F3E3A0'], camembert: ['slice', '#F7F1DE'],
  ei: ['egg'],
  // Fleisch & Fisch
  haehnchen: ['meat', '#E2AE78'], pute: ['meat', '#E8BC8C'], haehnchenschenkel: ['meat', '#D59A5E'], schweinefilet: ['meat', '#D9A07A'], schweinenacken: ['meat', '#C98A62'],
  schnitzelPaniert: ['meat', '#D9A24E'], seitan: ['meat', '#B98A5E'], steak: ['beef', '#8E4B3A'], rindergulasch: ['stew', '#8A3E2C'],
  rinderhack: ['mince', '#7A4A36'], putenhack: ['mince', '#B98B66'], hackGemischt: ['mince', '#8A553E'], sojaschnetzel: ['mince', '#A07850'],
  frikadelle: ['patty', '#8A553E'], veggiePatty: ['patty', '#8E7A4A'], falafel: ['ball', '#9C7A3E'], nuggets: ['nugget', '#D9A24E'],
  gefluegelwurst: ['sausage', '#D9946A'], bratwurst: ['sausage', '#C9805A'], wiener: ['sausage', '#D98A6A'],
  schinken: ['ham', '#EBA3A0'], speck: ['ham', '#C9605A'], salami: ['ham', '#B5404A'], putenaufschnitt: ['ham', '#F0C8B0'], leberkaese: ['ham', '#D9A0A0'], raeucherlachs: ['ham', '#F2885E'],
  lachs: ['fish', '#F08A64'], forelle: ['fish', '#E8A07A'], kabeljau: ['fish', '#F1E1C4'], seelachs: ['fish', '#EFDDBE'],
  thunfisch: ['tuna', '#C9A48A'], thunfischOel: ['tuna', '#C9A48A'], garnelen: ['shrimp', '#F29A74'],
  tofu: ['cube', '#EFE3C2'], raeuchertofu: ['cube', '#C99A5E'], tempeh: ['cube', '#C9A46A'],
  // Hülsenfrüchte
  kidney: ['legume', '#8A2E2E'], kichererbsen: ['legume', '#D9B56E'], weisseBohnen: ['legume', '#EFE8D6'], edamame: ['legume', '#7DAA4E'],
  linsen: ['lentil', '#D8763A'], linsenDose: ['lentil', '#7A5A3A'], erbsen: ['pea', '#7CB342'], mais: ['corn', '#F2C230'], oliven: ['pea', '#4A4A32'],
  // Gemüse
  tomate: ['tomato', '#D9412B'], passiert: ['sauce', '#C33A26'], dosentomate: ['sauce', '#C9402A'], tomatensosse: ['sauce', '#C33A26'], salsa: ['sauce', '#D9512E'],
  gurke: ['round', '#8DBF5A'], zucchini: ['round', '#5E8C3A'], karotte: ['round', '#EE8A2E'], radieschen: ['round', '#D94A6A'], aubergine: ['round', '#5A3A5E'],
  rotebete: ['round', '#8E2348'], lauch: ['round', '#B9D08A'], sellerie: ['round', '#B9CC8A'], kuerbis: ['sauce', '#E8892E'],
  paprika: ['strip', '#D9412B'], spargel: ['strip', '#9CB85A'], bohnenGruen: ['strip', '#5E8C3A'], asiagemuese: ['mixveg'], fruehlingszwiebel: ['herb', '#6EA34A'],
  brokkoli: ['floret', '#4F7F3A'], blumenkohl: ['floret', '#EFE7D2'],
  spinat: ['leaf', '#3F6B35'], salat: ['leaf', '#7BAA52'], rucola: ['leaf', '#4E7D3A'], feldsalat: ['leaf', '#3F6B35'], kohl: ['shred', '#C9D9A0'], sauerkraut: ['shred', '#E9E2B0'],
  zwiebel: ['onion', '#B98AB0'], champignons: ['mushroom', '#C9A989'], avocado: ['avocado', '#A9C964'],
  // Obst
  beeren: ['berry', '#5B3E86'], heidelbeeren: ['berry', '#3E3A78'], himbeeren: ['berry', '#C2304A'], erdbeeren: ['berry', '#D9304A'], trauben: ['berry', '#9CC25A'],
  banane: ['round', '#F6E7A8'], kiwi: ['round', '#8DBA3A'], apfel: ['wedge', '#F3EDC9'], birne: ['wedge', '#EFE8B0'], orange: ['wedge', '#F29A2E'], mandarine: ['wedge', '#F2A23E'],
  pfirsich: ['wedge', '#F2B07A'], mango: ['fcube', '#F2A93B'], ananas: ['fcube', '#F2CF5B'], melone: ['fcube', '#F2A08A'], datteln: ['nut', '#6E3E22'], rosinen: ['seed', '#5A3A2A'],
  zitrone: ['lemon', '#F2D24E'], limette: ['lemon', '#9CC24A'],
  // Nüsse, Saaten, Saucen, Süßes
  mandeln: ['nut', '#C08A5A'], walnuesse: ['nut', '#A87A4E'], cashews: ['nut', '#E9D2A0'], erdnuesse: ['nut', '#C9925A'],
  kuerbiskerne: ['seed', '#4E6B3A'], chia: ['seed', '#3A3A3A'], leinsamen: ['seed', '#8A5A3A'], sesam: ['seed', '#F2E3C2'], kokosraspel: ['seed', '#FAF7EE'],
  erdnussbutter: ['drizzle', '#C9894A'], mandelmus: ['drizzle', '#C9A07A'], honig: ['drizzle', '#E9B23A'], ahornsirup: ['drizzle', '#C9842E'], bbq: ['drizzle', '#6E2E22'],
  teriyaki: ['drizzle', '#5A2E1E'], ketchup: ['drizzle', '#C8281E'], ketchupNormal: ['drizzle', '#C8281E'], mayo: ['drizzle', '#F6EFD6'], balsamico: ['drizzle', '#3A2418'],
  nussnougat: ['drizzle', '#5B3A2C'], kakao: ['dust', '#5B3A2C'], zartbitter: ['choco', '#4A2E22'], vollmilchschoko: ['choco', '#7A4E32'],
};
// unsichtbare Zutaten (Öl, Gewürze, Flüssigkeiten, Teigzutaten)
for (const id of ['olivenoel', 'rapsoel', 'kokosoel', 'butter', 'margarine', 'bruehe', 'knoblauch', 'ingwer', 'sojasosse', 'senf', 'currypaste', 'tomatenmark', 'zucker', 'mehl', 'mehl405', 'panko',
  'milch', 'vollmilch', 'sojadrink', 'haferdrink', 'mandeldrink', 'kokosmilch', 'kochsahne', 'whey', 'erbsenprotein', 'eiklar', 'espresso', 'kaffee']) KIND[id] = ['none'];

const GROUP_FALLBACK: Record<string, [Kind, string]> = {
  'Gemüse': ['round', '#8DAA62'], 'Obst': ['berry', '#B23A63'], 'Fleisch & Fisch': ['meat', '#C98A62'], 'Getreide & Beilagen': ['grain', '#E9D7A8'],
  'Ei & Milch': ['dollop', '#F7F4EA'], 'Pflanzliches Protein': ['cube', '#D9C9A0'], 'Öle, Nüsse & Saucen': ['none', '#000'], 'Snacks & Süßes': ['choco', '#6B4A3A'],
  'Brot & Frühstück': ['bread', '#D9A45E'], 'Aufschnitt & Käse': ['slice', '#F2D27A'],
};

type Item = { id: string; g: number; kind: Kind; color: string };
const CARB = new Set<Kind>(['grain', 'pasta', 'noodle', 'potato', 'fries', 'mash', 'bread', 'oats']);
const PROT = new Set<Kind>(['meat', 'beef', 'mince', 'sausage', 'patty', 'ball', 'nugget', 'fish', 'tuna', 'shrimp', 'egg', 'cube', 'ham', 'stew', 'legume', 'lentil', 'mozza', 'slice', 'cottage']);
const VEG = new Set<Kind>(['leaf', 'shred', 'tomato', 'floret', 'strip', 'round', 'berry', 'wedge', 'fcube', 'avocado', 'mushroom', 'onion', 'mixveg', 'pea', 'corn']);
const TOP = new Set<Kind>(['herb', 'nut', 'seed', 'cheese', 'dollop', 'drizzle', 'dust', 'choco', 'lemon']);

function items(r: Recipe): Item[] {
  return r.ingredients.map(([id, g]) => {
    const k = KIND[id];
    const [kind, color] = k ? [k[0], k[1] ?? '#C98A4A'] : GROUP_FALLBACK[ING[id]?.group ?? ''] ?? ['none', '#000'];
    return { id, g, kind, color } as Item;
  }).filter((i) => i.kind !== 'none').sort((a, b) => b.g - a.g);
}

// ─────────────────────────── einzelne Stücke ───────────────────────────
type Style = { sausage?: 'whole' | 'slices'; egg?: 'fried' | 'half' | 'scrambled'; pasta?: 'nest' | 'short' | 'spaetzle'; mince?: 'crumble' | 'ball' | 'kofta' | 'patty'; meat?: 'slices' | 'breaded' | 'strips'; potato?: 'chunks' | 'slices' | 'fries' | 'mash'; fishBreaded?: boolean };

const ROUND_INNER: Record<string, [string, string?]> = {
  gurke: ['#DDEFC0', '#B9D98A'], zucchini: ['#E6EDC4', '#C9D99A'], karotte: ['#F6A85A'], radieschen: ['#FBF4F0'], aubergine: ['#EDE3C4'],
  rotebete: ['#B03A62'], lauch: ['#E8F0CF'], sellerie: ['#E3EBC6'], banane: ['#FBF2CC', '#D9C07A'], kiwi: ['#B9D96A', '#2E2E22'],
};

const SH = 'rgba(27,36,32,.13)';
function piece(p: Pic, it: Item, x: number, y: number, s: number, st: Style) {
  const rot = p.between(0, 180);
  const c = it.color;
  // weicher Schatten: hebt helle Zutaten (Ei, Mozzarella, Fisch) vom Teller ab
  const sx = x + 0.45 * s, sy = y + 0.75 * s;
  switch (it.kind) {
    case 'meat': if (st.meat !== 'strips') p.ellipse(sx, sy, (st.meat === 'breaded' ? 7.5 : 5.6) * s, (st.meat === 'breaded' ? 6.5 : 2.6) * s, st.meat === 'breaded' ? 0 : rot, SH); break;
    case 'beef': case 'sausage': p.ellipse(sx, sy, 5.4 * s, 2.5 * s, rot, SH); break;
    case 'egg':
      if (st.egg === 'fried') p.circle(sx, sy, 6.4 * s, SH);
      else if (st.egg !== 'scrambled') p.ellipse(sx, sy, 4.4 * s, 3.3 * s, rot, SH);
      break;
    case 'fish': p.ellipse(sx, sy, 9 * s, 4.8 * s, rot, SH); break;
    case 'mozza': case 'ball': case 'tomato': p.circle(sx, sy, 3.4 * s, SH); break;
    case 'patty': p.circle(sx, sy, 6.4 * s, SH); break;
    case 'dollop': p.circle(sx, sy, 4.4 * s, SH); break;
    case 'cube': p.rect(sx, sy, 4.6 * s, 4.6 * s, rot, SH, 1 * s); break;
    case 'slice': p.rect(sx, sy, 8 * s, 8 * s, rot, SH, 0.8 * s); break;
    case 'round': case 'nugget': p.circle(sx, sy, 3 * s, SH); break;
  }
  switch (it.kind) {
    case 'meat': {
      if (st.meat === 'breaded') { p.blob(x, y, 7.5 * s, '#D9A24E', 0.22); p.blob(x, y, 6.2 * s, '#E3B45E', 0.2); for (let i = 0; i < 7; i++) p.circle(x + p.between(-5, 5) * s, y + p.between(-4, 4) * s, 0.45 * s, '#B9782E'); return; }
      if (st.meat === 'strips') { p.rect(x, y, 8 * s, 2.6 * s, rot, c, 1.2 * s); return; }
      p.raw(`<g transform="rotate(${f(rot)} ${f(x)} ${f(y)})">`);
      p.rect(x, y, 11 * s, 5 * s, 0, c, 2.2 * s);
      p.rect(x, y - 1.3 * s, 9 * s, 1.1 * s, 0, 'rgba(255,255,255,.22)', 0.5 * s);
      for (const i of [-1, 0, 1]) p.line(`M${f(x + i * 3 * s - 1.1 * s)} ${f(y - 2 * s)}L${f(x + i * 3 * s + 1.1 * s)} ${f(y + 2 * s)}`, 'rgba(110,60,30,.38)', 0.7 * s);
      p.raw('</g>');
      return;
    }
    case 'beef': p.rect(x, y, 10.5 * s, 5 * s, rot, c, 1.6 * s); p.rect(x, y, 8 * s, 2.8 * s, rot, '#C66E5C', 1.2 * s); return;
    case 'stew': p.blob(x, y, 2.8 * s, c, 0.3); p.circle(x - 0.7 * s, y - 0.8 * s, 0.9 * s, 'rgba(255,255,255,.12)'); return;
    case 'mince':
      if (st.mince === 'ball') { p.circle(x, y, 3.3 * s, c); p.circle(x - 1 * s, y - 1 * s, 1.3 * s, 'rgba(255,255,255,.14)'); return; }
      if (st.mince === 'kofta') { p.rect(x, y, 8.5 * s, 3.3 * s, rot, c, 1.65 * s); p.rect(x, y, 6 * s, 0.9 * s, rot, 'rgba(255,255,255,.12)', 0.45 * s); return; }
      if (st.mince === 'patty') { p.blob(x, y, 6 * s, c, 0.12); p.blob(x - 1 * s, y - 1 * s, 3.4 * s, 'rgba(255,255,255,.1)'); return; }
      for (let i = 0; i < 4; i++) p.circle(x + p.between(-2.2, 2.2) * s, y + p.between(-2.2, 2.2) * s, p.between(1.1, 2) * s, i % 2 ? c : shade(c, -0.15));
      return;
    case 'patty': p.blob(x, y, 6.5 * s, c, 0.12); for (let i = 0; i < 6; i++) p.circle(x + p.between(-4, 4) * s, y + p.between(-4, 4) * s, 0.6 * s, shade(c, -0.3)); return;
    case 'ball': p.circle(x, y, 3.3 * s, c); p.circle(x - 1 * s, y - 1 * s, 1.3 * s, 'rgba(255,255,255,.16)'); return;
    case 'nugget': p.blob(x, y, 3.8 * s, '#D9A24E', 0.3); for (let i = 0; i < 4; i++) p.circle(x + p.between(-2.4, 2.4) * s, y + p.between(-2.4, 2.4) * s, 0.4 * s, '#B9782E'); return;
    case 'sausage':
      if (st.sausage === 'slices') { p.circle(x, y, 2.6 * s, shade(c, -0.15)); p.circle(x, y, 2 * s, shade(c, 0.2)); return; }
      p.rect(x, y, 15 * s, 4.6 * s, rot, c, 2.3 * s);
      p.rect(x, y - 0.4 * s, 11 * s, 1 * s, rot, 'rgba(255,255,255,.2)', 0.5 * s);
      return;
    case 'fish': {
      const col = st.fishBreaded ? '#DDA64C' : c;
      p.ellipse(x, y, 9 * s, 4.8 * s, rot, col);
      if (!st.fishBreaded && (it.id === 'lachs' || it.id === 'forelle')) {
        p.raw(`<g transform="rotate(${f(rot)} ${f(x)} ${f(y)})">`);
        for (const i of [-4, -1, 2, 5]) p.line(`M${f(x + i * s)} ${f(y - 4 * s)}Q${f(x + (i + 1.6) * s)} ${f(y)} ${f(x + i * s)} ${f(y + 4 * s)}`, 'rgba(255,240,230,.55)', 0.6 * s);
        p.raw('</g>');
      } else if (st.fishBreaded) for (let i = 0; i < 8; i++) p.circle(x + p.between(-6, 6) * s, y + p.between(-2.5, 2.5) * s, 0.4 * s, '#B9782E');
      return;
    }
    case 'tuna': for (let i = 0; i < 3; i++) p.blob(x + p.between(-1.8, 1.8) * s, y + p.between(-1.8, 1.8) * s, p.between(1.3, 2) * s, i ? c : shade(c, 0.2), 0.4); return;
    case 'shrimp':
      p.line(`M${f(x - 3 * s)} ${f(y + 0.5 * s)}A${f(3 * s)} ${f(3 * s)} 0 1 1 ${f(x + 2.4 * s)} ${f(y + 2 * s)}`, c, 2.6 * s);
      p.line(`M${f(x - 3 * s)} ${f(y + 0.5 * s)}A${f(3 * s)} ${f(3 * s)} 0 0 1 ${f(x)} ${f(y - 2.5 * s)}`, shade(c, 0.35), 0.8 * s);
      p.circle(x + 2.6 * s, y + 2.3 * s, 1 * s, '#E2704E');
      return;
    case 'egg':
      if (st.egg === 'scrambled') { for (let i = 0; i < 4; i++) p.blob(x + p.between(-2.6, 2.6) * s, y + p.between(-2.6, 2.6) * s, p.between(1.8, 2.8) * s, p.pick(['#F5D25A', '#F2C14E', '#F7DC72']), 0.35); return; }
      if (st.egg === 'fried') { p.blob(x, y, 6.6 * s, '#FFFFFF', 0.28); p.circle(x + 0.4 * s, y + 0.3 * s, 2.7 * s, '#F4AE1E'); p.circle(x - 0.4 * s, y - 0.5 * s, 0.9 * s, 'rgba(255,255,255,.55)'); return; }
      p.ellipse(x, y, 4.4 * s, 3.3 * s, rot, '#FFFFFF'); p.circle(x, y, 1.9 * s, '#F4B524');
      return;
    case 'cube': p.rect(x, y, 4.6 * s, 4.6 * s, rot, c, 1 * s); p.rect(x - 0.6 * s, y - 0.6 * s, 2.4 * s, 2.4 * s, rot, 'rgba(255,255,255,.22)', 0.6 * s); return;
    case 'ham': p.blob(x, y, 4 * s, c, 0.45); p.blob(x + 0.6 * s, y + 0.4 * s, 2.4 * s, shade(c, 0.25), 0.4); return;
    case 'legume':
      if (it.id === 'edamame') { p.rect(x, y, 6.6 * s, 2.7 * s, rot, c, 1.35 * s); return; }
      if (it.id === 'kichererbsen' || it.id === 'weisseBohnen') { p.circle(x, y, 1.5 * s, c); p.circle(x - 0.4 * s, y - 0.4 * s, 0.5 * s, 'rgba(255,255,255,.4)'); return; }
      p.ellipse(x, y, 1.8 * s, 1.15 * s, rot, c); p.ellipse(x - 0.3 * s, y - 0.3 * s, 0.8 * s, 0.4 * s, rot, 'rgba(255,255,255,.2)');
      return;
    case 'lentil': p.circle(x, y, 0.8 * s, c); return;
    case 'pea': p.circle(x, y, 1.2 * s, c); p.circle(x - 0.35 * s, y - 0.35 * s, 0.4 * s, 'rgba(255,255,255,.35)'); return;
    case 'corn': p.rect(x, y, 1.6 * s, 1.6 * s, rot, c, 0.45 * s); return;
    case 'leaf': {
      const col = p.pick([c, shade(c, 0.12), shade(c, -0.12)]);
      p.ellipse(x, y, 4.8 * s, 2.3 * s, rot, col);
      const a = (rot * Math.PI) / 180;
      p.line(`M${f(x - Math.cos(a) * 4 * s)} ${f(y - Math.sin(a) * 4 * s)}L${f(x + Math.cos(a) * 4 * s)} ${f(y + Math.sin(a) * 4 * s)}`, shade(col, 0.25), 0.4 * s);
      return;
    }
    case 'shred': { const a = p.between(0, TAU); p.line(`M${f(x)} ${f(y)}q${f(Math.cos(a) * 3 * s)} ${f(Math.sin(a) * 3 * s)} ${f(Math.cos(a + 1) * 5 * s)} ${f(Math.sin(a + 1) * 5 * s)}`, p.pick([c, shade(c, 0.2)]), 0.9 * s); return; }
    case 'tomato':
      p.circle(x, y, 3.3 * s, c); p.circle(x, y, 2.4 * s, '#E9654A');
      for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + rot; p.ellipse(x + Math.cos(a) * 1.2 * s, y + Math.sin(a) * 1.2 * s, 0.55 * s, 0.35 * s, (a * 180) / Math.PI, '#F7D58C'); }
      return;
    case 'floret':
      if (it.id === 'blumenkohl') { for (let i = 0; i < 5; i++) p.circle(x + p.between(-1.8, 1.8) * s, y + p.between(-1.8, 1.8) * s, 1.7 * s, i % 2 ? '#F2ECD9' : '#E6DEC4'); return; }
      p.rect(x + 1.6 * s, y + 1.6 * s, 1.6 * s, 3.4 * s, -45, '#8DB35A', 0.6 * s);
      for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; p.circle(x + Math.cos(a) * 1.5 * s, y + Math.sin(a) * 1.5 * s, 1.7 * s, i % 2 ? c : shade(c, 0.15)); }
      p.circle(x, y, 1.4 * s, shade(c, -0.12));
      return;
    case 'strip': {
      const col = it.id === 'paprika' ? p.pick(['#D9412B', '#D9412B', '#F2B630', '#6E9C3E']) : c;
      p.rect(x, y, (it.id === 'spargel' ? 12 : 8) * s, 2.3 * s, rot, col, 1.1 * s);
      return;
    }
    case 'round': {
      const [inner, dots] = ROUND_INNER[it.id] ?? [shade(c, 0.35)];
      p.circle(x, y, 2.9 * s, c); p.circle(x, y, 2.1 * s, inner);
      if (dots) for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; p.circle(x + Math.cos(a) * 1.1 * s, y + Math.sin(a) * 1.1 * s, 0.28 * s, dots); }
      return;
    }
    case 'berry': {
      const col = it.id === 'beeren' ? p.pick(['#3E3A78', '#C2304A', '#7A2E5A', '#3E3A78']) : c;
      const r = (it.id === 'erdbeeren' ? 2.5 : p.between(1.6, 2.1)) * s;
      p.circle(x, y, r, col); p.circle(x - r * 0.35, y - r * 0.35, r * 0.3, 'rgba(255,255,255,.3)');
      return;
    }
    case 'wedge': {
      const skin = it.id === 'apfel' ? p.pick(['#C9493A', '#9CB84A']) : shade(c, -0.25);
      p.raw(`<g transform="rotate(${f(rot)} ${f(x)} ${f(y)})">`);
      p.path(`M${f(x - 4.5 * s)} ${f(y)}Q${f(x)} ${f(y - 5 * s)} ${f(x + 4.5 * s)} ${f(y)}Z`, skin);
      p.path(`M${f(x - 3.8 * s)} ${f(y - 0.1 * s)}Q${f(x)} ${f(y - 4 * s)} ${f(x + 3.8 * s)} ${f(y - 0.1 * s)}Z`, c);
      p.raw('</g>');
      return;
    }
    case 'fcube': p.rect(x, y, 3.8 * s, 3.8 * s, rot, c, 0.9 * s); p.rect(x - 0.5 * s, y - 0.5 * s, 1.8 * s, 1.8 * s, rot, 'rgba(255,255,255,.25)', 0.5 * s); return;
    case 'avocado':
      p.ellipse(x, y, 5.6 * s, 2.2 * s, rot, '#5E7D2E'); p.ellipse(x, y, 5 * s, 1.7 * s, rot, c); p.ellipse(x, y, 3.6 * s, 0.9 * s, rot, '#D3E39A');
      return;
    case 'mushroom':
      p.raw(`<g transform="rotate(${f(rot)} ${f(x)} ${f(y)})">`);
      p.path(`M${f(x - 3.2 * s)} ${f(y)}A${f(3.2 * s)} ${f(3 * s)} 0 0 1 ${f(x + 3.2 * s)} ${f(y)}Z`, '#B99272');
      p.rect(x, y + 1 * s, 2 * s, 2.6 * s, 0, '#E9DCC6', 0.6 * s);
      p.path(`M${f(x - 2.6 * s)} ${f(y)}A${f(2.6 * s)} ${f(2.2 * s)} 0 0 1 ${f(x + 2.6 * s)} ${f(y)}Z`, '#E9DCC6');
      p.raw('</g>');
      return;
    case 'onion': p.ring(x, y, p.between(1.8, 2.8) * s, c, 0.75 * s); return;
    case 'herb': p.ring(x, y, 0.9 * s, c, 0.55 * s); return;
    case 'nut': p.ellipse(x, y, 1.8 * s, 1.15 * s, rot, c); p.ellipse(x - 0.3 * s, y - 0.3 * s, 0.9 * s, 0.4 * s, rot, 'rgba(255,255,255,.22)'); return;
    case 'seed': p.ellipse(x, y, 0.55 * s, 0.35 * s, rot, c); return;
    case 'cheese': p.rect(x, y, 2.6 * s, 0.75 * s, rot, c, 0.35 * s); return;
    case 'mozza': p.circle(x, y, 3.4 * s, c); p.circle(x + 0.6 * s, y + 0.6 * s, 2.4 * s, '#F1EFE6'); return;
    case 'slice':
      p.rect(x, y, 8 * s, 8 * s, rot, c, 0.8 * s);
      if (it.id === 'emmentaler') for (let i = 0; i < 3; i++) p.circle(x + p.between(-2.5, 2.5) * s, y + p.between(-2.5, 2.5) * s, 0.8 * s, shade(c, -0.12));
      return;
    case 'cottage': for (let i = 0; i < 3; i++) p.circle(x + p.between(-1.5, 1.5) * s, y + p.between(-1.5, 1.5) * s, p.between(0.8, 1.3) * s, i ? c : '#E9E4D6'); return;
    case 'dollop':
      p.blob(x, y, 4.4 * s, c, 0.2);
      p.line(`M${f(x - 2 * s)} ${f(y + 0.5 * s)}Q${f(x)} ${f(y - 2.4 * s)} ${f(x + 2 * s)} ${f(y)}`, shade(c, c > '#C' ? -0.1 : 0.2), 0.6 * s);
      return;
    case 'choco': p.rect(x, y, 1.9 * s, 1.9 * s, rot, c, 0.4 * s); return;
    case 'lemon':
      p.raw(`<g transform="rotate(${f(rot)} ${f(x)} ${f(y)})">`);
      p.path(`M${f(x - 4 * s)} ${f(y)}A${f(4 * s)} ${f(4 * s)} 0 0 1 ${f(x + 4 * s)} ${f(y)}Z`, shade(c, -0.12));
      p.path(`M${f(x - 3.2 * s)} ${f(y)}A${f(3.2 * s)} ${f(3.2 * s)} 0 0 1 ${f(x + 3.2 * s)} ${f(y)}Z`, shade(c, 0.35));
      for (const a of [-0.6, 0, 0.6]) p.line(`M${f(x)} ${f(y)}L${f(x + Math.sin(a) * 2.8 * s)} ${f(y - Math.cos(a) * 2.8 * s)}`, shade(c, 0.6), 0.35 * s);
      p.raw('</g>');
      return;
    case 'mixveg':
      piece(p, { ...it, kind: 'strip', id: 'mix', color: p.pick(['#EE8A2E', '#D9412B', '#5E8C3A', '#F2B630']) }, x, y, s * 0.85, st);
      return;
    default:
      p.circle(x, y, 2 * s, c);
  }
}

/** Mehrere Stücke einer Zutat in einer Zone */
function pieces(p: Pic, it: Item, z: Zone, st: Style, density = 1) {
  const area = z.r * z.r;
  // [Stücke je 100 Flächeneinheiten, Mindestabstand, Größe]
  const per: Partial<Record<Kind, [number, number, number]>> = {
    meat: [2.6, 4.6, 1.15], beef: [2.6, 4.6, 1.15], stew: [6, 3, 1.1], mince: [7, 2.8, 1], sausage: [1.3, 5.5, 1], patty: [1.3, 9, 1.05], ball: [3.2, 5.4, 1.05], nugget: [3.5, 5.4, 1.05],
    fish: [0.65, 10, 1.3], tuna: [5, 3, 1.1], shrimp: [4, 4.6, 1.05], egg: [1.8, 7.5, 1.15], cube: [4, 4, 1.1], ham: [2.6, 4.6, 1.15], legume: [14, 2.3, 1.05], lentil: [32, 1.3, 1],
    pea: [12, 2.2, 1.05], corn: [12, 2, 1.05], leaf: [6, 3.2, 1.1], shred: [12, 2, 1], tomato: [3.2, 4.8, 1.15], floret: [3.2, 4.8, 1.2], strip: [6, 2.8, 1.05], round: [4.5, 4.2, 1.1],
    berry: [9, 3, 1.05], wedge: [2.6, 5, 1.1], fcube: [6, 3.3, 1.05], avocado: [2.6, 3.4, 1.15], mushroom: [4, 4.2, 1.1], onion: [2.6, 3.4, 1], herb: [8, 2, 1],
    nut: [6, 2.8, 1.05], seed: [26, 1.2, 1], cheese: [14, 1.7, 1], mozza: [2.6, 5.6, 1.1], slice: [1.3, 7, 1.1], cottage: [9, 2.4, 1], dollop: [0.65, 9, 1.1], choco: [8, 2.3, 1], mixveg: [6, 2.8, 1.05],
  };
  const [d, minD, size] = per[it.kind] ?? [4, 3.5, 1];
  let n = Math.max(1, Math.round((d * area / 100) * density));
  let minDist = minD;
  if (it.kind === 'egg' && st.egg === 'fried') { n = Math.max(1, Math.round(n / 2.5)); minDist = 12; }
  let sz = size;
  if (it.kind === 'meat' && st.meat === 'breaded') { n = Math.max(1, Math.round(n / 2.5)); minDist = 11; sz = 1.45; }
  if (it.kind === 'sausage' && st.sausage === 'slices') { n *= 6; minDist = 4.4; }
  for (const [x, y] of p.spots(z, n, minDist)) piece(p, it, x, y, sz * p.between(0.92, 1.08), st);
}

// ─────────────────────────── Flächen (Beilagen-Betten, Saucen) ───────────────────────────
function bed(p: Pic, it: Item, z: Zone, st: Style) {
  const c = it.color;
  switch (it.kind) {
    case 'grain':
      p.blob(z.x, z.y, z.r, shade(c, -0.06), 0.14);
      for (let i = 0; i < z.r * z.r * 0.28; i++) {
        const a = p.rand() * TAU, d = Math.sqrt(p.rand()) * z.r * 0.86;
        p.ellipse(z.x + Math.cos(a) * d, z.y + Math.sin(a) * d, 0.95, 0.38, p.between(0, 180), p.pick([shade(c, 0.5), shade(c, -0.12), c]));
      }
      return;
    case 'pasta': {
      if (st.pasta === 'short') {
        p.blob(z.x, z.y, z.r, shade(c, -0.12), 0.14);
        for (const [x, y] of p.spots({ ...z, r: z.r * 0.85 }, Math.round(z.r * z.r * 0.09), 2.6)) {
          const rot = p.between(0, 180);
          p.rect(x, y, 4.6, 1.9, rot, c, 0.4); p.rect(x, y, 4.6, 0.6, rot, shade(c, -0.2), 0.3);
        }
        return;
      }
      if (st.pasta === 'spaetzle') {
        p.blob(z.x, z.y, z.r, shade(c, -0.08), 0.16);
        for (const [x, y] of p.spots({ ...z, r: z.r * 0.88 }, Math.round(z.r * z.r * 0.12), 2)) p.line(`M${f(x - 1.6)} ${f(y)}q1 -1.2 2 0t1.4 0.4`, shade(c, p.between(-0.1, 0.2)), 1.3);
        return;
      }
      p.blob(z.x, z.y, z.r, shade(c, -0.14), 0.12);
      for (let i = 0; i < z.r * 1.1; i++) {
        const rr = p.between(0.25, 0.92) * z.r, a0 = p.between(0, TAU), sweep = p.between(1.6, 4.2);
        const x1 = z.x + Math.cos(a0) * rr, y1 = z.y + Math.sin(a0) * rr, x2 = z.x + Math.cos(a0 + sweep) * rr, y2 = z.y + Math.sin(a0 + sweep) * rr;
        p.line(`M${f(x1)} ${f(y1)}A${f(rr)} ${f(rr)} 0 ${sweep > Math.PI ? 1 : 0} 1 ${f(x2)} ${f(y2)}`, shade(c, p.between(-0.04, 0.22)), 1.2);
      }
      return;
    }
    case 'noodle':
      p.blob(z.x, z.y, z.r, shade(c, -0.1), 0.12);
      for (let i = 0; i < z.r * 1.3; i++) {
        const y = z.y + p.between(-0.75, 0.75) * z.r, w = Math.sqrt(Math.max(0, z.r * z.r - (y - z.y) ** 2)) * 0.9;
        p.line(`M${f(z.x - w)} ${f(y)}q${f(w / 2)} ${f(p.between(-2, 2))} ${f(w)} 0t${f(w)} 0`, shade(c, p.between(-0.05, 0.25)), 0.8);
      }
      return;
    case 'oats':
      p.blob(z.x, z.y, z.r, c, 0.1);
      for (let i = 0; i < z.r * z.r * 0.22; i++) {
        const a = p.rand() * TAU, d = Math.sqrt(p.rand()) * z.r * 0.88;
        p.ellipse(z.x + Math.cos(a) * d, z.y + Math.sin(a) * d, 1.3, 0.75, p.between(0, 180), p.pick([shade(c, 0.25), shade(c, -0.12), shade(c, 0.1)]));
      }
      return;
    case 'creamy':
      p.blob(z.x, z.y, z.r, c, 0.08);
      p.line(`M${f(z.x - z.r * 0.5)} ${f(z.y + z.r * 0.1)}Q${f(z.x)} ${f(z.y - z.r * 0.55)} ${f(z.x + z.r * 0.5)} ${f(z.y)}`, 'rgba(0,0,0,.05)', 1.4);
      return;
    case 'cottage':
      p.blob(z.x, z.y, z.r, c, 0.1);
      for (const [x, y] of p.spots({ ...z, r: z.r * 0.9 }, Math.round(z.r * z.r * 0.25), 1.6)) p.circle(x, y, p.between(0.7, 1.2), p.pick(['#FFFFFF', '#E9E4D6']));
      return;
    case 'mash':
      p.blob(z.x, z.y, z.r, c, 0.16);
      for (let i = 0; i < 3; i++) { const rr = z.r * (0.3 + i * 0.22); p.line(`M${f(z.x - rr)} ${f(z.y)}A${f(rr)} ${f(rr * 0.8)} 0 0 1 ${f(z.x + rr)} ${f(z.y)}`, shade(c, -0.08), 0.8); }
      p.blob(z.x + z.r * 0.15, z.y - z.r * 0.1, z.r * 0.18, '#F7D86A', 0.3);
      return;
    case 'lentil':
      p.blob(z.x, z.y, z.r, shade(c, -0.08), 0.12);
      for (let i = 0; i < z.r * z.r * 0.45; i++) { const a = p.rand() * TAU, d = Math.sqrt(p.rand()) * z.r * 0.9; p.circle(z.x + Math.cos(a) * d, z.y + Math.sin(a) * d, 0.75, p.pick([c, shade(c, 0.15), shade(c, -0.15)])); }
      return;
    case 'leaf': for (const [x, y] of p.spots(z, Math.round(z.r * z.r * 0.06), 3)) piece(p, it, x, y, 1.15, st); return;
    case 'sauce':
    default:
      p.blob(z.x, z.y, z.r, c, 0.12);
      for (let i = 0; i < 3; i++) p.blob(z.x + p.between(-0.4, 0.4) * z.r, z.y + p.between(-0.4, 0.4) * z.r, z.r * 0.22, 'rgba(255,255,255,.08)', 0.4);
  }
}

// ─────────────────────────── Geschirr ───────────────────────────
type Pal = { cloth: string; clothLine: string; plate: string; rim: string; shadow: string };
const PALETTE: Record<Theme, Record<Recipe['meal'], string> & { clothLine: string; plate: string; rim: string; shadow: string }> = {
  light: { fruehstueck: '#F3E4BE', hauptgericht: '#D7E3D3', snack: '#F2D6CB', clothLine: 'rgba(27,36,32,.06)', plate: '#FBFBF8', rim: '#E8EAE3', shadow: 'rgba(27,36,32,.10)' },
  dark: { fruehstueck: '#4A4128', hauptgericht: '#2A3B31', snack: '#4A312B', clothLine: 'rgba(255,255,255,.05)', plate: '#EEEDE7', rim: '#DADBD3', shadow: 'rgba(0,0,0,.38)' },
};

function table(p: Pic, pal: Pal, side: 'l' | 'r', cutlery: 'fork-knife' | 'spoon' | 'fork' | 'none') {
  p.raw(`<rect width="100" height="100" fill="${pal.cloth}"/>`);
  // Leinenstruktur
  for (let i = 8; i < 100; i += 9) p.line(`M0 ${i}H100`, pal.clothLine, 0.5);
  if (cutlery === 'none') return;
  const x = side === 'r' ? 92.5 : 7.5;
  const metal = 'rgba(255,255,255,.72)';
  const edge = 'rgba(27,36,32,.12)';
  // Serviette
  p.rect(x, 52, 13, 62, side === 'r' ? 4 : -4, 'rgba(255,255,255,.34)', 1.5);
  if (cutlery === 'spoon') {
    p.ellipse(x, 30, 2.6, 4, 0, metal, ` stroke="${edge}" stroke-width=".4"`);
    p.rect(x, 52, 1.6, 34, 0, metal, 0.8, ` stroke="${edge}" stroke-width=".4"`);
    return;
  }
  // Gabel
  const fx = cutlery === 'fork' ? x : x - 2.4;
  p.rect(fx, 56, 1.6, 30, 0, metal, 0.8, ` stroke="${edge}" stroke-width=".4"`);
  p.rect(fx, 37, 3.6, 4, 0, metal, 1, ` stroke="${edge}" stroke-width=".4"`);
  for (const dx of [-1.3, -0.45, 0.45, 1.3]) p.rect(fx + dx, 32.5, 0.55, 6, 0, metal, 0.27);
  if (cutlery === 'fork-knife') {
    p.rect(x + 2.6, 52, 1.7, 40, 0, metal, 0.85, ` stroke="${edge}" stroke-width=".4"`);
    p.rect(x + 2.9, 38, 2.4, 13, 0, metal, 1.2);
  }
}

function plate(p: Pic, pal: Pal, z: Zone) {
  p.circle(z.x + 1, z.y + 1.6, z.r, pal.shadow);
  p.circle(z.x, z.y, z.r, pal.plate);
  p.ring(z.x, z.y, z.r * 0.8, pal.rim, 0.8);
}
const GLAZES = ['#9DB8A2', '#AFC0CC', '#E3D5BD', '#F4F3EE', '#3E4A44', '#C9A994'];
function bowl(p: Pic, pal: Pal, z: Zone, glaze: string) {
  p.circle(z.x + 1, z.y + 1.8, z.r, pal.shadow);
  p.circle(z.x, z.y, z.r, glaze);
  p.ring(z.x, z.y, z.r - 0.6, 'rgba(255,255,255,.25)', 1);
  p.circle(z.x, z.y, z.r * 0.84, shade(glaze.startsWith('#3') ? '#3E4A44' : glaze, -0.08));
}
function pan(p: Pic, pal: Pal, z: Zone) {
  p.rect(z.x + z.r + 9, z.y + 3, 22, 6, -18, '#3A3C38', 3);
  p.circle(z.x + 1.2, z.y + 1.8, z.r, pal.shadow);
  p.circle(z.x, z.y, z.r, '#3A3C38');
  p.ring(z.x, z.y, z.r - 0.8, '#595B56', 1.1);
  p.circle(z.x, z.y, z.r * 0.86, '#2B2D2A');
}
function board(p: Pic, pal: Pal, x: number, y: number, w: number, h: number) {
  p.rect(x + 1, y + 1.6, w, h, 0, pal.shadow, 5);
  p.rect(x, y, w, h, 0, '#C99E6E', 5);
  for (let i = 0; i < 7; i++) { const yy = y - h / 2 + 4 + (i * (h - 8)) / 6; p.line(`M${f(x - w / 2 + 4)} ${f(yy)}Q${f(x)} ${f(yy + p.between(-1.5, 1.5))} ${f(x + w / 2 - 4)} ${f(yy)}`, 'rgba(120,80,40,.18)', 0.5); }
}
function dish(p: Pic, pal: Pal) {
  p.rect(51, 53.6, 74, 56, 0, pal.shadow, 7);
  p.rect(50, 52, 74, 56, 0, pal.plate, 7);
  p.rect(50, 52, 64, 46, 0, pal.rim, 4);
}

// ─────────────────────────── Gerichte ───────────────────────────
type Tpl = 'plate' | 'bowl' | 'curry' | 'soup' | 'pan' | 'pasta' | 'glass' | 'bread' | 'roll' | 'burger' | 'hotdog' | 'wrap' | 'pita' | 'taco' | 'quesadilla' | 'pizza' | 'flammkuchen'
  | 'stack' | 'waffle' | 'muffin' | 'brownie' | 'loaf' | 'cake' | 'balls' | 'dish' | 'stuffed' | 'dip' | 'salad' | 'box';

function classify(r: Recipe): Tpl {
  const t = r.title.toLowerCase();
  const head = t.split(' mit ')[0]; // „Steak mit … Kräuterquark“: entscheidend ist, was vorne steht
  const has = (...ids: string[]) => r.ingredients.some(([i]) => ids.includes(i));
  if (/shake|coffee/.test(t)) return 'glass';
  if (/suppe|ramen|minestrone/.test(t)) return 'soup';
  if (/meal-prep/.test(t)) return 'box';
  if (/hot dog/.test(t)) return 'hotdog';
  if (has('burgerbun')) return 'burger';
  if (/pizza/.test(t)) return 'pizza';
  if (/flammkuchen/.test(t)) return 'flammkuchen';
  if (/taco|fajitas/.test(t)) return 'taco';
  if (/quesadilla/.test(t)) return 'quesadilla';
  if (has('pita')) return 'pita';
  if (has('wrap')) return 'wrap';
  if (/waffel/.test(t) && !/reiswaffel/.test(t)) return 'waffle';
  if (/pancake|puffer|french toast/.test(t)) return 'stack';
  if (/muffin/.test(t)) return 'muffin';
  if (/brownie/.test(t)) return 'brownie';
  if (/bananenbrot/.test(t)) return 'loaf';
  if (/käsekuchen/.test(t)) return 'cake';
  if (/energy balls/.test(t)) return 'balls';
  if (/lasagne|auflauf|mac & cheese/.test(t)) return 'dish';
  if (/gefüllte/.test(t)) return 'stuffed';
  if (/currywurst|schnitzel|gekochte eier/.test(t)) return 'plate';
  if (/brötchen|sandwich/.test(t)) return 'roll';
  if (/brot|toast|reiswaffel/.test(head) || /(mit|auf) vollkornbrot/.test(t)) return 'bread';
  if (/pfanne|hash|shakshuka|scramble|fried-rice|omelett/.test(t)) return 'pan';
  if (/dip|sticks|apfel mit|hüttenkäse mit/.test(t)) return 'dip';
  if (/curry|chili|gulasch|tikka|butter chicken/.test(t)) return 'curry';
  if (/nudelsalat|couscous|linsensalat|obstsalat/.test(head)) return 'bowl';
  if (/salat|salad/.test(head)) return 'salad';
  if (/bowl|oats|porridge|müsli|bircher|pudding|quark|skyr|joghurt|becher|nice-cream|edamame/.test(head)) return 'bowl';
  if (r.ingredients.some(([i]) => KIND[i]?.[0] === 'pasta' || KIND[i]?.[0] === 'noodle') || /zoodles|zucchini-nudeln/.test(t)) return 'pasta';
  return 'plate';
}

function styleFor(r: Recipe): Style {
  const t = r.title.toLowerCase();
  return {
    egg: /spiegelei|shakshuka|hash/.test(t) ? 'fried' : /rührei|scramble|omelett|burrito|wrap|fried-rice|pad thai|carbonara/.test(t) ? 'scrambled' : 'half',
    pasta: /penne|nudelsalat|mac|auflauf|tortellini|nudeln/.test(t) && !/spaghetti/.test(t) ? 'short' : /spätzle/.test(t) ? 'spaetzle' : 'nest',
    mince: /bällchen/.test(t) ? 'ball' : /ćevap|cevap/.test(t) ? 'kofta' : /frikadell|burger/.test(t) ? 'patty' : 'crumble',
    meat: /schnitzel|nugget/.test(t) ? 'breaded' : /gyros|döner|fajita|wrap|pfanne|curry|süß-sauer|tikka|butter chicken|fried-rice|streifen|thai/.test(t) ? 'strips' : 'slices',
    potato: /pommes|chips/.test(t) ? 'fries' : /püree/.test(t) ? 'mash' : /bratkartoffeln|kartoffelsalat/.test(t) ? 'slices' : 'chunks',
    fishBreaded: /fish & chips/.test(t),
    sausage: /currywurst|suppe/.test(t) ? 'slices' : 'whole',
  };
}

/** Zone mit Stücken oder Bett füllen – je nach Art der Zutat */
function fill(p: Pic, it: Item, z: Zone, st: Style, density = 1) {
  if (it.kind === 'potato') {
    if (st.potato === 'fries') { for (const [x, y] of p.spots(z, Math.round(z.r * z.r * 0.1) + 3, 2.4)) p.rect(x, y, 10, 2.4, p.between(0, 180), p.pick(['#EDC055', '#E7B446', '#F2CC66']), 1); return; }
    if (st.potato === 'mash') { bed(p, { ...it, kind: 'mash', color: '#F3E3A6' }, z, st); return; }
    for (const [x, y] of p.spots(z, Math.round(z.r * z.r * 0.055 * density) + 2, 4.4)) {
      if (st.potato === 'slices') { p.circle(x, y, 3.6, shade(it.color, -0.14)); p.circle(x, y, 2.9, it.color); }
      else { p.blob(x, y, 3.9, shade(it.color, -0.18), 0.35); p.blob(x - 0.5, y - 0.5, 2.9, it.color, 0.3); }
    }
    return;
  }
  if (it.kind === 'fries') { fill(p, { ...it, kind: 'potato' }, z, { ...st, potato: 'fries' }); return; }
  if (it.kind === 'bread') { for (const [x, y] of p.spots(z, 2, 9)) breadSlice(p, it, x, y, 0.7); return; }
  if (['grain', 'pasta', 'noodle', 'oats', 'creamy', 'cottage', 'mash', 'lentil', 'sauce'].includes(it.kind)) { bed(p, it, z, st); return; }
  if (it.kind === 'drizzle') { drizzle(p, it.color, z); return; }
  if (it.kind === 'dust') { for (let i = 0; i < 40; i++) { const a = p.rand() * TAU, d = Math.sqrt(p.rand()) * z.r; p.circle(z.x + Math.cos(a) * d, z.y + Math.sin(a) * d, 0.35, it.color, ' opacity=".7"'); } return; }
  pieces(p, it, z, st, density);
}

function drizzle(p: Pic, color: string, z: Zone) {
  let d = '';
  const n = 5;
  for (let i = 0; i <= n; i++) {
    const x = z.x - z.r * 0.8 + (i / n) * z.r * 1.6;
    const y = z.y + (i % 2 ? -1 : 1) * z.r * 0.5 + p.between(-1, 1);
    d += i ? `T${f(x)} ${f(y)}` : `M${f(x)} ${f(y)}Q${f(x + z.r * 0.15)} ${f(y - z.r * 0.9)} ${f(x + z.r * 0.32)} ${f(y - z.r)}`;
  }
  p.line(d, color, 1.2, ' opacity=".9"');
}

function breadSlice(p: Pic, it: Item, x: number, y: number, s = 1, rot = 0) {
  const crust = shade(it.color, -0.3);
  const crumb = it.id === 'vkBrot' ? '#B98C5E' : it.id === 'reiswaffel' ? '#F2E7CC' : shade(it.color, 0.25);
  if (it.id === 'reiswaffel') {
    p.circle(x, y, 11 * s, '#E3D2AA'); p.circle(x, y, 10 * s, crumb);
    for (let i = 0; i < 14; i++) { const a = p.rand() * TAU, d = Math.sqrt(p.rand()) * 9 * s; p.circle(x + Math.cos(a) * d, y + Math.sin(a) * d, 0.7 * s, '#E3D2AA'); }
    return;
  }
  p.raw(`<g transform="rotate(${f(rot)} ${f(x)} ${f(y)})">`);
  p.path(`M${f(x - 11 * s)} ${f(y + 11 * s)}V${f(y - 5 * s)}Q${f(x - 11 * s)} ${f(y - 12 * s)} ${f(x - 5 * s)} ${f(y - 12 * s)}H${f(x + 5 * s)}Q${f(x + 11 * s)} ${f(y - 12 * s)} ${f(x + 11 * s)} ${f(y - 5 * s)}V${f(y + 11 * s)}Z`, crust);
  p.path(`M${f(x - 9.6 * s)} ${f(y + 9.8 * s)}V${f(y - 4.6 * s)}Q${f(x - 9.6 * s)} ${f(y - 10.6 * s)} ${f(x - 4.6 * s)} ${f(y - 10.6 * s)}H${f(x + 4.6 * s)}Q${f(x + 9.6 * s)} ${f(y - 10.6 * s)} ${f(x + 9.6 * s)} ${f(y - 4.6 * s)}V${f(y + 9.8 * s)}Z`, crumb);
  if (it.id === 'vkBrot' || it.id === 'mischbrot') for (let i = 0; i < 10; i++) p.circle(x + p.between(-8, 8) * s, y + p.between(-8, 8) * s, 0.45 * s, shade(crumb, -0.25));
  p.raw('</g>');
}

function render(r: Recipe, theme: Theme): string {
  const p = new Pic(rng(r.id));
  const all = items(r);
  const st = styleFor(r);
  const tpl = classify(r);
  const pal: Pal = { ...PALETTE[theme], cloth: PALETTE[theme][r.meal] };
  const side = p.rand() > 0.5 ? 'r' : 'l';
  const carbs = all.filter((i) => CARB.has(i.kind));
  const prots = all.filter((i) => PROT.has(i.kind));
  const vegs = all.filter((i) => VEG.has(i.kind));
  const tops = all.filter((i) => TOP.has(i.kind));
  const sauces = all.filter((i) => i.kind === 'sauce');
  const sprinkle = (z: Zone, list = tops) => {
    for (const t of list) {
      if (t.kind === 'drizzle') drizzle(p, t.color, { ...z, r: z.r * 0.8 });
      else if (t.kind === 'dollop') piece(p, t, z.x + p.between(-0.3, 0.3) * z.r, z.y + p.between(-0.3, 0.3) * z.r, Math.min(1.3, z.r / 14), st);
      else if (t.kind === 'lemon') piece(p, t, z.x + z.r * 0.7, z.y - z.r * 0.6, 1, st);
      else fill(p, t, { ...z, r: z.r * 0.75 }, st);
    }
  };
  const C = { x: 50, y: 52 };

  switch (tpl) {
    case 'glass': {
      table(p, pal, side, 'none');
      const choc = r.ingredients.some(([i]) => i === 'kakao');
      const coffee = r.ingredients.some(([i]) => i === 'espresso');
      const liquid = coffee ? '#B07C4E' : choc ? '#8A5A3E' : '#E9D9B4';
      const g = { x: 46, y: 54, r: 23 };
      p.circle(g.x + 1.4, g.y + 2, g.r, pal.shadow);
      p.circle(g.x, g.y, g.r, 'rgba(255,255,255,.55)');
      p.circle(g.x, g.y, g.r - 2.2, liquid);
      p.circle(g.x - 5, g.y - 6, 7, 'rgba(255,255,255,.14)');
      if (coffee) for (const [x, y] of p.spots({ ...g, r: g.r - 8 }, 4, 9)) p.rect(x, y, 7, 7, p.between(0, 90), 'rgba(255,255,255,.35)', 1.6);
      else for (let i = 0; i < 14; i++) { const a = p.rand() * TAU, d = Math.sqrt(p.rand()) * (g.r - 5); p.circle(g.x + Math.cos(a) * d, g.y + Math.sin(a) * d, p.between(0.5, 1.2), 'rgba(255,255,255,.3)'); }
      p.ring(g.x, g.y, g.r - 1, 'rgba(255,255,255,.85)', 1.2);
      p.line(`M${g.x + 4} ${g.y - 2}L82 14`, '#FFFFFF', 3.6);
      p.line(`M${g.x + 4} ${g.y - 2}L82 14`, '#3F6B35', 3.6, ' stroke-dasharray="3 3"');
      const garnish = all.find((i) => i.kind === 'round' || i.kind === 'berry');
      if (garnish) for (const [x, y] of p.spots({ x: 82, y: 80, r: 9 }, 3, 6)) piece(p, garnish, x, y, 1.3, st);
      if (coffee) for (const [x, y] of p.spots({ x: 82, y: 80, r: 8 }, 5, 4)) { p.ellipse(x, y, 1.8, 1.2, p.between(0, 180), '#4A2E22'); }
      break;
    }
    case 'soup': {
      table(p, pal, side, 'spoon');
      const glaze = p.pick(GLAZES);
      bowl(p, pal, { ...C, r: 36 }, glaze);
      const t = r.title.toLowerCase();
      const broth = /linsen/.test(t) ? '#DE8A3E' : /kürbis/.test(t) ? '#E8892E' : /tomaten/.test(t) ? '#C9402A' : /brokkoli/.test(t) ? '#8FB052' : /gulasch/.test(t) ? '#9E3E2A' : /kartoffel/.test(t) ? '#E9D59A' : /minestrone/.test(t) ? '#D9733A' : '#E8C46A';
      p.circle(C.x, C.y, 29.5, broth);
      p.circle(C.x - 8, C.y - 8, 10, 'rgba(255,255,255,.08)');
      const z = { ...C, r: 21 };
      if (/ramen/.test(t)) {
        bed(p, { id: 'instantnudeln', g: 100, kind: 'noodle', color: '#EFD08A' }, { x: C.x - 6, y: C.y + 4, r: 14 }, st);
        for (const it of [...prots, ...vegs].slice(0, 4)) pieces(p, it, { x: C.x + 9, y: C.y - 4, r: 11 }, { ...st, egg: 'half' }, 0.5);
      } else {
        const floaters = [...prots, ...vegs, ...carbs.filter((i) => i.kind === 'pasta')].slice(0, 4);
        for (const it of floaters) {
          if (it.kind === 'pasta') { for (const [x, y] of p.spots(z, 7, 4)) p.rect(x, y, 4, 1.6, p.between(0, 180), it.color, 0.4); continue; }
          if (it.kind === 'lentil' || it.kind === 'sauce') continue;
          pieces(p, it, z, st, 0.35);
        }
      }
      const tp = tops.filter((i) => i.kind !== 'lemon');
      if (tp.length) sprinkle({ ...C, r: 9 }, tp);
      if (/creme|kürbis|tomaten|linsen|brokkoli/.test(t)) { p.line(`M${C.x - 7} ${C.y + 2}q4 -6 8 -1t8 0`, 'rgba(255,255,255,.75)', 1.4); for (let i = 0; i < 6; i++) p.circle(C.x + p.between(-6, 6), C.y + p.between(-6, 4), 0.8, '#3F6B35'); }
      // Brot daneben
      const bread = carbs.find((i) => i.kind === 'bread');
      if (bread) breadSlice(p, bread, side === 'r' ? 12 : 88, 84, 0.55, side === 'r' ? 20 : -20);
      break;
    }
    case 'bowl': case 'salad': case 'curry': {
      table(p, pal, side, tpl === 'curry' ? 'spoon' : r.meal === 'hauptgericht' ? 'fork' : 'spoon');
      const glaze = p.pick(GLAZES);
      bowl(p, pal, { ...C, r: 37 }, glaze);
      const inner = { ...C, r: 30.5 };
      if (tpl === 'curry') {
        const sauceCol = /butter chicken|tikka/.test(r.title.toLowerCase()) ? '#D9733A' : /gulasch/.test(r.title.toLowerCase()) ? '#8E3424' : /chili/.test(r.title.toLowerCase()) ? '#A2402A' : /thai|tofu-erdnuss/.test(r.title.toLowerCase()) ? '#E3B04A' : '#E09A3A';
        p.blob(C.x, C.y, inner.r, sauceCol, 0.06);
        const side2 = carbs.find((i) => i.kind === 'grain' || i.kind === 'potato');
        const a = p.between(0, TAU);
        const rice = { x: C.x + Math.cos(a) * 11, y: C.y + Math.sin(a) * 11, r: 15 };
        const rest = { x: C.x - Math.cos(a) * 9, y: C.y - Math.sin(a) * 9, r: 17 };
        for (const it of [...prots, ...vegs].slice(0, 4)) pieces(p, it, side2 ? rest : inner, { ...st, meat: 'strips' }, 0.45);
        if (side2) fill(p, side2, rice, st);
        sprinkle(rest);
        for (let i = 0; i < 8; i++) p.circle(rest.x + p.between(-10, 10), rest.y + p.between(-10, 10), 0.8, '#3F6B35');
        break;
      }
      // Basis: Getreide, Joghurt, Haferflocken … oder Salatblätter
      const leaves = all.filter((i) => i.kind === 'leaf' || i.kind === 'shred');
      const base = tpl === 'salad' && leaves.length ? leaves[0] : all.find((i) => ['grain', 'oats', 'creamy', 'cottage', 'lentil', 'pasta', 'noodle', 'mash'].includes(i.kind));
      const chia = r.ingredients.some(([i]) => i === 'chia') && !base;
      if (/nice-cream/.test(r.title.toLowerCase())) {
        p.circle(C.x, C.y, inner.r, shade(glaze, 0.2));
        for (const [x, y] of [[C.x - 8, C.y - 4], [C.x + 8, C.y - 6], [C.x, C.y + 9]]) { p.blob(x, y, 10.5, '#F2E0A2', 0.14); p.line(`M${x - 5} ${y + 2}q5 -6 10 0`, '#E3CB84', 0.9); }
      } else if (base) {
        if (base.kind === 'leaf' || base.kind === 'shred') { p.circle(C.x, C.y, inner.r, shade(base.color, -0.25)); for (const [x, y] of p.spots(inner, 34, 4)) piece(p, base, x, y, 1.25, st); }
        else bed(p, base, inner, st);
      } else if (chia) {
        p.circle(C.x, C.y, inner.r, '#D9D3C4');
        for (let i = 0; i < 160; i++) { const a = p.rand() * TAU, d = Math.sqrt(p.rand()) * inner.r * 0.95; p.circle(C.x + Math.cos(a) * d, C.y + Math.sin(a) * d, 0.45, '#4A4A44'); }
      } else p.circle(C.x, C.y, inner.r, tpl === 'salad' ? '#ECE4CF' : '#F1ECE0');
      const toppings = all.filter((i) => i !== base && !TOP.has(i.kind) && i.kind !== 'none' && !(base?.kind === 'leaf' && i.kind === 'leaf')).slice(0, 5);
      if (toppings.length) {
        // Toppings als Felder rund um die Mitte (Bowl-Stil)
        const n = toppings.length;
        const a0 = p.between(0, TAU);
        toppings.forEach((it, k) => {
          const a = a0 + (k / n) * TAU;
          const zr = n === 1 ? 16 : n === 2 ? 12.5 : n <= 3 ? 11.5 : 10.5;
          fill(p, it, { x: C.x + Math.cos(a) * (n > 1 ? 13.5 : 0), y: C.y + Math.sin(a) * (n > 1 ? 13.5 : 0), r: zr }, st, !base ? 1.6 : 1.15);
        });
      }
      sprinkle({ ...C, r: 14 });
      if (r.extras?.some((e) => /zimt/i.test(e))) for (let i = 0; i < 30; i++) { const a = p.rand() * TAU, d = Math.sqrt(p.rand()) * 13; p.circle(C.x + Math.cos(a) * d, C.y + Math.sin(a) * d, 0.35, '#8A5A3A', ' opacity=".7"'); }
      break;
    }
    case 'pan': {
      table(p, pal, side === 'r' ? 'l' : 'r', 'fork');
      const z = { x: 44, y: 52, r: 33 };
      pan(p, pal, z);
      const inner = { ...z, r: 26 };
      const t = r.title.toLowerCase();
      if (/shakshuka/.test(t)) {
        bed(p, { id: 'sauce', g: 1, kind: 'sauce', color: '#C33A26' }, inner, st);
        for (const it of vegs) pieces(p, it, inner, st, 0.35);
        for (const [x, y] of p.spots({ ...inner, r: 15 }, 3, 13)) piece(p, { id: 'ei', g: 1, kind: 'egg', color: '#fff' }, x, y, 1.05, { egg: 'fried' });
        sprinkle(inner, tops);
        const bread = carbs.find((i) => i.kind === 'bread');
        if (bread) breadSlice(p, bread, side === 'r' ? 86 : 14, 86, 0.5, 15);
        break;
      }
      if (/omelett/.test(t)) {
        p.blob(z.x, z.y, 24, '#F2C14E', 0.08); p.blob(z.x - 2, z.y - 2, 18, '#F5CD5E', 0.12);
        for (const it of vegs) pieces(p, it, { ...z, r: 20 }, st, 0.5);
        sprinkle({ ...z, r: 18 });
        break;
      }
      const base = all.find((i) => i.kind === 'grain' || i.kind === 'potato' || i.kind === 'cube');
      if (base?.kind === 'grain') bed(p, base, inner, st);
      else if (sauces[0]) bed(p, sauces[0], { ...inner, r: inner.r * 0.95 }, st);
      const mixed = all.filter((i) => i !== base && !TOP.has(i.kind) && i.kind !== 'sauce').slice(0, 5);
      if (base && base.kind !== 'grain') fill(p, base, inner, { ...st, potato: 'chunks' });
      const eggFried = st.egg === 'fried';
      for (const it of mixed) {
        if (it.kind === 'egg' && eggFried) { for (const [x, y] of p.spots({ ...inner, r: 13 }, 2, 13)) piece(p, it, x, y, 1, st); continue; }
        pieces(p, it, inner, { ...st, meat: 'strips', egg: st.egg === 'fried' ? 'fried' : 'scrambled' }, 0.42);
      }
      sprinkle(inner);
      break;
    }
    case 'pasta': {
      table(p, pal, side, 'fork');
      const z = { ...C, r: 37 };
      plate(p, pal, z);
      const t = r.title.toLowerCase();
      const zoodle = /zoodles|zucchini-nudeln/.test(t);
      const base = zoodle ? { id: 'zucchini', g: 1, kind: 'pasta' as Kind, color: '#9CC46A' } : carbs.find((i) => i.kind === 'pasta' || i.kind === 'noodle') ?? carbs[0];
      const nest = { ...C, r: 24 };
      if (base) bed(p, base, nest, st);
      const sauce = sauces[0];
      if (sauce) { p.blob(C.x + 1, C.y - 1, 15, sauce.color, 0.25); p.blob(C.x - 2, C.y - 3, 8, shade(sauce.color, 0.12), 0.3); }
      const pesto = all.find((i) => i.id === 'pesto');
      if (pesto) for (const [x, y] of p.spots({ ...C, r: 14 }, 6, 6)) p.blob(x, y, 2.6, '#5E7D2E', 0.4);
      const cream = all.find((i) => i.id === 'frischkaese' || i.id === 'magerquark');
      if (cream && !sauce) p.blob(C.x, C.y, 13, 'rgba(250,246,236,.85)', 0.3);
      const onTop = [...prots, ...vegs].filter((i) => i.id !== 'zwiebel' && i.id !== 'karotte').slice(0, 3);
      for (const it of onTop) pieces(p, it, { ...C, r: 16 }, { ...st, meat: 'strips' }, it.kind === 'mince' ? 0.8 : 0.45);
      sprinkle({ ...C, r: 13 }, tops.filter((i) => i.id !== 'pesto'));
      break;
    }
    case 'box': {
      table(p, pal, side, 'fork');
      p.rect(51, 54, 78, 58, 0, pal.shadow, 8);
      p.rect(50, 52, 78, 58, 0, 'rgba(255,255,255,.6)', 8, ' stroke="rgba(27,36,32,.15)" stroke-width=".8"');
      p.rect(31, 52, 36, 50, 0, pal.plate, 5);
      p.rect(69.5, 38.5, 35, 23, 0, pal.plate, 5);
      p.rect(69.5, 65.5, 35, 23, 0, pal.plate, 5);
      const rice = carbs[0], prot = prots[0], veg = vegs[0];
      if (rice) bed(p, rice, { x: 31, y: 52, r: 16 }, st);
      if (prot) pieces(p, prot, { x: 69.5, y: 38.5, r: 10 }, st, 1.3);
      if (veg) pieces(p, veg, { x: 69.5, y: 65.5, r: 10 }, st, 1.4);
      for (let i = 0; i < 12; i++) p.circle(31 + p.between(-12, 12), 52 + p.between(-14, 14), 0.5, '#F2E3C2');
      break;
    }
    case 'burger': case 'hotdog': {
      table(p, pal, side, 'none');
      board(p, pal, 50, 52, 84, 70);
      if (tpl === 'hotdog') {
        for (const [dx, dy] of [[-12, -9], [12, 9]]) {
          const x = 50 + dx, y = 52 + dy;
          p.rect(x, y, 44, 15, -20, '#D9A04E', 7.5); p.rect(x, y, 40, 9, -20, '#F2D49A', 4.5);
          p.rect(x, y, 40, 6.6, -20, '#C9764E', 3.3);
          p.line(`M${x - 16} ${y + 6}q4 -6 8 -2t8 -3t8 -3t8 -3`, '#C8281E', 1.2);
          p.line(`M${x - 14} ${y + 4}q4 -6 8 -2t8 -3t8 -3t8 -3`, '#E9B82E', 0.9);
          for (let i = 0; i < 5; i++) p.ring(x + p.between(-14, 14), y + p.between(-3, 3), 1.4, '#E9E2B0', 0.6);
        }
        break;
      }
      const bx = 42, by = 50;
      p.blob(bx, by, 22.5, '#7BAA52', 0.18);
      p.circle(bx, by, 21.5, '#D9412B');
      p.circle(bx + 0.8, by + 1.2, 20, '#B9782E');
      p.circle(bx, by, 19.5, '#D99A48');
      p.circle(bx - 4, by - 5, 9, 'rgba(255,255,255,.16)');
      for (const [x, y] of p.spots({ x: bx, y: by, r: 15 }, 22, 2.8)) p.ellipse(x, y, 0.9, 0.55, p.between(0, 180), '#F6EBD0');
      const side2 = carbs.find((i) => i.kind === 'potato' || i.kind === 'fries');
      if (side2) fill(p, side2, { x: 76, y: 74, r: 12 }, { ...st, potato: 'fries' });
      else for (const it of vegs.slice(0, 2)) pieces(p, it, { x: 76, y: 74, r: 10 }, st, 0.9);
      p.circle(78, 30, 7, '#FFFFFF'); p.circle(78, 30, 5.6, '#C8281E');
      break;
    }
    case 'wrap': case 'pita': case 'taco': case 'quesadilla': {
      table(p, pal, side, 'none');
      board(p, pal, 50, 52, 84, 70);
      const filling = [...prots, ...vegs].slice(0, 4);
      const tortilla = '#EED9A8';
      if (tpl === 'wrap') {
        // angeschnittene Wrap-Hälften, aufrecht: man sieht die eingerollte Füllung
        const fills = filling.length ? filling : all.slice(0, 3);
        for (const [x, y] of [[33, 44], [58, 64], [72, 36]] as [number, number][]) {
          p.circle(x + 1, y + 1.6, 13.5, pal.shadow);
          p.circle(x, y, 13.5, tortilla);
          for (const [fx, fy] of p.spots({ x, y, r: 10 }, 26, 2.2)) {
            const it = p.pick(fills);
            const col = it.kind === 'egg' ? p.pick(['#F5D25A', '#F2C14E']) : it.id === 'paprika' ? p.pick(['#D9412B', '#F2B630']) : it.kind === 'leaf' || it.kind === 'shred' ? p.pick(['#7BAA52', '#5E8C3A']) : it.color;
            p.blob(fx, fy, p.between(1.4, 2.3), col, 0.4);
          }
          let d = '';
          for (let k = 0; k <= 40; k++) { const a = k * 0.28, rr = 1.5 + k * 0.23; d += `${k ? 'L' : 'M'}${f(x + Math.cos(a) * rr)} ${f(y + Math.sin(a) * rr)}`; }
          p.line(d, shade(tortilla, -0.06), 1.3);
          p.ring(x, y, 12.6, shade(tortilla, -0.12), 1.8);
        }
        const dip = all.find((i) => i.kind === 'creamy' || i.kind === 'dollop' || i.kind === 'sauce' || i.kind === 'drizzle');
        if (dip) { p.circle(80, 76, 8, '#FFFFFF'); p.circle(80, 76, 6.4, dip.kind === 'creamy' ? '#F4F2E6' : dip.color); }
        break;
      }
      const pocket = (x: number, y: number, rot: number, w: number, shell: string, edge: string) => {
        p.raw(`<g transform="rotate(${rot} ${x} ${y})">`);
        // Füllung quillt oben heraus
        for (let k = 0; k < 16; k++) {
          const it = p.pick(filling.length ? filling : all);
          const fx = x - w * 0.8 + (k / 15) * w * 1.6, fy = y - p.between(1.5, 6);
          if (it.kind === 'leaf' || it.kind === 'shred') p.ellipse(fx, fy, 3.2, 1.6, p.between(-30, 30), p.pick(['#7BAA52', '#5E8C3A', '#C9D9A0']));
          else piece(p, it, fx, fy, 0.75, { ...st, meat: 'strips', mince: 'crumble', egg: 'scrambled' });
        }
        p.path(`M${x - w} ${y - 1}A${w} ${w * 0.95} 0 0 0 ${x + w} ${y - 1}Z`, edge);
        p.path(`M${x - w + 1.6} ${y - 1}A${w - 1.6} ${(w - 1.6) * 0.95} 0 0 0 ${x + w - 1.6} ${y - 1}Z`, shell);
        for (let i = 0; i < 5; i++) p.circle(x + p.between(-w * 0.6, w * 0.6), y + p.between(3, w * 0.6), 0.7, shade(shell, -0.2));
        p.raw('</g>');
      };
      if (tpl === 'pita') {
        pocket(36, 54, -18, 17, '#EBCB94', '#D2A665');
        pocket(66, 56, 16, 17, '#EBCB94', '#D2A665');
        const sauce = all.find((i) => i.kind === 'creamy' || i.kind === 'dollop');
        if (sauce) { p.circle(80, 24, 8, '#FFFFFF'); p.circle(80, 24, 6.4, sauce.kind === 'creamy' ? '#F4F2E6' : sauce.color); for (let i = 0; i < 6; i++) p.circle(80 + p.between(-4, 4), 24 + p.between(-4, 4), 0.5, '#5E8C4A'); }
        break;
      }
      if (tpl === 'quesadilla') {
        const q = { x: 46, y: 52 };
        p.circle(q.x + 1, q.y + 1.6, 27, pal.shadow);
        p.circle(q.x, q.y, 27, '#D9A85A'); p.circle(q.x, q.y, 25.5, '#E8C274');
        for (let i = -20; i <= 20; i += 6) p.line(`M${q.x - 22} ${q.y + i}l44 -10`, 'rgba(140,80,20,.28)', 1.2);
        for (const a of [0.5, 0.5 + Math.PI / 2]) p.line(`M${f(q.x - Math.cos(a) * 28)} ${f(q.y - Math.sin(a) * 28)}L${f(q.x + Math.cos(a) * 28)} ${f(q.y + Math.sin(a) * 28)}`, '#C99E6E', 2);
        for (let k = 0; k < 10; k++) { const a = p.pick([0.5, 0.5 + Math.PI / 2]), d = p.between(-24, 24); p.blob(q.x + Math.cos(a) * d, q.y + Math.sin(a) * d, p.between(1.2, 2.2), '#F6D86A', 0.4); }
        p.circle(81, 78, 8, '#FFFFFF'); p.circle(81, 78, 6.4, '#D9512E');
        break;
      }
      // Tacos / Fajitas: gefaltete Tortillas, die Füllung schaut oben heraus
      const corn = /taco/.test(r.title.toLowerCase());
      pocket(30, 50, -10, 13.5, corn ? '#F0CD6E' : '#F0DDB0', corn ? '#D9A841' : '#D9BC86');
      pocket(52, 60, 8, 13.5, corn ? '#F0CD6E' : '#F0DDB0', corn ? '#D9A841' : '#D9BC86');
      pocket(73, 44, -6, 13.5, corn ? '#F0CD6E' : '#F0DDB0', corn ? '#D9A841' : '#D9BC86');
      break;
    }
    case 'pizza': case 'flammkuchen': {
      table(p, pal, side, 'none');
      board(p, pal, 50, 52, 88, 80);
      const toppings = [...prots, ...vegs].filter((i) => i.id !== 'ei' && i.kind !== 'mozza').slice(0, 4);
      if (tpl === 'pizza') {
        p.circle(50, 52, 34, '#D9A04E'); p.circle(50, 52, 30, '#C9402A');
        for (const [x, y] of p.spots({ x: 50, y: 52, r: 25 }, 9, 9)) p.blob(x, y, 4, '#FBF6E6', 0.4);
        for (const it of toppings) pieces(p, it, { x: 50, y: 52, r: 24 }, st, 0.35);
        for (const a of [0, 1, 2, 3]) p.line(`M50 52L${f(50 + Math.cos(a * 0.785 * 2 + 0.3) * 34)} ${f(52 + Math.sin(a * 0.785 * 2 + 0.3) * 34)}`, 'rgba(120,60,20,.25)', 0.6);
        for (let i = 0; i < 4; i++) piece(p, { id: 'basilikum', g: 1, kind: 'leaf', color: '#3F7A35' }, 50 + p.between(-18, 18), 52 + p.between(-18, 18), 0.7, st);
      } else {
        p.rect(50, 52, 74, 54, -4, '#E3B867', 4); p.rect(50, 52, 68, 48, -4, '#F4EEDD', 3);
        for (let i = 0; i < 14; i++) p.circle(50 + p.between(-30, 30), 52 + p.between(-20, 20), p.between(0.8, 1.6), 'rgba(170,110,40,.35)');
        for (const it of toppings) pieces(p, it, { x: 50, y: 52, r: 22 }, st, 0.6);
      }
      break;
    }
    case 'stack': case 'waffle': {
      table(p, pal, side, 'fork-knife');
      const z = { ...C, r: 37 };
      plate(p, pal, z);
      const t = r.title.toLowerCase();
      if (tpl === 'waffle') {
        [[40, 44, -14], [58, 60, 10]].forEach(([x, y, rot], k) => {
          p.circle(x + 0.8, y + 1.2, 15, 'rgba(120,70,20,.25)');
          p.circle(x, y, 15, '#D9A04E');
          p.raw(`<defs><clipPath id="w${k}"><circle cx="${x}" cy="${y}" r="14"/></clipPath></defs><g clip-path="url(#w${k})"><g transform="rotate(${rot} ${x} ${y})">`);
          for (let i = -12; i <= 12; i += 4) { p.line(`M${x - 16} ${y + i}H${x + 16}`, '#B9782E', 1.1); p.line(`M${x + i} ${y - 16}V${y + 16}`, '#B9782E', 1.1); }
          p.raw('</g></g>');
        });
      } else if (/french toast/.test(t)) {
        const toast = { id: 'vkToast', g: 1, kind: 'bread' as Kind, color: '#D9A04E' };
        breadSlice(p, toast, 40, 46, 0.95, -12); breadSlice(p, toast, 60, 58, 0.95, 14);
      } else if (/puffer/.test(t)) {
        for (const [x, y] of [[38, 42], [62, 46], [48, 64]]) { p.blob(x, y, 11.5, '#C98A3E', 0.22); p.blob(x, y, 10, '#E0AE5A', 0.25); for (let i = 0; i < 10; i++) p.line(`M${x + p.between(-7, 7)} ${y + p.between(-7, 7)}l${p.between(-3, 3)} ${p.between(-2, 2)}`, '#7E9C3E', 0.7); }
      } else {
        for (const [dx, dy] of [[3, 4], [1.5, 2], [0, 0]]) { p.circle(C.x + dx, C.y + dy, 23, '#B9782E'); p.circle(C.x + dx - 0.6, C.y + dy - 0.6, 21.8, '#E2AE5E'); }
        p.circle(C.x - 2, C.y - 2, 14, '#EBC27A');
      }
      const top = all.filter((i) => i.kind === 'berry' || i.kind === 'round' || i.kind === 'creamy' || i.kind === 'dollop' || i.kind === 'cottage');
      for (const it of top.slice(0, 2)) {
        if (it.kind === 'creamy' || it.kind === 'cottage') piece(p, { ...it, kind: 'dollop' }, C.x + 4, C.y - 6, 1.4, st);
        else pieces(p, it, { x: C.x + 2, y: C.y - 2, r: 11 }, st, 1.6);
      }
      for (const d of tops.filter((i) => i.kind === 'drizzle')) drizzle(p, d.color, { ...C, r: 16 });
      break;
    }
    case 'muffin': {
      table(p, pal, side, 'none');
      board(p, pal, 50, 52, 84, 72);
      const savory = r.ingredients.some(([i]) => i === 'ei' || i === 'eiklar') && !r.ingredients.some(([i]) => i === 'banane');
      for (const [x, y] of [[30, 38], [50, 36], [70, 38], [30, 64], [50, 66], [70, 64]]) {
        p.circle(x + 0.8, y + 1.2, 9.5, pal.shadow);
        p.circle(x, y, 9.5, savory ? '#F2EEE4' : '#E8DCC6');
        p.ring(x, y, 8.6, savory ? '#E0DACB' : '#D3C4A8', 1.2, ' stroke-dasharray="1.2 1.2"');
        p.circle(x, y, 7.6, savory ? '#F0C24E' : '#B9783E');
        p.circle(x - 1.6, y - 1.8, 3.6, 'rgba(255,255,255,.16)');
        for (let i = 0; i < 5; i++) p.circle(x + p.between(-5, 5), y + p.between(-5, 5), 0.8, savory ? p.pick(['#D9412B', '#3F6B35', '#EBA3A0']) : '#4A2E22');
      }
      break;
    }
    case 'brownie': {
      table(p, pal, side, 'none');
      board(p, pal, 50, 52, 80, 70);
      for (const [x, y, rot] of [[34, 40, -6], [62, 38, 8], [36, 66, 4], [64, 64, -5]]) {
        p.rect(x + 0.8, y + 1.2, 22, 20, rot, pal.shadow, 2.5);
        p.rect(x, y, 22, 20, rot, '#4A2E22', 2.5); p.rect(x, y, 19, 17, rot, '#5B3A2C', 2);
        for (let i = 0; i < 5; i++) p.line(`M${x + p.between(-7, 5)} ${y + p.between(-6, 6)}l${p.between(2, 5)} ${p.between(-1, 1)}`, '#7A4E36', 0.6);
      }
      break;
    }
    case 'loaf': {
      table(p, pal, side, 'none');
      board(p, pal, 50, 52, 84, 72);
      for (const [x, y, rot] of [[30, 52, -8], [52, 52, 0], [74, 52, 8]]) {
        p.rect(x + 0.8, y + 1.2, 19, 36, rot, pal.shadow, 4);
        p.rect(x, y, 19, 36, rot, '#7A4A28', 4); p.rect(x, y, 15.4, 32, rot, '#C9935A', 3);
        for (let i = 0; i < 6; i++) p.rect(x + p.between(-5, 5), y + p.between(-12, 12), 1.8, 1.8, p.between(0, 90), '#4A2E22', 0.4);
        for (let i = 0; i < 3; i++) p.ellipse(x + p.between(-4, 4), y + p.between(-11, 11), 1.6, 1, p.between(0, 180), '#A87A4E');
      }
      break;
    }
    case 'cake': {
      table(p, pal, side, 'fork');
      const z = { ...C, r: 37 };
      plate(p, pal, z);
      p.path(`M50 52L${f(50 + 28 * Math.cos(-0.5))} ${f(52 + 28 * Math.sin(-0.5))}A28 28 0 1 1 ${f(50 + 28 * Math.cos(-1.3))} ${f(52 + 28 * Math.sin(-1.3))}Z`, '#E9C77A');
      p.path(`M50 52L${f(50 + 25.5 * Math.cos(-0.5))} ${f(52 + 25.5 * Math.sin(-0.5))}A25.5 25.5 0 1 1 ${f(50 + 25.5 * Math.cos(-1.3))} ${f(52 + 25.5 * Math.sin(-1.3))}Z`, '#F6E7B8');
      const berry = all.find((i) => i.kind === 'berry');
      if (berry) for (const [x, y] of p.spots({ x: 44, y: 58, r: 14 }, 9, 4.5)) piece(p, berry, x, y, 1.2, st);
      break;
    }
    case 'balls': {
      table(p, pal, side, 'none');
      const z = { ...C, r: 36 };
      plate(p, pal, z);
      for (const [x, y] of p.spots({ ...C, r: 20 }, 8, 10.5)) {
        p.circle(x + 0.6, y + 1, 5.2, 'rgba(0,0,0,.12)');
        p.circle(x, y, 5.2, '#6E4A34'); p.circle(x - 1.4, y - 1.6, 2, 'rgba(255,255,255,.12)');
        for (let i = 0; i < 6; i++) p.ellipse(x + p.between(-3.5, 3.5), y + p.between(-3.5, 3.5), 0.7, 0.35, p.between(0, 180), '#FAF7EE');
      }
      break;
    }
    case 'dish': case 'stuffed': {
      table(p, pal, side, 'none');
      dish(p, pal);
      const t = r.title.toLowerCase();
      if (tpl === 'stuffed') {
        const zuc = /zucchini/.test(t);
        for (const [x, y] of zuc ? [[33, 40], [64, 40], [33, 64], [64, 64]] : [[36, 40], [63, 40], [36, 64], [63, 64]]) {
          if (zuc) { p.ellipse(x, y, 13, 7, -8, '#4E7D2E'); p.ellipse(x, y, 11, 5.2, -8, '#B98B66'); for (let i = 0; i < 5; i++) p.circle(x + p.between(-7, 7), y + p.between(-2.5, 2.5), 1, '#D9412B'); }
          else { p.blob(x, y, 11, '#C9301E', 0.18); p.blob(x, y, 8.6, '#8A553E', 0.25); p.blob(x - 1, y - 1, 6, '#F2D27A', 0.4); p.rect(x, y - 10.5, 2.4, 3.2, 0, '#4E7D2E', 1); }
        }
        break;
      }
      const golden = /lasagne/.test(t) ? '#E7B65A' : /mac/.test(t) ? '#F0C24E' : '#E9BE62';
      p.rect(50, 52, 62, 44, 0, '#C9402A', 3);
      p.blob(50, 52, 27, golden, 0.12);
      p.rect(50, 52, 56, 38, 0, golden, 6);
      for (let i = 0; i < 26; i++) p.blob(50 + p.between(-25, 25), 52 + p.between(-16, 16), p.between(1, 2.8), p.pick(['#C98A2E', '#B9782E', '#F2D27A']), 0.4);
      if (/mac/.test(t)) for (let i = 0; i < 18; i++) p.rect(50 + p.between(-24, 24), 52 + p.between(-15, 15), 3.6, 1.8, p.between(0, 180), '#F6D872', 0.8);
      if (/kartoffel/.test(t)) for (let i = 0; i < 10; i++) { const x = 50 + p.between(-22, 22), y = 52 + p.between(-14, 14); p.circle(x, y, 3, '#D9A441'); p.circle(x, y, 2.3, '#EFCB72'); }
      for (const it of vegs.filter((i) => i.kind === 'floret' || i.kind === 'round').slice(0, 1)) pieces(p, it, { x: 50, y: 52, r: 18 }, st, 0.4);
      for (let i = 0; i < 6; i++) p.circle(50 + p.between(-22, 22), 52 + p.between(-14, 14), 0.8, '#3F6B35');
      break;
    }
    case 'dip': {
      table(p, pal, side, 'none');
      const z = { ...C, r: 37 };
      plate(p, pal, z);
      const t = r.title.toLowerCase();
      const dipItem = all.find((i) => ['dollop', 'creamy', 'cottage', 'tuna', 'drizzle'].includes(i.kind));
      const bx = 50 + (side === 'r' ? -9 : 9), by = 46;
      p.circle(bx + 0.8, by + 1.2, 13, 'rgba(0,0,0,.1)');
      p.circle(bx, by, 13, '#FFFFFF'); p.ring(bx, by, 12.4, '#E6E4DC', 0.8);
      if (dipItem) {
        if (dipItem.kind === 'tuna') { p.circle(bx, by, 10.5, '#F2ECE0'); for (let i = 0; i < 9; i++) p.blob(bx + p.between(-6, 6), by + p.between(-6, 6), 1.6, '#C9A48A', 0.4); }
        else if (dipItem.kind === 'cottage') bed(p, dipItem, { x: bx, y: by, r: 10.5 }, st);
        else { p.circle(bx, by, 10.5, dipItem.color); p.line(`M${bx - 6} ${by + 1}q3 -5 6 -1t6 0`, shade(dipItem.color, -0.12), 1); }
        if (dipItem.id === 'hummus') { p.circle(bx, by, 1.8, '#C9A04E'); for (let i = 0; i < 6; i++) p.circle(bx + p.between(-5, 5), by + p.between(-5, 5), 0.5, '#B5402E'); }
      }
      const sticks = all.filter((i) => i !== dipItem && (VEG.has(i.kind) || i.kind === 'bread' || i.kind === 'egg'));
      const sx = 50 + (side === 'r' ? 15 : -15);
      if (/sticks/.test(t)) {
        sticks.forEach((it, k) => {
          for (let j = 0; j < 3; j++) {
            const a = -1.1 + (k * 3 + j) * 0.26;
            const col = it.id === 'paprika' ? '#D9412B' : it.id === 'gurke' ? '#8DBF5A' : it.color;
            p.rect(sx + Math.cos(a) * 3, 58 + Math.sin(a) * 9, 3, 24, (a * 180) / Math.PI, col, 1.4);
          }
        });
      } else {
        for (const it of sticks.slice(0, 3)) {
          if (it.kind === 'bread') { breadSlice(p, it, sx, 72, 0.45, 10); continue; }
          pieces(p, it, { x: sx, y: 62, r: 13 }, { ...st, egg: 'half' }, /eier/.test(t) ? 2.2 : 1.1);
        }
      }
      break;
    }
    case 'bread': case 'roll': {
      table(p, pal, side, 'none');
      const z = { ...C, r: 37 };
      plate(p, pal, z);
      const breadIt = carbs.find((i) => i.kind === 'bread') ?? { id: 'vkBrot', g: 1, kind: 'bread' as Kind, color: '#A87A4E' };
      const spread = all.find((i) => i.kind === 'creamy' || i.kind === 'dollop' || i.kind === 'drizzle');
      const toppings = all.filter((i) => i !== breadIt && i !== spread && (PROT.has(i.kind) || VEG.has(i.kind))).slice(0, 3);
      const spots: [number, number, number][] = [[38, 44, -10], [62, 60, 12]];
      for (const [x, y, rot] of spots) {
        if (tpl === 'roll' || breadIt.id === 'broetchen' || breadIt.id === 'vkBroetchen') {
          p.ellipse(x + 0.8, y + 1.2, 15.5, 13, rot, pal.shadow);
          p.ellipse(x, y, 15.5, 13, rot, breadIt.id === 'vkBroetchen' ? '#8E5E36' : '#C98A3E');
          p.ellipse(x, y, 13.6, 11.2, rot, breadIt.id === 'vkBroetchen' ? '#C9A07A' : '#F2DDB0');
          for (let i = 0; i < 12; i++) p.circle(x + p.between(-9, 9), y + p.between(-7, 7), 0.4, 'rgba(160,110,50,.35)');        } else breadSlice(p, breadIt, x, y, 1.15, rot);
        const zz = { x, y, r: 9 };
        if (spread) {
          if (spread.kind === 'drizzle') p.blob(x, y, 9.5, spread.color, 0.2);
          else p.blob(x, y, 9.5, spread.kind === 'creamy' ? '#F7F5EE' : spread.color, 0.2);
          if (spread.id === 'magerquark') for (let i = 0; i < 12; i++) p.circle(x + p.between(-7, 7), y + p.between(-7, 7), 0.5, '#4E7D3A');
        }
        for (const it of toppings) pieces(p, it, zz, st, it.kind === 'egg' ? 2.5 : 1.3);
      }
      break;
    }
    case 'plate':
    default: {
      table(p, pal, side, 'fork-knife');
      const z = { ...C, r: 37 };
      plate(p, pal, z);
      const groups: Item[][] = [];
      if (carbs[0]) groups.push([carbs[0]]);
      if (prots[0]) groups.push([prots[0], ...prots.slice(1, 2)]);
      const v = vegs.filter((i) => i.id !== 'zwiebel').slice(0, 2);
      if (v.length) groups.push(v);
      if (!groups.length) groups.push(all.slice(0, 2));
      const n = groups.length;
      const a0 = p.between(0, TAU);
      const zones: Zone[] = groups.map((_, k) => {
        if (n === 1) return { ...C, r: 22 };
        const a = a0 + (k / n) * TAU + (n === 3 && k === 2 ? 0.25 : 0);
        const d = n === 2 ? 10.5 : 12.5;
        return { x: C.x + Math.cos(a) * d, y: C.y + Math.sin(a) * d, r: n === 2 ? 14.5 : 12.5 };
      });
      const sauce = sauces[0];
      if (sauce) p.blob(zones[0].x, zones[0].y, zones[0].r + 3, sauce.color, 0.2);
      groups.forEach((g, k) => {
        if (g.length === 2) {
          const zz = zones[k];
          fill(p, g[0], { ...zz, r: zz.r * 0.9 }, st);
          pieces(p, g[1], { ...zz, r: zz.r * 0.8 }, st, 0.45);
        } else fill(p, g[0], zones[k], st);
      });
      const onions = vegs.find((i) => i.id === 'zwiebel');
      if (onions) pieces(p, onions, zones[Math.min(1, n - 1)], st, 0.5);
      sprinkle(zones[Math.min(1, n - 1)]);
      break;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">${p.out.join('')}</svg>`;
}

const cache = new Map<string, string>();
export function plateArtUrl(r: Recipe, theme: Theme): string {
  const key = `${r.id}:${theme}`;
  let url = cache.get(key);
  if (!url) {
    url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(render(r, theme))}`;
    cache.set(key, url);
  }
  return url;
}
/** nur für Tests/Vorschau */
export const plateArtSvg = render;
export const plateArtTemplate = classify;

function PlateArtImpl({ recipe }: { recipe: Recipe }) {
  const theme = useResolvedTheme();
  const src = useMemo(() => plateArtUrl(recipe, theme), [recipe, theme]);
  return <img src={src} alt={recipe.title} decoding="async" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />;
}
export const PlateArt = memo(PlateArtImpl);
