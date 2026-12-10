import { useState } from 'react';
import { ChevronLeft, Trash2 } from 'lucide-react';
import { actions } from '../lib/store';
import type { CustomFood } from '../lib/types';
import { NumInput, Seg, toast } from './ui';

/**
 * Eigenes Lebensmittel anlegen oder bearbeiten. Werte stehen auf jeder Packung
 * („Nährwerte pro 100 g / 100 ml“). Optional mit Portionsgröße und Barcode.
 */
export default function CustomFoodForm({ initial, barcode, onBack, onSaved, addAfter = true }: {
  initial?: CustomFood;
  barcode?: string;
  onBack: () => void;
  onSaved: (food: CustomFood) => void;
  addAfter?: boolean;
}) {
  const [name, setName] = useState(initial?.name ?? '');
  const [brand, setBrand] = useState(initial?.brand ?? '');
  const [unit, setUnit] = useState<'g' | 'ml'>(initial?.unit ?? 'g');
  const [v, setV] = useState(initial?.per100 ?? { kcal: 0, protein: 0, carbs: 0, fat: 0 });
  const [servingG, setServingG] = useState<number | undefined>(initial?.servingG);
  const [servingLabel, setServingLabel] = useState(initial?.servingLabel ?? '');
  const code = initial?.barcode ?? barcode;

  const macroKcal = v.protein * 4 + v.carbs * 4 + v.fat * 9;
  const suspicious = v.kcal > 0 && macroKcal > v.kcal * 1.25 + 10;
  const valid = name.trim().length > 0 && v.kcal >= 0 && (v.kcal > 0 || macroKcal > 0);

  const field = (k: keyof typeof v, label: string) => (
    <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <span className="small bold muted">{label}</span>
      <NumInput value={v[k] || undefined} onChange={(n) => setV({ ...v, [k]: n ?? 0 })} placeholder="0" />
    </label>
  );

  return (
    <>
      <button className="link-btn" onClick={onBack}><ChevronLeft size={18} /> Zurück</button>
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <h2>{initial ? 'Lebensmittel bearbeiten' : 'Eigenes Lebensmittel'}</h2>
        <input className="input" aria-label="Name" placeholder="Name (z. B. Mamas Lasagne, Proteinbrot)" value={name} onChange={(e) => setName(e.target.value)} />
        <input className="input" aria-label="Marke oder Notiz" placeholder="Marke / Notiz (optional)" value={brand} onChange={(e) => setBrand(e.target.value)} />
        {code && <div className="small muted">Barcode: <b>{code}</b> – wird beim nächsten Scan direkt erkannt.</div>}
      </div>

      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="row between"><b>Nährwerte pro 100</b><div style={{ width: 150 }}><Seg label="Einheit" value={unit} onChange={setUnit} options={[['g', 'g'], ['ml', 'ml']]} /></div></div>
        <p className="small muted">Steht auf der Packung in der Nährwerttabelle.</p>
        {field('kcal', 'Kalorien (kcal)')}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
          {field('protein', 'Protein g')}{field('carbs', 'Kohlenh. g')}{field('fat', 'Fett g')}
        </div>
        {suspicious && <p className="small danger" role="alert">Die Makros ergeben ca. {Math.round(macroKcal)} kcal – bitte die Werte prüfen.</p>}
      </div>

      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <b>Portion (optional)</b>
        <p className="small muted">Z. B. „1 Riegel = 45 g“ – dann kannst du später einfach „1 Riegel“ eintragen.</p>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span className="small bold muted">Bezeichnung</span>
            <input className="input" placeholder="Riegel, Stück …" value={servingLabel} onChange={(e) => setServingLabel(e.target.value)} />
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span className="small bold muted">Menge in {unit}</span>
            <NumInput value={servingG} onChange={setServingG} placeholder="z. B. 45" />
          </label>
        </div>
      </div>

      <button className="btn" disabled={!valid} onClick={() => {
        const food = actions.saveCustomFood({
          id: initial?.id, name: name.trim(), brand: brand.trim() || undefined, unit, per100: v,
          servingG: servingG && servingG > 0 ? servingG : undefined,
          servingLabel: servingG && servingG > 0 ? (servingLabel.trim() || 'Portion') : undefined,
          barcode: code,
        });
        toast(initial ? 'Gespeichert' : `${food.name} angelegt`);
        onSaved(food);
      }}>{initial ? 'Speichern' : addAfter ? 'Anlegen & Menge wählen' : 'Anlegen'}</button>
      {initial && (
        <button className="btn ghost" onClick={() => {
          if (confirm(`„${initial.name}“ löschen? Bereits eingetragene Mahlzeiten bleiben erhalten.`)) { actions.deleteCustomFood(initial.id); onBack(); }
        }}><Trash2 size={16} /> Löschen</button>
      )}
    </>
  );
}
