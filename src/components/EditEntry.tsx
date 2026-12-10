import { useEffect, useState } from 'react';
import { Minus, Plus, Trash2 } from 'lucide-react';
import { actions, todayISO } from '../lib/store';
import type { DiaryEntry, MealKey } from '../lib/types';
import { MEAL_LABEL } from './AddFood';
import { fmt, NumInput, Seg, Sheet, toast } from './ui';

/**
 * Eintrag nachträglich ändern: Menge, Mahlzeit, Tag.
 * Mit gespeicherter Grundlage (Nährwerte je 100 g/ml) wird exakt in Gramm umgerechnet,
 * sonst (Rezept, Schnell-Eintrag, ältere Einträge) per Faktor.
 */
export default function EditEntry({ entry, onClose }: { entry: DiaryEntry | null; onClose: () => void }) {
  const [grams, setGrams] = useState<number | undefined>();
  const [factor, setFactor] = useState(1);
  const [meal, setMeal] = useState<MealKey>('mittag');
  const [date, setDate] = useState(todayISO());

  useEffect(() => {
    if (!entry) return;
    setGrams(entry.base?.grams);
    setFactor(1);
    setMeal(entry.meal);
    setDate(entry.date);
  }, [entry]);

  if (!entry) return <Sheet open={false} onClose={onClose} title="">{null}</Sheet>;

  const base = entry.base;
  const k = base ? (grams ?? 0) / 100 : factor;
  const v = base
    ? { kcal: base.per100.kcal * k, protein: base.per100.protein * k, carbs: base.per100.carbs * k, fat: base.per100.fat * k }
    : { kcal: entry.kcal * k, protein: entry.protein * k, carbs: entry.carbs * k, fat: entry.fat * k };
  const valid = base ? (grams ?? 0) > 0 : factor > 0;

  const save = () => {
    const amount = base
      ? `${fmt(grams ?? 0)} ${base.unit}`
      : factor === 1 ? entry.amount
      : entry.amount.startsWith('1 Portion') ? `${String(factor).replace('.', ',')} Portionen` : `${String(factor).replace('.', ',')} × ${entry.amount}`;
    actions.updateEntry(entry.id, {
      meal, date, amount,
      kcal: Math.round(v.kcal), protein: +v.protein.toFixed(1), carbs: +v.carbs.toFixed(1), fat: +v.fat.toFixed(1),
      base: base ? { ...base, grams: grams ?? 0 } : undefined,
    });
    toast('Änderung gespeichert');
    onClose();
  };

  return (
    <Sheet open onClose={onClose} title="Eintrag bearbeiten">
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div>
          <h2 style={{ fontSize: 18 }}>{entry.name}</h2>
          <div className="small muted">Bisher: {entry.amount}, {entry.kcal} kcal</div>
        </div>
        {base ? (
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span className="small muted">Menge in {base.unit}</span>
            <div className="row">
              <NumInput value={grams} onChange={setGrams} style={{ fontSize: 22, fontWeight: 650, textAlign: 'center' }} />
              <span className="bold muted">{base.unit}</span>
            </div>
          </label>
        ) : (
          <div className="row between">
            <span>Menge</span>
            <div className="stepper">
              <button onClick={() => setFactor(Math.max(0.25, +(factor - 0.25).toFixed(2)))} disabled={factor <= 0.25} aria-label="Weniger"><Minus size={16} /></button>
              <b>{String(factor).replace('.', ',')}×</b>
              <button onClick={() => setFactor(+(factor + 0.25).toFixed(2))} aria-label="Mehr"><Plus size={16} /></button>
            </div>
          </div>
        )}
        <div className="nutri">
          <div><b>{fmt(v.kcal)}</b><span>kcal</span></div>
          <div><b className="c-protein">{fmt(v.protein)} g</b><span>Protein</span></div>
          <div><b className="c-carbs">{fmt(v.carbs)} g</b><span>Kohlenh.</span></div>
          <div><b className="c-fat">{fmt(v.fat)} g</b><span>Fett</span></div>
        </div>
      </div>

      <div className="list-label">Mahlzeit</div>
      <Seg label="Mahlzeit" value={meal} onChange={setMeal} options={(Object.keys(MEAL_LABEL) as MealKey[]).map((m) => [m, MEAL_LABEL[m].replace('essen', '')])} />
      <div className="list-label">Tag</div>
      <input className="input" type="date" aria-label="Tag" value={date} max={todayISO()} onChange={(e) => e.target.value && setDate(e.target.value)} />

      <button className="btn" style={{ marginTop: 10 }} disabled={!valid} onClick={save}>Änderung speichern</button>
      <button className="btn ghost danger" onClick={() => {
        const removed = actions.removeEntry(entry.id);
        onClose();
        if (removed) toast(`${removed.name} gelöscht`, { label: 'Rückgängig', run: () => actions.restoreEntry(removed) });
      }}><Trash2 size={16} /> Eintrag löschen</button>
    </Sheet>
  );
}
