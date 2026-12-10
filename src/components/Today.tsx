import { useTargets } from '../lib/adaptive';
import { useMemo, useState } from 'react';
import { Droplet, Footprints, Minus, Plus, RotateCcw, X } from 'lucide-react';
import { activityBonusInfo, BASELINE_STEPS } from '../lib/calc';
import { quickPicks } from '../lib/quick';
import { ALL_RECIPES, type Recipe } from '../lib/recipes';
import { actions, todayISO, useAppState } from '../lib/store';
import type { DiaryEntry, MealKey, Profile } from '../lib/types';
import EditEntry from './EditEntry';
import AddFood, { MEAL_LABEL } from './AddFood';
import { DayPlate, MACRO_COLOR } from './art';
import RecipeImage from './RecipeImage';
import { Bar, fmt, liters, NumInput, toast } from './ui';

const MEALS: [MealKey, number][] = [['fruehstueck', 0.25], ['mittag', 0.35], ['abend', 0.3], ['snack', 0.1]];
const GLASS = 250;

export function shiftDate(iso: string, days: number) {
  const d = new Date(iso + 'T12:00:00');
  d.setDate(d.getDate() + days);
  return todayISO(d);
}
function heading(iso: string) {
  const t = todayISO();
  if (iso === t) return 'Heute';
  if (iso === shiftDate(t, -1)) return 'Gestern';
  return new Date(iso + 'T12:00:00').toLocaleDateString('de-DE', { weekday: 'long' });
}
const longDate = (iso: string) => new Date(iso + 'T12:00:00').toLocaleDateString('de-DE', { day: 'numeric', month: 'long' });

export default function Today({ profile, onOpenRecipe }: { profile: Profile; onOpenRecipe: (r: Recipe) => void }) {
  const { entries, extras, settings, foodFavorites } = useAppState();
  const [date, setDate] = useState(todayISO());
  const [addFor, setAddFor] = useState<MealKey | null>(null);
  const [editSteps, setEditSteps] = useState(false);
  const [editing, setEditing] = useState<DiaryEntry | null>(null);
  const { targets: t } = useTargets(profile);
  const today = todayISO();

  const day = entries.filter((e) => e.date === date);
  const sum = day.reduce((a, e) => ({ kcal: a.kcal + e.kcal, protein: a.protein + e.protein, carbs: a.carbs + e.carbs, fat: a.fat + e.fat }), { kcal: 0, protein: 0, carbs: 0, fat: 0 });
  const ex = extras[date] ?? { waterMl: 0 };
  const bonusInfo = settings.activityBonus ? activityBonusInfo(profile, ex) : { kcal: 0, source: null };
  const bonus = bonusInfo.kcal;
  const goal = t.kcal + bonus;
  const left = goal - sum.kcal;
  const baseline = BASELINE_STEPS[profile.everyday];

  // Woche (Mo–So) rund um den gewählten Tag
  const week = useMemo(() => {
    const d = new Date(date + 'T12:00:00');
    const monday = shiftDate(date, -((d.getDay() + 6) % 7));
    return Array.from({ length: 7 }, (_, i) => {
      const iso = shiftDate(monday, i);
      const kcal = entries.filter((e) => e.date === iso).reduce((a, e) => a + e.kcal, 0);
      const long = new Date(iso + 'T12:00:00').toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
      return { iso, kcal, long, wd: new Date(iso + 'T12:00:00').toLocaleDateString('de-DE', { weekday: 'short' }).slice(0, 2), dn: Number(iso.slice(8)) };
    });
  }, [date, entries]);

  const suggestions = useMemo(() => {
    if (left < 150) return [];
    const hour = new Date().getHours();
    const meal = hour < 11 ? 'fruehstueck' : left < 350 ? 'snack' : 'hauptgericht';
    return ALL_RECIPES.filter((r) => r.meal === meal && r.perServing.kcal <= left + 50)
      .sort((a, b) => b.perServing.protein / b.perServing.kcal - a.perServing.protein / a.perServing.kcal)
      .slice(0, 6);
  }, [left]);

  const addWater = (delta: number) => {
    const next = Math.max(0, ex.waterMl + delta);
    actions.setExtras(date, { waterMl: next });
  };

  return (
    <div className="page">
      <div className="today-head">
        <div>
          <h1>{heading(date)}</h1>
          <div className="small muted">{longDate(date)}</div>
        </div>
        {date !== today && <button className="link-btn" onClick={() => setDate(today)}>Zu heute</button>}
      </div>

      <div className="weekstrip" role="group" aria-label="Tag wählen">
        {week.map((w) => (
          <button key={w.iso} aria-pressed={w.iso === date} aria-label={`${w.long}${w.kcal > 0 ? `, ${fmt(w.kcal)} kcal` : ''}`} disabled={w.iso > today}
            className={`wday ${w.iso === date ? 'on' : ''} ${w.kcal > 0 ? (Math.abs(w.kcal - t.kcal) <= t.kcal * 0.1 ? 'hit' : 'logged') : ''}`}
            onClick={() => setDate(w.iso)}>
            {w.wd}<b>{w.dn}</b><i />
          </button>
        ))}
      </div>

      <div className="plate-wrap">
        <DayPlate eaten={sum.kcal} goal={goal} protein={sum.protein} carbs={sum.carbs} fat={sum.fat}>
          <div>
            <div className={`plate-num ${left < 0 ? 'over' : ''}`}>{fmt(Math.abs(left))}</div>
            <div className="plate-label">{left >= 0 ? 'kcal übrig' : 'kcal über dem Ziel'}</div>
            <div className="plate-goal">{fmt(sum.kcal)} von {fmt(goal)}{bonus > 0 ? ` (+${bonus} Bewegung)` : ''}</div>
          </div>
        </DayPlate>
        <div className="macros">
          {([['Protein', sum.protein, t.protein, MACRO_COLOR.protein], ['Kohlenhydrate', sum.carbs, t.carbs + Math.round(bonus / 4), MACRO_COLOR.carbs], ['Fett', sum.fat, t.fat, MACRO_COLOR.fat]] as const).map(([l, v, max, c]) => (
            <div key={l} className="macro" style={{ ['--c' as string]: c }}>
              <div className="k">{l}</div>
              <div className="v">{fmt(v)} <span>/ {max} g</span></div>
              <Bar value={v} max={max} color={c} />
            </div>
          ))}
        </div>
      </div>

      <div className="meals">
        {MEALS.map(([key, share]) => {
          const items = day.filter((e) => e.meal === key);
          const kcal = items.reduce((a, e) => a + e.kcal, 0);
          const prev = items.length === 0 ? entries.filter((e) => e.date === shiftDate(date, -1) && e.meal === key) : [];
          const picks = items.length === 0 ? quickPicks(entries, foodFavorites, key, date) : [];
          return (
            <section key={key} className="meal" aria-labelledby={`meal-${key}`}>
              <div className="meal-head">
                <div className="grow">
                  <h2 id={`meal-${key}`}>{MEAL_LABEL[key]}</h2>
                  <div className="meal-kcal">{kcal > 0 ? `${fmt(kcal)} kcal` : `Vorschlag: ca. ${fmt(Math.round((goal * share) / 10) * 10)} kcal`}</div>
                </div>
                <button className="add-btn" onClick={() => setAddFor(key)} aria-label={`${MEAL_LABEL[key]} hinzufügen`}><Plus size={20} /></button>
              </div>
              {(prev.length > 0 || picks.length > 0) && (
                <div className="quick-row">
                  {prev.length > 0 && (
                    <button className="qchip" onClick={() => {
                      const n = actions.copyMeal(shiftDate(date, -1), date, key);
                      toast(`${n} ${n === 1 ? 'Eintrag' : 'Einträge'} von gestern übernommen`);
                    }}>
                      <RotateCcw size={15} /> Wie gestern <span>{prev.length === 1 ? prev[0].name : `${prev.length} Einträge`}, {fmt(prev.reduce((a, e) => a + e.kcal, 0))} kcal</span>
                    </button>
                  )}
                  {picks.map((q) => (
                    <button key={q.key} className="qchip" aria-label={`${q.name}, ${q.amount}, zu ${MEAL_LABEL[key]} hinzufügen`} onClick={() => {
                      const added = actions.addEntry({ ...q.entry, date, meal: key });
                      toast(`${q.name} hinzugefügt`, { label: 'Rückgängig', run: () => actions.removeEntry(added.id) });
                    }}>
                      <Plus size={15} /> {q.name} <span>{q.amount}</span>
                    </button>
                  ))}
                </div>
              )}
              {items.map((e) => (
                <div key={e.id} className="entry">
                  <button className="entry-btn" onClick={() => setEditing(e)} aria-label={`${e.name}, ${e.amount}, ${e.kcal} kcal – bearbeiten`}>
                    <div className="grow">
                      <div className="ellipsis">{e.name}</div>
                      <div className="small muted">{e.amount}</div>
                    </div>
                    <span className="small" style={{ fontWeight: 600 }}>{e.kcal} kcal</span>
                  </button>
                  <button className="del" onClick={() => {
                    const removed = actions.removeEntry(e.id);
                    if (removed) toast(`${e.name} gelöscht`, { label: 'Rückgängig', run: () => actions.restoreEntry(removed) });
                  }} aria-label={`${e.name} löschen`}><X size={18} /></button>
                </div>
              ))}
            </section>
          );
        })}
      </div>

      <div className="mini-cards">
        <div className="mini">
          <div className="t"><Droplet size={16} color="var(--water)" /> Wasser</div>
          <div className="n" aria-live="polite">{liters(ex.waterMl)} <span>/ {liters(t.waterMl)} l</span></div>
          <Bar value={ex.waterMl} max={t.waterMl} color="var(--water)" />
          <div className="foot">
            <button className="round-btn" onClick={() => addWater(-GLASS)} disabled={ex.waterMl <= 0} aria-label="Ein Glas weniger"><Minus size={18} /></button>
            <button className="pill-btn" onClick={() => addWater(GLASS)} aria-label="Ein Glas Wasser (250 ml) dazu"><Plus size={16} /> Glas</button>
          </div>
        </div>
        <div className="mini">
          <div className="t"><Footprints size={16} /> Schritte</div>
          {editSteps && !ex.fromHealth ? (
            <NumInput decimal={false} autoFocus placeholder="z. B. 8500" aria-label="Schritte heute" value={ex.steps}
              onChange={(v) => actions.setExtras(date, { steps: v || undefined })} onBlur={() => setEditSteps(false)} />
          ) : (
            <button className="n" onClick={() => !ex.fromHealth && setEditSteps(true)} aria-label={ex.fromHealth ? `${fmt(ex.steps ?? 0)} Schritte aus Apple Health` : 'Schritte eintragen'}>
              {ex.steps ? fmt(ex.steps) : <span style={{ fontSize: 16, color: 'var(--brand)', fontWeight: 650 }}>Eintragen</span>}
            </button>
          )}
          <Bar value={ex.steps ?? 0} max={baseline} color="var(--brand)" />
          <div className="s foot" style={{ display: 'block' }}>
            {bonus > 0
              ? `+${fmt(bonus)} kcal Bonus ${bonusInfo.source === 'energie' ? `(${fmt(ex.activeKcal ?? 0)} aktive kcal)` : 'für deine Schritte'}`
              : ex.fromHealth ? `Aus Apple Health${ex.activeKcal ? `, ${fmt(ex.activeKcal)} aktive kcal` : ''}`
              : settings.activityBonus ? `Bonus ab ${fmt(baseline)} Schritten` : 'Bewegungsbonus ist aus'}
          </div>
        </div>
      </div>

      {date === today && suggestions.length > 0 && (
        <>
          <h2 className="section-title">Passt noch in deinen Tag</h2>
          <div className="chips" style={{ gap: 12 }}>
            {suggestions.map((r) => (
              <button key={r.id} className="recipe-card" style={{ width: 150, flexShrink: 0 }} onClick={() => onOpenRecipe(r)}>
                <div className="recipe-img"><RecipeImage recipe={r} /></div>
                <div className="t">{r.title}</div>
                <div className="m">{r.perServing.kcal} kcal, {r.perServing.protein} g Protein</div>
              </button>
            ))}
          </div>
        </>
      )}

      <EditEntry entry={editing} onClose={() => setEditing(null)} />
      <AddFood open={addFor !== null} meal={addFor ?? 'snack'} date={date} onClose={() => setAddFor(null)} onOpenRecipe={onOpenRecipe} />
    </div>
  );
}
