import { useTargets } from '../lib/adaptive';
import { useMemo, useState } from 'react';
import { ChevronDown, ChevronLeft, Clock, Heart, Minus, Plus, Search, Users } from 'lucide-react';
import { ING } from '../data/ingredients';
import { ALL_RECIPES, FILTER_TAGS, scaleGrams, type Recipe, type Tag } from '../lib/recipes';
import { actions, todayISO, useAppState } from '../lib/store';
import type { MealKey, Profile } from '../lib/types';
import { MEAL_LABEL } from './AddFood';
import RecipeImage from './RecipeImage';
import PhotoButton from './PhotoButton';
import { fmt, NumInput, plural, Seg, toast, Toggle } from './ui';

type MealFilter = 'alle' | Recipe['meal'] | 'favoriten';

export function RecipeList({ onOpen }: { onOpen: (r: Recipe) => void }) {
  const { favorites } = useAppState();
  const [meal, setMeal] = useState<MealFilter>('alle');
  const [tags, setTags] = useState<Tag[]>([]);
  const [q, setQ] = useState('');

  const list = useMemo(() => {
    const n = q.trim().toLowerCase();
    return ALL_RECIPES.filter((r) =>
      (meal === 'alle' || (meal === 'favoriten' ? favorites.includes(r.id) : r.meal === meal)) &&
      tags.every((t) => r.allTags.includes(t)) &&
      (!n || r.title.toLowerCase().includes(n) || r.ingredients.some(([id]) => ING[id].name.toLowerCase().includes(n))));
  }, [meal, tags, q, favorites]);

  return (
    <div className="page">
      <div>
        <h1 className="page-title">Rezepte</h1>
        <p className="sub" style={{ marginTop: 6 }}>Jedes Gericht lässt sich auf deine Kalorien oder die Personenzahl umrechnen.</p>
      </div>
      <div className="row" style={{ position: 'relative' }}>
        <Search size={18} style={{ position: 'absolute', left: 14, color: 'var(--muted)' }} aria-hidden="true" />
        <input className="input" type="search" aria-label="Rezept oder Zutat suchen" style={{ paddingLeft: 42 }} placeholder="Rezept oder Zutat suchen" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <Seg label="Mahlzeit" value={meal} onChange={setMeal} options={[['alle', 'Alle'], ['fruehstueck', 'Frühstück'], ['hauptgericht', 'Gerichte'], ['snack', 'Snacks'], ['favoriten', <Heart key="h" size={17} fill={meal === 'favoriten' ? 'currentColor' : 'none'} />, 'Gemerkte Rezepte']]} />
      <div className="chips" role="group" aria-label="Filter">
        {FILTER_TAGS.map((t) => (
          <button key={t} className={`chip ${tags.includes(t) ? 'on' : ''}`} aria-pressed={tags.includes(t)} onClick={() => setTags(tags.includes(t) ? tags.filter((x) => x !== t) : [...tags, t])}>{t}</button>
        ))}
      </div>
      <div className="small muted" aria-live="polite">{plural(list.length, 'Rezept', 'Rezepte')}</div>
      <div className="recipe-grid">
        {list.map((r) => (
          <button key={r.id} className="recipe-card" onClick={() => onOpen(r)}>
            <div className="recipe-img">
              <RecipeImage recipe={r} />
              {favorites.includes(r.id) && <span className="fav" aria-label="Gemerkt"><Heart size={15} fill="var(--protein)" color="var(--protein)" /></span>}
              {r.allTags.includes('High Protein') && <span className="pill">{r.perServing.protein} g Protein</span>}
            </div>
            <div className="t">{r.title}</div>
            <div className="m">{r.perServing.kcal} kcal in {r.time} Min.</div>
          </button>
        ))}
      </div>
      {list.length === 0 && (
        <div className="card center stack">
          <span className="sub">{meal === 'favoriten' && !q && !tags.length ? 'Noch nichts gemerkt. Tippe bei einem Rezept auf das Herz.' : 'Keine Rezepte für diese Filter.'}</span>
          {(tags.length > 0 || q) && <button className="btn secondary" onClick={() => { setTags([]); setQ(''); }}>Filter zurücksetzen</button>}
        </div>
      )}
    </div>
  );
}

const MEAL_SHARE: Record<Recipe['meal'], number> = { fruehstueck: 0.25, hauptgericht: 0.35, snack: 0.1 };

export function RecipeDetail({ recipe: r, profile, onBack }: { recipe: Recipe; profile: Profile; onBack: () => void }) {
  const { favorites } = useAppState();
  const { targets } = useTargets(profile);
  const [people, setPeople] = useState(r.servings);
  const [fit, setFit] = useState(false);
  const [kcalTarget, setKcalTarget] = useState(Math.round((targets.kcal * MEAL_SHARE[r.meal]) / 10) * 10);
  const defaultMeal: MealKey = r.meal === 'fruehstueck' ? 'fruehstueck' : r.meal === 'snack' ? 'snack' : new Date().getHours() < 15 ? 'mittag' : 'abend';
  const [meal, setMeal] = useState<MealKey>(defaultMeal);

  const factor = fit && kcalTarget > 0 ? kcalTarget / r.perServing.kcal : 1; // pro Portion
  const per = { kcal: r.perServing.kcal * factor, protein: r.perServing.protein * factor, carbs: r.perServing.carbs * factor, fat: r.perServing.fat * factor };
  const fav = favorites.includes(r.id);

  return (
    <div className="page">
      <div className="recipe-hero">
        <RecipeImage recipe={r} />
        <PhotoButton recipe={r} />
        <button className="hero-btn back" onClick={onBack} aria-label="Zurück zu den Rezepten"><ChevronLeft size={22} /></button>
        <button className="hero-btn favbtn" onClick={() => { actions.toggleFavorite(r.id); toast(fav ? 'Nicht mehr gemerkt' : 'Gemerkt – unter dem Herz in der Rezeptliste'); }} aria-label={fav ? 'Nicht mehr merken' : 'Rezept merken'} aria-pressed={fav}>
          <Heart size={19} fill={fav ? 'var(--protein)' : 'none'} color={fav ? 'var(--protein)' : 'currentColor'} />
        </button>
      </div>
      <div>
        <h1 style={{ fontSize: 28, fontWeight: 700, letterSpacing: -0.6, lineHeight: 1.1 }}>{r.title}</h1>
        <div className="row small muted" style={{ marginTop: 10, gap: 6, flexWrap: 'wrap' }}>
          <span className="row" style={{ gap: 4, marginRight: 4 }}><Clock size={14} /> {r.time} Min.</span>
          {r.allTags.slice(0, 3).map((t) => <span key={t} className="tag">{t}</span>)}
        </div>
      </div>

      <div className="card stack" style={{ gap: 12 }}>
        <div className="small muted">Pro Portion{fit ? ', angepasst' : ''}</div>
        <div className="nutri">
          <div><b>{fmt(per.kcal)}</b><span>kcal</span></div>
          <div><b className="c-protein">{fmt(per.protein)} g</b><span>Protein</span></div>
          <div><b className="c-carbs">{fmt(per.carbs)} g</b><span>Kohlenh.</span></div>
          <div><b className="c-fat">{fmt(per.fat)} g</b><span>Fett</span></div>
        </div>
      </div>

      <div className="card stack" style={{ gap: 6 }}>
        <div className="row between" style={{ minHeight: 48 }}>
          <span className="row bold" style={{ gap: 8 }}><Users size={18} /> Portionen</span>
          <div className="stepper">
            <button onClick={() => setPeople(Math.max(1, people - 1))} disabled={people <= 1} aria-label="Eine Portion weniger"><Minus size={16} /></button>
            <b aria-live="polite">{people}</b>
            <button onClick={() => setPeople(Math.min(12, people + 1))} disabled={people >= 12} aria-label="Eine Portion mehr"><Plus size={16} /></button>
          </div>
        </div>
        <Toggle checked={fit} onChange={setFit} label="An meine Kalorien anpassen" hint="Mengen so umrechnen, dass eine Portion zu deinem Ziel passt" />
        {fit && (
          <div className="row">
            <NumInput decimal={false} aria-label="Kalorien pro Portion" value={kcalTarget || undefined} onChange={(v) => setKcalTarget(v ?? 0)} style={{ fontWeight: 700 }} />
            <span className="small muted" style={{ whiteSpace: 'nowrap' }}>kcal pro Portion</span>
          </div>
        )}
      </div>

      <div className="card">
        <h2 style={{ marginBottom: 6 }}>Zutaten für {plural(people, 'Portion', 'Portionen')}</h2>
        {r.ingredients.map(([id, g, note]) => {
          const ing = ING[id];
          const grams = (g / r.servings) * people * factor;
          const pieces = ing.piece && grams >= ing.piece.g * 0.5 ? ` (≈ ${Math.round((grams / ing.piece.g) * 2) / 2} ${ing.piece.label})`.replace('.', ',') : '';
          return (
            <div key={id} className="ing-row">
              <span>{ing.name}{note ? <span className="muted small"> – {note}</span> : null}</span>
              <b style={{ whiteSpace: 'nowrap', marginLeft: 10 }}>{scaleGrams(grams, ing.unit)}<span className="muted small" style={{ fontWeight: 400 }}>{pieces}</span></b>
            </div>
          );
        })}
        {r.extras && <p className="small muted" style={{ marginTop: 10 }}>Außerdem: {r.extras.join(', ')}</p>}
      </div>

      <div className="card stack" style={{ gap: 14 }}>
        <h2>Zubereitung</h2>
        <ol style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 14 }}>
          {r.steps.map((s, i) => <li key={i} className="step"><span className="n" aria-hidden="true">{i + 1}</span><span>{s}</span></li>)}
        </ol>
      </div>

      {/* Feste Leiste: Eintragen geht von überall auf der Seite */}
      <div className="cta-bar">
        <div className="select-wrap">
          <select className="input meal-select" aria-label="Mahlzeit" value={meal} onChange={(e) => setMeal(e.target.value as MealKey)}>
            {(Object.keys(MEAL_LABEL) as MealKey[]).map((k) => <option key={k} value={k}>{MEAL_LABEL[k]}</option>)}
          </select>
          <ChevronDown size={16} aria-hidden="true" />
        </div>
        <button className="btn" onClick={() => {
          const added = actions.addEntry({ date: todayISO(), meal, name: r.title, amount: fit ? `1 Portion (${fmt(per.kcal)} kcal)` : '1 Portion', source: 'rezept',
            kcal: Math.round(per.kcal), protein: Math.round(per.protein), carbs: Math.round(per.carbs), fat: Math.round(per.fat) });
          toast(`Zu ${MEAL_LABEL[meal]} hinzugefügt`, { label: 'Rückgängig', run: () => actions.removeEntry(added.id) });
        }}>Eintragen ({fmt(per.kcal)} kcal)</button>
      </div>
    </div>
  );
}
