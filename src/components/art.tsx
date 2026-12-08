import { useMemo } from 'react';
import { ING } from '../data/ingredients';
import type { Recipe } from '../lib/recipes';

/**
 * Bildsprache von Teller: alles ist ein Teller von oben.
 * - DayPlate: der Tagesteller auf „Heute“ – der Rand füllt sich mit Protein/Kohlenhydraten/Fett
 * - PlateArt: generiertes Rezeptbild – die echten Zutaten als Farbflächen auf dem Teller
 */

export const MACRO_COLOR = { protein: '#A23B6A', carbs: '#E0A526', fat: '#7E8F2E' } as const;

const CLOTH: Record<Recipe['meal'], string> = {
  fruehstueck: '#F3E4BE',
  hauptgericht: '#D7E3D3',
  snack: '#F2D6CB',
};

const RED_IDS = new Set(['tomate', 'passiert', 'dosentomate', 'tomatenmark', 'salsa', 'ketchup', 'ketchupNormal', 'tomatensosse', 'paprika', 'ajvar', 'rotebete', 'chili']);
const GREEN_IDS = new Set(['spinat', 'salat', 'rucola', 'feldsalat', 'brokkoli', 'zucchini', 'gurke', 'erbsen', 'edamame', 'bohnenGruen', 'avocado', 'fruehlingszwiebel', 'pesto', 'lauch', 'sellerie', 'spargel', 'kiwi']);

/** Farbe einer Zutat – grob nach Lebensmittelgruppe, Tomatiges rot, Grünes grün. */
export function ingredientColor(id: string): string {
  if (RED_IDS.has(id)) return '#D2462F';
  if (GREEN_IDS.has(id)) return '#5E8C4A';
  const i = ING[id];
  if (!i) return '#C9C2B4';
  switch (i.group) {
    case 'Gemüse': return id === 'karotte' || id === 'kuerbis' || id === 'suesskartoffel' ? '#E38B3C' : id === 'mais' ? '#EDC54A' : '#8DAA62';
    case 'Obst': return id === 'banane' ? '#F0D46A' : id === 'apfel' ? '#B9C86A' : '#B23A63';
    case 'Getreide & Beilagen': case 'Brot & Frühstück': return id.includes('kartoffel') || id === 'gnocchi' ? '#E6CB7E' : id === 'reis' || id === 'reisGekocht' || id === 'reisnudeln' ? '#F4EEDC' : '#D6AE6B';
    case 'Fleisch & Fisch': return i.diet === 'fisch' ? '#EE9A7E' : '#B0654E';
    case 'Ei & Milch': case 'Aufschnitt & Käse': return id === 'ei' ? '#F2C94C' : '#EFE3BF';
    case 'Pflanzliches Protein': return id === 'tofu' || id === 'raeuchertofu' ? '#EDE2C4' : '#9C7A4E';
    case 'Öle, Nüsse & Saucen': return id === 'kakao' || id === 'zartbitter' ? '#5B3A2C' : '#B8892E';
    case 'Snacks & Süßes': return '#6B4A3A';
    case 'Getränke': return '#B9CFDD';
    default: return '#C98A4A';
  }
}

/** kleiner deterministischer Zufall aus der Rezept-ID */
function rng(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

const SKIP = new Set(['olivenoel', 'rapsoel', 'bruehe', 'zitrone', 'limette', 'knoblauch', 'sojasosse', 'senf', 'honig', 'ahornsirup', 'kokosoel', 'balsamico', 'zucker']);

const BED_GROUPS = new Set(['Getreide & Beilagen', 'Brot & Frühstück']);

/** weiche, leicht unregelmäßige Fläche (z. B. Reis- oder Nudelbett) */
function blobPath(cx: number, cy: number, r: number, rand: () => number) {
  const n = 9;
  const pts = Array.from({ length: n }, (_, k) => {
    const a = (k / n) * Math.PI * 2;
    const rr = r * (0.86 + rand() * 0.22);
    return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr];
  });
  let d = `M ${(pts[0][0] + pts[n - 1][0]) / 2} ${(pts[0][1] + pts[n - 1][1]) / 2}`;
  for (let k = 0; k < n; k++) {
    const [x, y] = pts[k];
    const [nx, ny] = pts[(k + 1) % n];
    d += ` Q ${x} ${y} ${(x + nx) / 2} ${(y + ny) / 2}`;
  }
  return d + ' Z';
}

export function PlateArt({ recipe, round = 0 }: { recipe: Recipe; round?: number }) {
  const art = useMemo(() => {
    const rand = rng(recipe.id);
    const items = recipe.ingredients
      .filter(([id, g]) => !SKIP.has(id) && g >= 8)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 7);
    const total = items.reduce((a, [, g]) => a + g, 0) || 1;
    // Beilage (Reis, Nudeln, Brot …) als Bett in der Mitte
    const bedIdx = items.findIndex(([id]) => BED_GROUPS.has(ING[id]?.group ?? ''));
    const bed = bedIdx >= 0 ? items[bedIdx] : null;
    const rest = items.filter((_, k) => k !== bedIdx);
    const bedShape = bed ? { d: blobPath(50, 50, 13 + Math.sqrt(bed[1] / total) * 9, rand), color: ingredientColor(bed[0]) } : null;

    const pieces: { x: number; y: number; w: number; h: number; rot: number; color: string; round: boolean }[] = [];
    const start = rand() * Math.PI * 2;
    const restTotal = rest.reduce((a, [, g]) => a + g, 0) || 1;
    let angle = start;
    for (const [id, g] of rest) {
      const span = Math.max(0.55, (g / restTotal) * Math.PI * 2);
      const share = g / total;
      const count = Math.max(3, Math.min(11, Math.round(3 + share * 18)));
      const color = ingredientColor(id);
      const leafy = GREEN_IDS.has(id);
      for (let k = 0; k < count; k++) {
        const a = angle + rand() * span;
        const dist = (bed ? 14 : 6) + rand() * (bed ? 13 : 20);
        const size = 2.6 + rand() * 2.4 + share * 4;
        pieces.push({
          x: 50 + Math.cos(a) * dist, y: 50 + Math.sin(a) * dist,
          w: size * (leafy ? 1.5 : 1.15), h: size * (leafy ? 0.8 : 1), rot: rand() * 180, color, round: leafy || rand() > 0.45,
        });
      }
      angle += span;
    }
    const herbs = recipe.extras?.length ? Array.from({ length: 7 }, () => ({ x: 26 + rand() * 48, y: 26 + rand() * 48 })) : [];
    return { bedShape, pieces, herbs };
  }, [recipe]);

  return (
    <svg viewBox="0 0 100 100" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" role="img" aria-label={recipe.title}
      style={{ display: 'block', background: CLOTH[recipe.meal], borderRadius: round }}>
      <circle cx="51" cy="52" r="37" fill="rgba(27,36,32,.07)" />
      <circle cx="50" cy="50" r="37" fill="#FBFBF8" />
      <circle cx="50" cy="50" r="30" fill="none" stroke="#ECEEE8" strokeWidth="0.9" />
      {art.bedShape && <path d={art.bedShape.d} fill={art.bedShape.color} opacity=".95" />}
      {art.pieces.map((p, k) => p.round
        ? <ellipse key={k} cx={p.x} cy={p.y} rx={p.w / 2} ry={p.h / 2} fill={p.color} transform={`rotate(${p.rot} ${p.x} ${p.y})`} />
        : <rect key={k} x={p.x - p.w / 2} y={p.y - p.h / 2} width={p.w} height={p.h} rx={p.h * 0.28} fill={p.color} transform={`rotate(${p.rot} ${p.x} ${p.y})`} />)}
      {art.herbs.map((h, k) => <circle key={k} cx={h.x} cy={h.y} r=".7" fill="#3F6B35" />)}
    </svg>
  );
}

/**
 * Tagesteller: Rand = Kalorien heute. Die Farbe zeigt, woher sie kommen
 * (Protein, Kohlenhydrate, Fett). Über dem Ziel wird der Überschuss rot markiert.
 */
export function DayPlate({ eaten, goal, protein, carbs, fat, size = 248, children }: {
  eaten: number; goal: number; protein: number; carbs: number; fat: number; size?: number; children?: React.ReactNode;
}) {
  const R = 44, C = 2 * Math.PI * R;
  const kcalP = protein * 4, kcalC = carbs * 4, kcalF = fat * 9;
  const macroSum = kcalP + kcalC + kcalF || 1;
  const filled = Math.min(1, goal > 0 ? eaten / goal : 0);
  const parts = [
    { key: 'p', color: MACRO_COLOR.protein, len: (kcalP / macroSum) * filled * C },
    { key: 'c', color: MACRO_COLOR.carbs, len: (kcalC / macroSum) * filled * C },
    { key: 'f', color: MACRO_COLOR.fat, len: (kcalF / macroSum) * filled * C },
  ];
  let offset = 0;
  const over = eaten > goal;
  return (
    <div style={{ position: 'relative', width: size, height: size }}>
      <svg viewBox="0 0 100 100" width={size} height={size} style={{ display: 'block' }}>
        <circle cx="50.8" cy="51.6" r="48" fill="rgba(27,36,32,.06)" />
        <circle cx="50" cy="50" r="48" fill="#FFFFFF" />
        <circle cx="50" cy="50" r={R} fill="none" stroke="#ECEEE8" strokeWidth="5" />
        <g transform="rotate(-90 50 50)">
          {parts.map((p) => {
            const el = p.len > 0.01 ? (
              <circle key={p.key} cx="50" cy="50" r={R} fill="none" stroke={p.color} strokeWidth="5"
                strokeDasharray={`${p.len} ${C}`} strokeDashoffset={-offset} style={{ transition: 'stroke-dasharray .6s ease, stroke-dashoffset .6s ease' }} />
            ) : null;
            offset += p.len;
            return el;
          })}
        </g>
        {over && <circle cx="50" cy="50" r={R + 4.2} fill="none" stroke="#D7402B" strokeWidth="1.6" strokeDasharray={`${Math.min(1, (eaten - goal) / goal) * 2 * Math.PI * (R + 4.2)} 999`} transform="rotate(-90 50 50)" />}
        <circle cx="50" cy="50" r="36" fill="none" stroke="#F1F2EE" strokeWidth=".8" />
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', textAlign: 'center' }}>{children}</div>
    </div>
  );
}
