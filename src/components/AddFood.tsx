import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronLeft, Loader2, Pencil, Plus, RotateCcw, Search, Star, Zap } from 'lucide-react';
import { INGREDIENTS } from '../data/ingredients';
import { cachedSearch, lookupBarcode, RateLimitError, searchProducts, type FoodItem } from '../lib/off';
import { ALL_RECIPES, type Recipe } from '../lib/recipes';
import { actions, useAppState } from '../lib/store';
import type { CustomFood, FavoriteFood, FoodExtra, MealKey } from '../lib/types';
import CustomFoodForm from './CustomFoodForm';
import FoodIcon from './FoodIcon';
import RecipeImage from './RecipeImage';
import { fmt, NumInput, Seg, Sheet, toast } from './ui';

// Kamera-Scanner (inkl. WebAssembly-Decoder) erst laden, wenn er gebraucht wird
const Scanner = lazy(() => import('./Scanner'));
const warmUpScanner = () => { import('./Scanner').then((m) => m.warmUpScanner()).catch(() => {}); };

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

type Searchable = FoodItem & { search: string; nameN: string };

const localItems: Searchable[] = INGREDIENTS.map((i) => ({
  key: `ing:${i.id}`,
  name: i.name,
  brand: i.group,
  group: i.group,
  per100: { kcal: i.kcal, protein: i.p, carbs: i.c, fat: i.f },
  servingG: i.piece?.g,
  servingLabel: i.piece?.label,
  unit: i.unit,
  source: 'zutat',
  search: norm(`${i.name} ${KEYWORDS[i.id] ?? ''}`),
  nameN: norm(i.name),
}));
const GROUP_OF: Record<string, string> = Object.fromEntries(INGREDIENTS.map((i) => [`ing:${i.id}`, i.group]));

/** Treffer-Güte: 0 = Name beginnt mit dem Suchwort, 1 = ein Wort beginnt damit, 2 = irgendwo enthalten */
function score(nameN: string, search: string, words: string[]): number | null {
  if (!words.every((w) => search.includes(w))) return null;
  const w0 = words[0];
  return nameN.startsWith(w0) ? 0 : new RegExp(`(^|[^a-z])${w0.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(nameN) ? 1 : nameN.includes(w0) ? 2 : 3;
}

type Mode = 'suche' | 'scan' | 'schnell';

export default function AddFood({ open, onClose, meal, date, onOpenRecipe }: { open: boolean; onClose: () => void; meal: MealKey; date: string; onOpenRecipe: (r: Recipe) => void }) {
  const [mode, setMode] = useState<Mode>('suche');
  const [m, setMeal] = useState<MealKey>(meal);
  const [q, setQ] = useState('');
  const [remote, setRemote] = useState<FoodItem[]>([]);
  const [remoteNote, setRemoteNote] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [picked, setPicked] = useState<FoodItem | null>(null);
  const [scanState, setScanState] = useState<'idle' | 'loading' | 'notfound' | 'error'>('idle');
  const [scanError, setScanError] = useState('');
  const [form, setForm] = useState<null | { barcode?: string; edit?: CustomFood }>(null);
  const [lastCode, setLastCode] = useState<string | undefined>();
  const { entries, customFoods, foodFavorites } = useAppState();

  useEffect(() => { if (open) { warmUpScanner(); setMeal(meal); setPicked(null); setForm(null); setQ(''); setMode('suche'); setScanState('idle'); } }, [open, meal]);

  // Zuletzt gegessen (eindeutig nach Name)
  const recent = useMemo(() => {
    const seen = new Set<string>();
    return [...entries].reverse().filter((e) => e.source !== 'schnell' && !seen.has(e.name) && seen.add(e.name)).slice(0, 8);
  }, [entries]);

  const words = useMemo(() => norm(q.trim()).split(/\s+/).filter(Boolean), [q]);
  const searching = words.join('').length >= 2;

  /**
   * Eine Liste für alles, was man selbst kennt: Favoriten zuerst, dann eigene Lebensmittel,
   * dann Grundnahrungsmittel – jeweils nach Treffer-Güte. Rezepte und Produkte kommen danach.
   */
  const foods = useMemo(() => {
    if (!searching) return [];
    const favKeys = new Set(foodFavorites.map((f) => f.key));
    const pool: (Searchable & { tier: number })[] = [
      ...foodFavorites.map((f) => ({ ...favToItem(f), search: norm(`${f.name} ${f.brand ?? ''}`), nameN: norm(f.name), tier: 0 })),
      ...customFoods.map((c) => ({ ...customToItem(c), search: norm(`${c.name} ${c.brand ?? ''}`), nameN: norm(c.name), tier: 1 })),
      ...localItems.map((i) => ({ ...i, tier: 2 })),
    ];
    const seen = new Set<string>();
    return pool
      .map((i) => ({ i, s: score(i.nameN, i.search, words) }))
      .filter((x): x is { i: (typeof pool)[number]; s: number } => x.s !== null && !seen.has(x.i.key) && Boolean(seen.add(x.i.key)))
      // Favoriten bekommen einen halben Punkt Vorsprung
      .sort((a, b) => (a.s - (a.i.tier === 0 ? 0.5 : 0)) - (b.s - (b.i.tier === 0 ? 0.5 : 0)) || a.i.tier - b.i.tier || a.i.name.length - b.i.name.length)
      .slice(0, 18)
      .map((x) => ({ item: x.i as FoodItem, fav: favKeys.has(x.i.key) }));
  }, [searching, words, foodFavorites, customFoods]);

  const recipes = useMemo(() => {
    if (!searching) return [];
    return ALL_RECIPES
      .map((r) => ({ r, s: score(norm(r.title), norm(r.title), words) }))
      .filter((x): x is { r: Recipe; s: number } => x.s !== null)
      .sort((a, b) => a.s - b.s)
      .slice(0, 4).map((x) => x.r);
  }, [searching, words]);

  useEffect(() => {
    const term = q.trim();
    setRemoteNote(null);
    if (term.length < 3) { setRemote([]); return; }
    const cached = cachedSearch(term);
    if (cached) { setRemote(cached); return; }
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      setLoading(true);
      try { setRemote(await searchProducts(term, ctrl.signal)); }
      catch (e) {
        if (e instanceof RateLimitError) setRemoteNote('Kurze Pause bei der Produktsuche (zu viele Anfragen). Deine Lebensmittel oben findest du trotzdem.');
        else if (!ctrl.signal.aborted) setRemoteNote(navigator.onLine ? 'Produktsuche gerade nicht erreichbar.' : 'Offline – Produktsuche braucht Internet.');
      }
      setLoading(false);
    }, 650);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [q]);

  const onCode = useCallback(async (code: string) => {
    setLastCode(code);
    // eigene Lebensmittel mit diesem Barcode zuerst
    const own = customFoods.find((c) => c.barcode === code);
    if (own) { setPicked(customToItem(own)); setScanState('idle'); return; }
    setScanState('loading');
    try {
      const item = await lookupBarcode(code);
      if (item) { setPicked(item); setScanState('idle'); }
      else setScanState('notfound');
    } catch (e) {
      setScanError(e instanceof RateLimitError ? e.message : navigator.onLine ? 'Open Food Facts ist gerade nicht erreichbar. Versuch es gleich nochmal.' : 'Du bist offline. Zum Nachschlagen braucht Teller Internet.');
      setScanState('error');
    }
  }, [customFoods]);

  const mealSeg = <Seg value={m} options={[['fruehstueck', 'Früh'], ['mittag', 'Mittag'], ['abend', 'Abend'], ['snack', 'Snack']]} onChange={setMeal} />;

  return (
    <Sheet open={open} onClose={onClose} title={form ? 'Eigenes Lebensmittel' : picked ? 'Menge wählen' : `Zu ${MEAL_LABEL[m]} hinzufügen`}
      headerExtra={!picked && !form && (
        <>
          <Seg value={mode} options={[['suche', 'Suchen'], ['scan', 'Scannen'], ['schnell', 'Schnell']]} onChange={setMode} />
          {mode === 'suche' && (
            <div className="row" style={{ position: 'relative' }}>
              <Search size={18} style={{ position: 'absolute', left: 14, color: 'var(--muted)' }} aria-hidden="true" />
              <input className="input" type="search" enterKeyHint="search" aria-label="Lebensmittel suchen" style={{ paddingLeft: 42 }} placeholder="Lebensmittel, Getränk, Marke oder Rezept" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
          )}
        </>
      )}>
      {form ? (
        <CustomFoodForm initial={form.edit} barcode={form.barcode} onBack={() => setForm(null)}
          onSaved={(food) => { setForm(null); setPicked(customToItem(food)); }} />
      ) : picked ? (
        <Amount item={picked} meal={m} mealSeg={mealSeg} onBack={() => setPicked(null)}
          isFavorite={foodFavorites.some((f) => f.key === picked.key)}
          onToggleFavorite={() => { actions.toggleFoodFavorite(toFavorite(picked)); }}
          onEdit={picked.customId ? () => { const c = customFoods.find((x) => x.id === picked.customId); if (c) { setPicked(null); setForm({ edit: c }); } } : undefined}
          onAdd={(grams, label) => {
          const k = grams / 100;
          const added = actions.addEntry({
            date, meal: m, name: picked.brand && picked.source === 'openfoodfacts' ? `${picked.name} (${picked.brand})` : picked.name,
            amount: label, source: picked.source,
            kcal: Math.round(picked.per100.kcal * k), protein: +(picked.per100.protein * k).toFixed(1),
            carbs: +(picked.per100.carbs * k).toFixed(1), fat: +(picked.per100.fat * k).toFixed(1),
            base: { per100: picked.per100, unit: picked.unit, grams },
          });
          toast(`${picked.name} hinzugefügt`, { label: 'Rückgängig', run: () => actions.removeEntry(added.id) });
          onClose();
        }} />
      ) : mode === 'scan' ? (
        scanState === 'loading' ? <div className="card center row" style={{ justifyContent: 'center' }}><Loader2 className="spin" /> Suche Produkt …</div> :
        scanState === 'error' ? (
          <div className="card center stack">
            <b>Nachschlagen hat nicht geklappt</b>
            <p className="sub">{scanError}</p>
            <button className="btn" onClick={() => lastCode && onCode(lastCode)}>Nochmal versuchen</button>
            <button className="btn secondary" onClick={() => setScanState('idle')}>Neu scannen</button>
          </div>
        ) :
        scanState === 'notfound' ? (
          <div className="card center stack">
            <b>Produkt nicht gefunden</b>
            <p className="sub">Nicht jedes Produkt ist in Open Food Facts. Leg es einmal mit den Werten von der Packung an – beim nächsten Scan erkennt Teller es sofort.</p>
            <button className="btn" onClick={() => { setScanState('idle'); setForm({ barcode: lastCode }); }}><Plus size={16} /> Als eigenes Lebensmittel anlegen</button>
            <button className="btn secondary" onClick={() => setScanState('idle')}>Nochmal scannen</button>
          </div>
        ) : <Suspense fallback={<div className="card center row" style={{ justifyContent: 'center' }}><Loader2 className="spin" /> Kamera wird vorbereitet …</div>}><Scanner onCode={onCode} /></Suspense>
      ) : mode === 'schnell' ? (
        <QuickAdd meal={m} mealSeg={mealSeg} date={date} onDone={onClose} />
      ) : (
        <>
          {!searching && (
            <button className="food-row" onClick={() => setForm({})}>
              <span className="food-icon" style={{ ['--tint' as string]: '#2D6A4F' }} aria-hidden="true"><Plus size={20} /></span>
              <div className="grow"><div className="bold">Eigenes Lebensmittel anlegen</div><div className="small muted">Werte von der Packung übernehmen</div></div>
            </button>
          )}
          {!searching && foodFavorites.length > 0 && (
            <>
              <div className="list-label"><Star size={14} className="star" fill="currentColor" /> Favoriten</div>
              {foodFavorites.map((f) => <FoodRow key={f.key} item={favToItem(f)} favorite onClick={() => setPicked(favToItem(f))} />)}
            </>
          )}
          {!searching && recent.length > 0 && (
            <>
              <div className="list-label">Zuletzt gegessen</div>
              {recent.map((e) => (
                <button key={e.id} className="food-row" onClick={() => {
                  const added = actions.addEntry({ date, meal: m, name: e.name, amount: e.amount, source: e.source, kcal: e.kcal, protein: e.protein, carbs: e.carbs, fat: e.fat, base: e.base });
                  toast(`${e.name} hinzugefügt`, { label: 'Rückgängig', run: () => actions.removeEntry(added.id) }); onClose();
                }}>
                  <span className="food-thumb" aria-hidden="true"><RotateCcw size={17} /></span>
                  <div className="grow"><div className="bold ellipsis">{e.name}</div><div className="small muted">{e.amount}</div></div>
                  <b className="small">{e.kcal} kcal</b>
                </button>
              ))}
            </>
          )}
          {!searching && recent.length === 0 && foodFavorites.length === 0 && (
            <div className="card center sub">Tippe z. B. „Kaffee", „Brötchen", „Skyr" oder eine Marke – oder scanne den Barcode.</div>
          )}
          {foods.length > 0 && <div className="list-label">Lebensmittel</div>}
          {foods.map(({ item, fav }) => <FoodRow key={item.key} item={item} favorite={fav} onClick={() => setPicked(item)} />)}
          {recipes.length > 0 && <div className="list-label">Rezepte</div>}
          {recipes.map((r) => (
            <button key={r.id} className="food-row" onClick={() => { onClose(); onOpenRecipe(r); }}>
              <div className="food-thumb"><RecipeImage recipe={r} /></div>
              <div className="grow"><div className="bold ellipsis">{r.title}</div><div className="small muted">Rezept, 1 Portion</div></div>
              <b className="small">{r.perServing.kcal} kcal</b>
            </button>
          ))}
          {(remote.length > 0 || loading) && <div className="list-label">Produkte (Open Food Facts) {loading && <Loader2 size={14} className="spin" />}</div>}
          {remote.map((i) => <FoodRow key={i.key} item={i} favorite={foodFavorites.some((f) => f.key === i.key)} onClick={() => setPicked(i)} />)}
          {remoteNote && <div className="hint">{remoteNote}</div>}
          {searching && !loading && foods.length === 0 && recipes.length === 0 && remote.length === 0 && !remoteNote && q.trim().length >= 3 && (
            <div className="card center stack">
              <span className="sub">Nichts gefunden für „{q.trim()}“.</span>
              <button className="btn secondary" onClick={() => setForm({})}><Plus size={16} /> Als eigenes Lebensmittel anlegen</button>
            </div>
          )}
        </>
      )}
    </Sheet>
  );
}

function customToItem(c: CustomFood): FoodItem {
  return { key: `eigen:${c.id}`, customId: c.id, name: c.name, brand: c.brand, unit: c.unit, per100: c.per100, servingG: c.servingG, servingLabel: c.servingLabel, source: 'eigen' };
}
function favToItem(f: FavoriteFood): FoodItem {
  return { ...f, group: GROUP_OF[f.key], customId: f.source === 'eigen' ? f.key.slice(6) : undefined };
}
function toFavorite(i: FoodItem): FavoriteFood {
  return { key: i.key, name: i.name, brand: i.source === 'zutat' ? undefined : i.brand, image: i.image, unit: i.unit, per100: i.per100, servingG: i.servingG, servingLabel: i.servingLabel, source: i.source, extra: i.extra };
}

function FoodRow({ item, onClick, favorite }: { item: FoodItem; onClick: () => void; favorite?: boolean }) {
  const sub = item.source === 'zutat' ? item.group : item.source === 'eigen' ? (item.brand ? `Eigenes, ${item.brand}` : 'Eigenes Lebensmittel') : item.brand;
  return (
    <button className="food-row" onClick={onClick}>
      <FoodIcon item={item} />
      <div className="grow">
        <div className="bold ellipsis">{favorite && <Star size={13} className="star" fill="currentColor" style={{ marginRight: 5, verticalAlign: -1 }} aria-label="Favorit" />}{item.name}</div>
        <div className="small muted ellipsis">{sub ?? ''}</div>
      </div>
      <div className="small" style={{ textAlign: 'right' }}><b>{item.per100.kcal}</b><div className="muted">kcal/100 {item.unit}</div></div>
    </button>
  );
}

const NS_COLORS: Record<string, string> = { a: '#038141', b: '#85BB2F', c: '#E5B000', d: '#EE8100', e: '#E63E11' };

function Extras({ extra, unit }: { extra: FoodExtra; unit: string }) {
  const facts = ([['Zucker', extra.sugar], ['ges. Fett', extra.satFat], ['Salz', extra.salt]] as const).filter(([, v]) => v !== undefined);
  return (
    <div className="stack" style={{ gap: 8 }}>
      {extra.nutriscore && (
        <div className="nscore">
          <span className="nscore-badge" role="img" aria-label={`Nutri-Score ${extra.nutriscore.toUpperCase()}`}>
            {(['a', 'b', 'c', 'd', 'e'] as const).map((g) => <i key={g} className={g === extra.nutriscore ? 'on' : ''} style={{ background: NS_COLORS[g] }}>{g.toUpperCase()}</i>)}
          </span>
          <span className="small muted">Nutri-Score</span>
        </div>
      )}
      {facts.length > 0 && (
        <div className="facts">
          {facts.map(([l, v]) => <div key={l}><b>{String(v).replace('.', ',')} g</b><span>{l} / 100 {unit}</span></div>)}
        </div>
      )}
    </div>
  );
}

function Amount({ item, mealSeg, onBack, onAdd, isFavorite, onToggleFavorite, onEdit }: {
  item: FoodItem; meal: MealKey; mealSeg: React.ReactNode; onBack: () => void; onAdd: (g: number, label: string) => void;
  isFavorite: boolean; onToggleFavorite: () => void; onEdit?: () => void;
}) {
  const [unit, setUnit] = useState<'g' | 'portion'>(item.servingG ? 'portion' : 'g');
  const [val, setVal] = useState(item.servingG ? 1 : 100);
  const u = item.unit === 'ml' ? 'ml' : 'g';
  const grams = unit === 'g' ? val : val * (item.servingG ?? 100);
  const k = grams / 100;
  const label = unit === 'g' ? `${fmt(val)} ${u}` : `${String(val).replace('.', ',')} × ${item.servingLabel ?? 'Portion'} (${fmt(grams)} ${u})`;

  return (
    <>
      <button className="link-btn" onClick={onBack}><ChevronLeft size={18} /> Zurück</button>
      <div className="card row">
        <FoodIcon item={{ ...item, group: item.group ?? GROUP_OF[item.key] }} large />
        <div className="grow"><h2 style={{ fontSize: 18 }}>{item.name}</h2><div className="small muted">{item.source === 'zutat' ? 'Durchschnittswerte' : item.brand}</div></div>
        {onEdit && <button className="icon-btn" onClick={onEdit} aria-label="Bearbeiten"><Pencil size={16} /></button>}
        <button className="icon-btn" onClick={() => { onToggleFavorite(); toast(isFavorite ? 'Aus Favoriten entfernt' : 'Zu Favoriten hinzugefügt – erscheint jetzt unter deinen Mahlzeiten'); }} aria-label={isFavorite ? 'Aus Favoriten entfernen' : 'Als Favorit merken'} aria-pressed={isFavorite}>
          <Star size={19} className={isFavorite ? 'star' : ''} fill={isFavorite ? 'currentColor' : 'none'} />
        </button>
      </div>
      <div className="card stack" style={{ gap: 12 }}>
        {item.servingG && <Seg value={unit} options={[['portion', item.servingLabel ?? 'Portion'], ['g', u === 'ml' ? 'Milliliter' : 'Gramm']]} onChange={(u) => { setUnit(u); setVal(u === 'g' ? Math.round(item.servingG!) : 1); }} />}
        <div className="row">
          <NumInput aria-label={unit === 'g' ? `Menge in ${u}` : 'Anzahl Portionen'} value={val || undefined} onChange={(v) => setVal(v ?? 0)} style={{ fontSize: 22, fontWeight: 700, textAlign: 'center' }} />
          <span className="bold muted">{unit === 'g' ? u : '×'}</span>
        </div>
        {unit === 'g' && (
          <div className="chips" style={{ margin: 0, padding: '3px 0' }}>
            {(u === 'ml' ? [100, 200, 250, 330, 500] : [50, 100, 150, 200, 250]).map((g) => <button key={g} className={`chip ${val === g ? 'on' : ''}`} onClick={() => setVal(g)}>{g} {u}</button>)}
          </div>
        )}
        <div className="nutri">
          <div><b>{fmt(item.per100.kcal * k)}</b><span>kcal</span></div>
          <div><b className="c-protein">{fmt(item.per100.protein * k)} g</b><span>Protein</span></div>
          <div><b className="c-carbs">{fmt(item.per100.carbs * k)} g</b><span>Kohlenh.</span></div>
          <div><b className="c-fat">{fmt(item.per100.fat * k)} g</b><span>Fett</span></div>
        </div>
        {item.extra && <Extras extra={item.extra} unit={u} />}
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
      <div className="card stack">
        <div className="row"><Zap size={18} /><b>Schnell-Eintrag</b></div>
        <p className="small muted">Für Restaurant, Mensa oder Produkte ohne Barcode.</p>
        <input className="input" aria-label="Bezeichnung" placeholder="Bezeichnung (z. B. Mensa Pasta)" value={name} onChange={(e) => setName(e.target.value)} />
        {field('kcal', 'Kalorien (kcal)')}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
          {field('protein', 'Protein g')}{field('carbs', 'Kohlenh. g')}{field('fat', 'Fett g')}
        </div>
      </div>
      {mealSeg}
      <button className="btn" disabled={!v.kcal} onClick={() => {
        const added = actions.addEntry({ date, meal, name: name.trim() || 'Schnell-Eintrag', amount: '1 Portion', source: 'schnell', ...v });
        toast('Eintrag hinzugefügt', { label: 'Rückgängig', run: () => actions.removeEntry(added.id) }); onDone();
      }}>Hinzufügen</button>
    </>
  );
}
