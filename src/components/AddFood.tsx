import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronLeft, Loader2, Search, Zap } from 'lucide-react';
import { INGREDIENTS } from '../data/ingredients';
import { lookupBarcode, searchProducts, type FoodItem } from '../lib/off';
import { ALL_RECIPES, type Recipe } from '../lib/recipes';
import { actions, useAppState } from '../lib/store';
import type { MealKey } from '../lib/types';
import Scanner, { warmUpScanner } from './Scanner';
import { fmt, NumInput, RECIPE_BG, Seg, Sheet, toast } from './ui';

export const MEAL_LABEL: Record<MealKey, string> = { fruehstueck: 'Frühstück', mittag: 'Mittagessen', abend: 'Abendessen', snack: 'Snacks' };

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/** Zusätzliche Suchbegriffe, damit z. B. „Kaffee" auch Cappuccino & Co. findet. */
const KEYWORDS: Record<string, string> = {
  espresso: 'kaffee', cappuccino: 'kaffee', latte: 'kaffee latte', haferCappuccino: 'kaffee hafer', milchkaffee: 'kaffee',
  cola: 'softdrink cola coke', colaZero: 'softdrink cola coke zero light', limo: 'softdrink fanta sprite', limoZero: 'softdrink',
  energy: 'red bull monster', energyZero: 'red bull monster', osaft: 'saft o-saft', apfelsaft: 'saft', multisaft: 'saft',
  bier: 'pils alkohol', weizen: 'bier alkohol', radler: 'bier', bier0: 'alkoholfrei', weisswein: 'wein alkohol', rotwein: 'wein alkohol',
  sekt: 'prosecco alkohol', spritz: 'aperol alkohol cocktail', ginTonic: 'alkohol cocktail', schnaps: 'alkohol shot vodka',
  nussnougat: 'nutella', broetchen: 'semmel schrippe', brezel: 'breze', toast: 'brot', mischbrot: 'brot', vkBrot: 'brot',
  pommesImbiss: 'fritten', pommesOfen: 'fritten', doenerImbiss: 'kebab', duerum: 'döner kebab wrap', cheeseburger: 'mcdonalds burger king',
  bigBurger: 'big mac whopper', reisGekocht: 'reis', nudelnGekocht: 'pasta spaghetti', nudeln: 'pasta spaghetti', vkNudeln: 'pasta',
  haehnchen: 'chicken huhn', haehnchenschenkel: 'chicken huhn', whey: 'protein eiweiß', erbsenprotein: 'protein eiweiß',
  gummibaerchen: 'haribo süßigkeiten', vollmilchschoko: 'milka süßigkeiten', zartbitter: 'schokolade', proteinriegel: 'protein bar',
};

const localItems: (FoodItem & { search: string })[] = INGREDIENTS.map((i) => ({
  key: `ing:${i.id}`,
  name: i.name,
  brand: i.group,
  per100: { kcal: i.kcal, protein: i.p, carbs: i.c, fat: i.f },
  servingG: i.piece?.g,
  servingLabel: i.piece?.label,
  unit: i.unit,
  source: 'zutat',
  search: norm(`${i.name} ${KEYWORDS[i.id] ?? ''}`),
}));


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

  useEffect(() => { if (open) { warmUpScanner(); setMeal(meal); setPicked(null); setQ(''); setMode('suche'); setScanState('idle'); } }, [open, meal]);

  // Zuletzt gegessen (eindeutig nach Name)
  const recent = useMemo(() => {
    const seen = new Set<string>();
    return [...entries].reverse().filter((e) => e.source !== 'schnell' && !seen.has(e.name) && seen.add(e.name)).slice(0, 8);
  }, [entries]);

  const local = useMemo(() => {
    const words = norm(q.trim()).split(/\s+/).filter(Boolean);
    if (!words.length || words.join('').length < 2) return [];
    // Ranking: Name beginnt mit Suchwort > ein Wort beginnt damit > irgendwo enthalten
    const scored = localItems
      .map((i) => {
        const name = norm(i.name);
        if (!words.every((w) => i.search.includes(w))) return null;
        const w0 = words[0];
        const score = name.startsWith(w0) ? 0 : new RegExp(`(^|[^a-z])${w0}`).test(name) ? 1 : name.includes(w0) ? 2 : 3;
        return { i, score };
      })
      .filter((x): x is { i: (typeof localItems)[number]; score: number } => x !== null)
      .sort((a, b) => a.score - b.score || a.i.name.length - b.i.name.length);
    return scored.slice(0, 15).map((x) => x.i);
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
              <input className="input" style={{ paddingLeft: 42 }} placeholder="Lebensmittel, Getränk, Marke oder Rezept" value={q} onChange={(e) => setQ(e.target.value)} />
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
            <div className="card center sub">Tippe z. B. „Kaffee", „Brötchen", „Skyr" oder eine Marke – oder scanne den Barcode.</div>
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
      {item.image ? <img src={item.image} alt="" loading="lazy" /> : <div className="food-thumb">{item.source === 'zutat' ? (item.unit === 'ml' ? '🥤' : '🥬') : '🛒'}</div>}
      <div className="grow">
        <div className="bold ellipsis">{item.name}</div>
        <div className="small muted ellipsis">{item.brand ?? ''}</div>
      </div>
      <div className="small" style={{ textAlign: 'right' }}><b>{item.per100.kcal}</b><div className="muted">kcal/100 {item.unit}</div></div>
    </button>
  );
}

function Amount({ item, mealSeg, onBack, onAdd }: { item: FoodItem; meal: MealKey; mealSeg: React.ReactNode; onBack: () => void; onAdd: (g: number, label: string) => void }) {
  const [unit, setUnit] = useState<'g' | 'portion'>(item.servingG ? 'portion' : 'g');
  const [val, setVal] = useState(item.servingG ? 1 : 100);
  const u = item.unit === 'ml' ? 'ml' : 'g';
  const grams = unit === 'g' ? val : val * (item.servingG ?? 100);
  const k = grams / 100;
  const label = unit === 'g' ? `${fmt(val)} ${u}` : `${String(val).replace('.', ',')} × ${item.servingLabel ?? 'Portion'} (${fmt(grams)} ${u})`;

  return (
    <>
      <button className="row small bold" style={{ color: 'var(--brand)' }} onClick={onBack}><ChevronLeft size={16} /> Zurück</button>
      <div className="card row">
        {item.image ? <img src={item.image} alt="" style={{ width: 64, height: 64, borderRadius: 14, objectFit: 'cover' }} /> : <div className="food-thumb" style={{ width: 64, height: 64 }}>{item.unit === 'ml' ? '🥤' : item.source === 'zutat' ? '🥬' : '🛒'}</div>}
        <div className="grow"><h3>{item.name}</h3><div className="small muted">{item.brand}</div></div>
      </div>
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {item.servingG && <Seg value={unit} options={[['portion', item.servingLabel ?? 'Portion'], ['g', u === 'ml' ? 'Milliliter' : 'Gramm']]} onChange={(u) => { setUnit(u); setVal(u === 'g' ? Math.round(item.servingG!) : 1); }} />}
        <div className="row">
          <NumInput value={val || undefined} onChange={(v) => setVal(v ?? 0)} style={{ fontSize: 22, fontWeight: 700, textAlign: 'center' }} />
          <span className="bold muted">{unit === 'g' ? u : '×'}</span>
        </div>
        {unit === 'g' && (
          <div className="chips" style={{ margin: 0, padding: 0 }}>
            {(u === 'ml' ? [100, 200, 250, 330, 500] : [50, 100, 150, 200, 250]).map((g) => <button key={g} className={`chip ${val === g ? 'on' : ''}`} onClick={() => setVal(g)}>{g} {u}</button>)}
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
      <NumInput value={v[k] || undefined} onChange={(n) => setV({ ...v, [k]: n ?? 0 })} />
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
