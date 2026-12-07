import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Footprints, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { activityBonus, BASELINE_STEPS, calcTargets } from '../lib/calc';
import { ALL_RECIPES, type Recipe } from '../lib/recipes';
import { actions, todayISO, useAppState } from '../lib/store';
import type { MealKey, Profile } from '../lib/types';
import AddFood, { MEAL_LABEL } from './AddFood';
import { Bar, fmt, NumInput, RECIPE_BG, Ring, toast } from './ui';

const MEALS: [MealKey, string, number][] = [
  ['fruehstueck', '☕', 0.25], ['mittag', '🍲', 0.35], ['abend', '🍽️', 0.3], ['snack', '🍎', 0.1],
];

function shiftDate(iso: string, days: number) {
  const d = new Date(iso + 'T12:00:00');
  d.setDate(d.getDate() + days);
  return todayISO(d);
}
function dateLabel(iso: string) {
  const t = todayISO();
  if (iso === t) return 'Heute';
  if (iso === shiftDate(t, -1)) return 'Gestern';
  return new Date(iso + 'T12:00:00').toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short' });
}

export default function Today({ profile, onOpenRecipe }: { profile: Profile; onOpenRecipe: (r: Recipe) => void }) {
  const { entries, extras, settings } = useAppState();
  const [date, setDate] = useState(todayISO());
  const [addFor, setAddFor] = useState<MealKey | null>(null);
  const t = useMemo(() => calcTargets(profile), [profile]);

  const day = entries.filter((e) => e.date === date);
  const sum = day.reduce((a, e) => ({ kcal: a.kcal + e.kcal, protein: a.protein + e.protein, carbs: a.carbs + e.carbs, fat: a.fat + e.fat }), { kcal: 0, protein: 0, carbs: 0, fat: 0 });
  const ex = extras[date] ?? { waterMl: 0 };
  const bonus = settings.activityBonus ? activityBonus(profile, ex.steps) : 0;
  const goal = t.kcal + bonus;
  const left = goal - sum.kcal;
  const glasses = Math.ceil(t.waterMl / 250);

  const suggestions = useMemo(() => {
    if (left < 150) return [];
    const hour = new Date().getHours();
    const meal = hour < 11 ? 'fruehstueck' : left < 350 ? 'snack' : 'hauptgericht';
    return ALL_RECIPES.filter((r) => r.meal === meal && r.perServing.kcal <= left + 50)
      .sort((a, b) => b.perServing.protein / b.perServing.kcal - a.perServing.protein / a.perServing.kcal)
      .slice(0, 6);
  }, [left]);

  return (
    <div className="page">
      <div className="hero">
        <div className="datebar">
          <button onClick={() => setDate(shiftDate(date, -1))} aria-label="Vorheriger Tag"><ChevronLeft size={20} /></button>
          <span>{dateLabel(date)}</span>
          <button onClick={() => setDate(shiftDate(date, 1))} disabled={date >= todayISO()} style={{ opacity: date >= todayISO() ? .3 : 1 }} aria-label="Nächster Tag"><ChevronRight size={20} /></button>
        </div>
        <div className="hero-stats">
          <div className="hero-stat"><b>{fmt(sum.kcal)}</b><span>gegessen</span></div>
          <Ring value={sum.kcal} max={goal}>
            <div>
              <div style={{ fontSize: 34, fontWeight: 800, letterSpacing: -1 }}>{fmt(Math.abs(left))}</div>
              <div className="small" style={{ opacity: .9 }}>{left >= 0 ? 'kcal übrig' : 'kcal drüber'}</div>
            </div>
          </Ring>
          <div className="hero-stat"><b>{fmt(goal)}</b><span>{bonus > 0 ? `Ziel (+${bonus} 🚶)` : 'Ziel'}</span></div>
        </div>
        <div className="macro-row">
          {([['Kohlenhydrate', sum.carbs, t.carbs + Math.round(bonus / 4)], ['Protein', sum.protein, t.protein], ['Fett', sum.fat, t.fat]] as const).map(([l, v, max]) => (
            <div key={l}>
              <div className="label">{l}</div>
              <Bar value={v} max={max} />
              <div className="val">{fmt(v)} / {max} g</div>
            </div>
          ))}
        </div>
      </div>

      {MEALS.map(([key, emo, share]) => {
        const items = day.filter((e) => e.meal === key);
        const kcal = items.reduce((a, e) => a + e.kcal, 0);
        return (
          <div key={key} className="card meal">
            <div className="meal-head">
              <div className="meal-icon">{emo}</div>
              <div className="grow">
                <h3>{MEAL_LABEL[key]}</h3>
                <div className="small muted">{fmt(kcal)} / {fmt(t.kcal * share)} kcal empfohlen</div>
              </div>
              <button className="add-btn" onClick={() => setAddFor(key)} aria-label={`${MEAL_LABEL[key]} hinzufügen`}><Plus size={20} /></button>
            </div>
            {items.length === 0 && (() => {
              const prev = entries.filter((e) => e.date === shiftDate(date, -1) && e.meal === key);
              if (!prev.length) return null;
              const pk = prev.reduce((a, e) => a + e.kcal, 0);
              return (
                <button className="row small bold" style={{ color: 'var(--brand)', gap: 6 }} onClick={() => {
                  const n = actions.copyMeal(shiftDate(date, -1), date, key);
                  toast(`${n} ${n === 1 ? 'Eintrag' : 'Einträge'} von gestern übernommen`);
                }}>
                  <RotateCcw size={14} /> Wie gestern ({prev.length === 1 ? prev[0].name : `${prev.length} Einträge`}, {fmt(pk)} kcal)
                </button>
              );
            })()}
            {items.map((e) => (
              <div key={e.id} className="entry">
                <div className="grow">
                  <div className="ellipsis bold">{e.name}</div>
                  <div className="small muted">{e.amount} · P {fmt(e.protein)} · K {fmt(e.carbs)} · F {fmt(e.fat)}</div>
                </div>
                <b className="small">{e.kcal}</b>
                <button className="del" onClick={() => actions.removeEntry(e.id)} aria-label="Löschen"><Trash2 size={16} /></button>
              </div>
            ))}
          </div>
        );
      })}

      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="row between">
          <h3>💧 Wasser</h3>
          <span className="small muted">{(ex.waterMl / 1000).toFixed(2).replace('.', ',')} / {(t.waterMl / 1000).toFixed(1).replace('.', ',')} l</span>
        </div>
        <div className="water">
          {Array.from({ length: glasses }, (_, i) => (
            <button key={i} className={`glass ${i < ex.waterMl / 250 ? 'full' : ''}`} aria-label={`Glas ${i + 1}`}
              onClick={() => actions.setExtras(date, { waterMl: (i + 1) * 250 === ex.waterMl ? i * 250 : (i + 1) * 250 })} />
          ))}
        </div>
      </div>

      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="row between">
          <h3 className="row" style={{ gap: 6 }}><Footprints size={18} /> Schritte</h3>
          <span className="small muted">Alltag ≈ {fmt(BASELINE_STEPS[profile.everyday])}</span>
        </div>
        {ex.fromHealth ? (
          <div className="row between">
            <b style={{ fontSize: 24 }}>{fmt(ex.steps ?? 0)}</b>
            <span className="small muted" style={{ textAlign: 'right' }}>aus Apple Health{ex.activeKcal ? <><br />{fmt(ex.activeKcal)} aktive kcal</> : null}</span>
          </div>
        ) : (
          <div className="row">
            <NumInput decimal={false} placeholder="Schritte von heute" value={ex.steps}
              onChange={(v) => actions.setExtras(date, { steps: v || undefined })} />
          </div>
        )}
        <Bar value={ex.steps ?? 0} max={Math.max(8000, BASELINE_STEPS[profile.everyday])} color="var(--brand)" />
        <p className="small muted">
          {bonus > 0
            ? `Stark! ${fmt(bonus)} kcal Bonus für Bewegung über deinem Alltagsniveau.`
            : settings.activityBonus
              ? `Ab ${fmt(BASELINE_STEPS[profile.everyday])} Schritten gibt es Bonus-kcal.`
              : 'Bewegungsbonus ist im Profil ausgeschaltet.'}
          {!ex.fromHealth && ' Automatisch aus Apple Health: siehe Profil.'}
        </p>
      </div>

      {date === todayISO() && suggestions.length > 0 && (
        <>
          <h3 style={{ fontSize: 19, fontWeight: 800, marginTop: 4 }}>Passt noch in deinen Tag</h3>
          <div className="chips" style={{ gap: 12 }}>
            {suggestions.map((r) => (
              <button key={r.id} className="recipe-card" style={{ width: 160, flexShrink: 0 }} onClick={() => onOpenRecipe(r)}>
                <div className="recipe-img" style={{ background: RECIPE_BG[r.meal], fontSize: 44 }}>{r.emoji}</div>
                <div className="body"><div className="t">{r.title}</div><div className="small muted">{r.perServing.kcal} kcal · {r.perServing.protein} g P</div></div>
              </button>
            ))}
          </div>
        </>
      )}

      <AddFood open={addFor !== null} meal={addFor ?? 'snack'} date={date} onClose={() => setAddFor(null)} onOpenRecipe={onOpenRecipe} />
    </div>
  );
}
