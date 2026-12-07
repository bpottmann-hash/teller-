import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronLeft, Loader2, Search, Zap } from 'lucide-react';
import { INGREDIENTS } from '../data/ingredients';
import { lookupBarcode, searchProducts, type FoodItem } from '../lib/off';
import { ALL_RECIPES, type Recipe } from '../lib/recipes';
import { actions, useAppState } from '../lib/store';
import type { MealKey } from '../lib/types';
import Scanner from './Scanner';
import { fmt, RECIPE_BG, Seg, Sheet, toast } from './ui';

export const MEAL_LABEL: Record<MealKey, string> = { fruehstueck: 'Frühstück', mittag: 'Mittagessen', abend: 'Abendessen', snack: 'Snacks' };

const localItems: FoodItem[] = INGREDIENTS.map((i) => ({
  key: `ing:${i.id}`,
  name: i.name,
  brand: i.group,
  per100: { kcal: i.kcal, protein: i.p, carbs: i.c, fat: i.f },
  servingG: i.piece?.g,
  servingLabel: i.piece?.label,
  source: 'zutat',
}));

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

type Mode = 'suche' | 'scan' | 'schnell';

export default function AddFood({ open, onClose, meal, date, onOpenRecipe }: { open: boolean; onClose: () => void; meal: MealKey; date: string; onOpenRecipe: (r: Recipe) => void }) {
  const [mode, setMode] = useState<Mode>('suche');
  const [m, setMeal] = useState<MealKey>(meal);
  const [q, setQ] = useState('');
  const [remote, setRemote] = useState<FoodItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [picked, setPicked] = useState<FoodItem | null>(null);
  const [scanState, setScanState] = useState<'idle' | 'loading' | 'notfound'>('idle');
  const { entries } = useAppState();

  useEffect(() => { if (open) { setMeal(meal); setPicked(null); setQ(''); setMode('suche'); setScanState('idle'); } }, [open, meal]);

  // Zuletzt gegessen (eindeutig nach Name)
  const recent = useMemo(() => {
    const seen = new Set<string>();
    return [...entries].reverse().filter((e) => e.source !== 'schnell' && !seen.has(e.name) && seen.add(e.name)).slice(0, 8);
  }, [entries]);

  const local = useMemo(() => {
    const n = norm(q.trim());
    if (n.length < 2) return [];
    return localItems.filter((i) => norm(i.name).includes(n)).slice(0, 8);
  }, [q]);

  const recipes = useMemo(() => {
    const n = norm(q.trim());
    if (n.length < 2) return [];
    return ALL_RECIPES.filter((r) => norm(r.title).includes(n)).slice(0, 4);
  }, [q]);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 3) { setRemote([]); return; }
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      setLoading(true);
      try { setRemote(await searchProducts(term, ctrl.signal)); } catch { /* offline o. abgebrochen */ }
      setLoading(false);
    }, 450);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [q]);

  const onCode = useCallback(async (code: string) => {
    setScanState('loading');
    try {
      const item = await lookupBarcode(code);
      if (item) { setPicked(item); setScanState('idle'); }
      else setScanState('notfound');
    } catch { setScanState('notfound'); }
  }, []);

  const mealSeg = <Seg value={m} options={[['fruehstueck', 'Früh'], ['mittag', 'Mittag'], ['abend', 'Abend'], ['snack', 'Snack']]} onChange={setMeal} />;

  return (
    <Sheet open={open} onClose={onClose} title={picked ? 'Menge wählen' : `Zu ${MEAL_LABEL[m]} hinzufügen`}
      headerExtra={!picked && (
        <>
          <Seg value={mode} options={[['suche', 'Suchen'], ['scan', 'Scannen'], ['schnell', 'Schnell']]} onChange={setMode} />
          {mode === 'suche' && (
            <div className="row" style={{ position: 'relative' }}>
              <Search size={18} style={{ position: 'absolute', left: 14, color: 'var(--muted)' }} />
              <input className="input" style={{ paddingLeft: 42 }} placeholder="Lebensmittel, Marke oder Rezept" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
          )}
        </>
      )}>
      {picked ? (
        <Amount item={picked} meal={m} mealSeg={mealSeg} onBack={() => setPicked(null)} onAdd={(grams, label) => {
          const k = grams / 100;
          actions.addEntry({
            date, meal: m, name: picked.brand && picked.source === 'openfoodfacts' ? `${picked.name} (${picked.brand})` : picked.name,
            amount: label, source: picked.source,
            kcal: Math.round(picked.per100.kcal * k), protein: +(picked.per100.protein * k).toFixed(1),
            carbs: +(picked.per100.carbs * k).toFixed(1), fat: +(picked.per100.fat * k).toFixed(1),
          });
          toast(`${picked.name} hinzugefügt`);
          onClose();
        }} />
      ) : mode === 'scan' ? (
        scanState === 'loading' ? <div className="card center"><Loader2 className="spin" /> Suche Produkt …</div> :
        scanState === 'notfound' ? (
          <div className="card center" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ fontSize: 36 }}>🤷</div>
            <b>Produkt nicht gefunden</b>
            <p className="sub">Nicht jedes Produkt ist in Open Food Facts. Nutze „Schnell" und übertrage die Werte von der Packung.</p>
            <button className="btn secondary" onClick={() => setScanState('idle')}>Nochmal scannen</button>
            <button className="btn ghost" onClick={() => setMode('schnell')}>Schnell-Eintrag</button>
          </div>
        ) : <Scanner onCode={onCode} />
      ) : mode === 'schnell' ? (
        <QuickAdd meal={m} mealSeg={mealSeg} date={date} onDone={onClose} />
      ) : (
        <>
          {q.trim().length < 2 && recent.length > 0 && (
            <>
              <div className="small bold muted">Zuletzt gegessen</div>
              {recent.map((e) => (
                <button key={e.id} className="food-row" onClick={() => {
                  actions.addEntry({ date, meal: m, name: e.name, amount: e.amount, source: e.source, kcal: e.kcal, protein: e.protein, carbs: e.carbs, fat: e.fat });
                  toast(`${e.name} hinzugefügt`); onClose();
                }}>
                  <div className="food-thumb">↺</div>
                  <div className="grow"><div className="bold ellipsis">{e.name}</div><div className="small muted">{e.amount}</div></div>
                  <b className="small">{e.kcal} kcal</b>
                </button>
              ))}
            </>
          )}
          {q.trim().length < 2 && recent.length === 0 && (
            <div className="card center sub">Tippe z. B. „Haferflocken", „Skyr" oder eine Marke – oder scanne den Barcode.</div>
          )}
          {recipes.length > 0 && <div className="small bold muted">Rezepte</div>}
          {recipes.map((r) => (
            <button key={r.id} className="food-row" onClick={() => { onClose(); onOpenRecipe(r); }}>
              <div className="food-thumb" style={{ background: RECIPE_BG[r.meal] }}>{r.emoji}</div>
              <div className="grow"><div className="bold ellipsis">{r.title}</div><div className="small muted">1 Portion</div></div>
              <b className="small">{r.perServing.kcal} kcal</b>
            </button>
          ))}
          {local.length > 0 && <div className="small bold muted">Grundnahrungsmittel</div>}
          {local.map((i) => <FoodRow key={i.key} item={i} onClick={() => setPicked(i)} />)}
          {(remote.length > 0 || loading) && <div className="small bold muted row">Produkte (Open Food Facts) {loading && <Loader2 size={14} className="spin" />}</div>}
          {remote.map((i) => <FoodRow key={i.key} item={i} onClick={() => setPicked(i)} />)}
        </>
      )}
    </Sheet>
  );
}

function FoodRow({ item, onClick }: { item: FoodItem; onClick: () => void }) {
  return (
    <button className="food-row" onClick={onClick}>
      {item.image ? <img src={item.image} alt="" loading="lazy" /> : <div className="food-thumb">{item.source === 'zutat' ? '🥬' : '🛒'}</div>}
      <div className="grow">
        <div className="bold ellipsis">{item.name}</div>
        <div className="small muted ellipsis">{item.brand ?? ''}</div>
      </div>
      <div className="small" style={{ textAlign: 'right' }}><b>{item.per100.kcal}</b><div className="muted">kcal/100 g</div></div>
    </button>
  );
}

function Amount({ item, mealSeg, onBack, onAdd }: { item: FoodItem; meal: MealKey; mealSeg: React.ReactNode; onBack: () => void; onAdd: (g: number, label: string) => void }) {
  const [unit, setUnit] = useState<'g' | 'portion'>(item.servingG ? 'portion' : 'g');
  const [val, setVal] = useState(item.servingG ? 1 : 100);
  const grams = unit === 'g' ? val : val * (item.servingG ?? 100);
  const k = grams / 100;
  const label = unit === 'g' ? `${fmt(val)} g` : `${String(val).replace('.', ',')} × ${item.servingLabel ?? 'Portion'} (${fmt(grams)} g)`;

  return (
    <>
      <button className="row small bold" style={{ color: 'var(--brand)' }} onClick={onBack}><ChevronLeft size={16} /> Zurück</button>
      <div className="card row">
        {item.image ? <img src={item.image} alt="" style={{ width: 64, height: 64, borderRadius: 14, objectFit: 'cover' }} /> : <div className="food-thumb" style={{ width: 64, height: 64 }}>🥬</div>}
        <div className="grow"><h3>{item.name}</h3><div className="small muted">{item.brand}</div></div>
      </div>
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {item.servingG && <Seg value={unit} options={[['portion', item.servingLabel ?? 'Portion'], ['g', 'Gramm']]} onChange={(u) => { setUnit(u); setVal(u === 'g' ? Math.round(item.servingG!) : 1); }} />}
        <div className="row">
          <input className="input" type="number" inputMode="decimal" value={val || ''} onChange={(e) => setVal(Number(e.target.value.replace(',', '.')))} style={{ fontSize: 22, fontWeight: 700, textAlign: 'center' }} />
          <span className="bold muted">{unit === 'g' ? 'g' : '×'}</span>
        </div>
        {unit === 'g' && (
          <div className="chips" style={{ margin: 0, padding: 0 }}>
            {[50, 100, 150, 200, 250].map((g) => <button key={g} className={`chip ${val === g ? 'on' : ''}`} onClick={() => setVal(g)}>{g} g</button>)}
          </div>
        )}
        <div className="nutri">
          <div><b>{fmt(item.per100.kcal * k)}</b><span>kcal</span></div>
          <div><b style={{ color: 'var(--protein)' }}>{fmt(item.per100.protein * k)} g</b><span>Protein</span></div>
          <div><b style={{ color: 'var(--carbs)' }}>{fmt(item.per100.carbs * k)} g</b><span>Kohlenh.</span></div>
          <div><b style={{ color: 'var(--fat)' }}>{fmt(item.per100.fat * k)} g</b><span>Fett</span></div>
        </div>
      </div>
      {mealSeg}
      <button className="btn" disabled={!grams} onClick={() => onAdd(grams, label)}>Hinzufügen</button>
    </>
  );
}

function QuickAdd({ meal, mealSeg, date, onDone }: { meal: MealKey; mealSeg: React.ReactNode; date: string; onDone: () => void }) {
  const [name, setName] = useState('');
  const [v, setV] = useState({ kcal: 0, protein: 0, carbs: 0, fat: 0 });
  const field = (k: keyof typeof v, label: string) => (
    <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <span className="small bold muted">{label}</span>
      <input className="input" type="number" inputMode="decimal" value={v[k] || ''} onChange={(e) => setV({ ...v, [k]: Number(e.target.value.replace(',', '.')) })} />
    </label>
  );
  return (
    <>
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="row"><Zap size={18} color="var(--kcal)" /><b>Schnell-Eintrag</b></div>
        <p className="small muted">Für Restaurant, Mensa oder Produkte ohne Barcode.</p>
        <input className="input" placeholder="Bezeichnung (z. B. Mensa Pasta)" value={name} onChange={(e) => setName(e.target.value)} />
        {field('kcal', 'Kalorien (kcal)')}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
          {field('protein', 'Protein g')}{field('carbs', 'Kohlenh. g')}{field('fat', 'Fett g')}
        </div>
      </div>
      {mealSeg}
      <button className="btn" disabled={!v.kcal} onClick={() => {
        actions.addEntry({ date, meal, name: name.trim() || 'Schnell-Eintrag', amount: '1 Portion', source: 'schnell', ...v });
        toast('Eintrag hinzugefügt'); onDone();
      }}>Hinzufügen</button>
    </>
  );
}
