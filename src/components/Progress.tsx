import { useTargets } from '../lib/adaptive';
import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { actions, todayISO, useAppState } from '../lib/store';
import { Sparkles } from 'lucide-react';
import type { Profile } from '../lib/types';
import { Award, CalendarCheck, Flame, Sprout, Target, TrendingDown, type LucideIcon } from 'lucide-react';
import { useThemeColors } from '../lib/theme';
import { fmt, toast, Toggle } from './ui';

const shortDate = (iso: string) => new Date(iso + 'T12:00:00').toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric' });
const weekday = (iso: string) => new Date(iso + 'T12:00:00').toLocaleDateString('de-DE', { weekday: 'short' }).slice(0, 2);

function lastDays(n: number) {
  return Array.from({ length: n }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (n - 1 - i));
    return todayISO(d);
  });
}

export default function Progress({ profile }: { profile: Profile }) {
  const { entries, weights, settings } = useAppState();
  const { targets: t, adaptive } = useTargets(profile);
  const [w, setW] = useState('');
  const col = useThemeColors();

  const byDay = useMemo(() => {
    const m = new Map<string, { kcal: number; protein: number }>();
    for (const e of entries) {
      const cur = m.get(e.date) ?? { kcal: 0, protein: 0 };
      m.set(e.date, { kcal: cur.kcal + e.kcal, protein: cur.protein + e.protein });
    }
    return m;
  }, [entries]);

  const week = lastDays(7).map((d) => ({ d, label: weekday(d), kcal: Math.round(byDay.get(d)?.kcal ?? 0) }));
  const loggedWeek = week.filter((x) => x.kcal > 0);
  const avg = loggedWeek.length ? loggedWeek.reduce((a, x) => a + x.kcal, 0) / loggedWeek.length : 0;

  // Serie: aufeinanderfolgende Tage mit Einträgen (heute zählt, wenn schon etwas eingetragen ist)
  let streak = 0;
  {
    const d = new Date();
    if (!byDay.has(todayISO(d))) d.setDate(d.getDate() - 1);
    while (byDay.has(todayISO(d))) { streak++; d.setDate(d.getDate() - 1); }
  }
  const allDays = [...byDay.entries()];
  const onTarget = allDays.filter(([, v]) => Math.abs(v.kcal - t.kcal) <= t.kcal * 0.1).length;
  const proteinDays = allDays.filter(([, v]) => v.protein >= t.protein * 0.9).length;

  const first = weights[0]?.kg;
  const last = weights.at(-1)?.kg;
  const delta = first != null && last != null ? last - first : 0;

  const badges: [LucideIcon, string, boolean][] = [
    [Sprout, 'Erster Eintrag', entries.length > 0],
    [Flame, '3 Tage in Folge', streak >= 3],
    [CalendarCheck, '7 Tage in Folge', streak >= 7],
    [Target, '5× Ziel getroffen', onTarget >= 5],
    [Award, '5× Protein-Ziel', proteinDays >= 5],
    [TrendingDown, '1 kg Fortschritt', profile.goal === 'aufbauen' ? delta >= 1 : delta <= -1],
  ];

  const weightData = weights.slice(-30).map((x) => ({ label: shortDate(x.date), kg: x.kg }));
  const yMin = Math.floor(Math.min(...weights.map((x) => x.kg), profile.goalWeightKg ?? Infinity) - 1);
  const yMax = Math.ceil(Math.max(...weights.map((x) => x.kg), profile.goalWeightKg ?? -Infinity) + 1);

  return (
    <div className="page">
      <h1 className="page-title">Fortschritt</h1>

      <div className="stat-grid">
        <div className="stat"><b>{streak}</b><span>Tage in Folge getrackt</span></div>
        <div className="stat"><b>{fmt(avg)}</b><span>Ø kcal (letzte 7 Tage)</span></div>
        <div className="stat"><b>{last != null ? `${last.toFixed(1).replace('.', ',')} kg` : '–'}</b><span>Aktuelles Gewicht</span></div>
        <div className="stat"><b style={{ color: delta === 0 ? undefined : (delta < 0) === (profile.goal !== 'aufbauen') ? 'var(--brand)' : 'var(--ink)' }}>{delta > 0 ? '+' : ''}{delta.toFixed(1).replace('.', ',')} kg</b><span>seit Start</span></div>
      </div>

      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <h2 className="row" style={{ gap: 8 }}><Sparkles size={17} /> Dein echter Verbrauch</h2>
        {adaptive.ready ? (
          <>
            <div className="row" style={{ alignItems: 'baseline', gap: 8 }}>
              <b style={{ fontSize: 30, letterSpacing: -1 }}>{fmt(adaptive.observedTdee ?? 0)}</b>
              <span className="muted small">kcal/Tag gemessen, Formel: {fmt(adaptive.formulaTdee)}</span>
            </div>
            <p className="small" style={{ color: 'var(--ink-2)', lineHeight: 1.45 }}>
              In den letzten Wochen hast du im Schnitt {fmt(adaptive.avgIntake ?? 0)} kcal gegessen und dabei {Math.abs(adaptive.kgPerWeek ?? 0).toLocaleString('de-DE')} kg pro Woche {(adaptive.kgPerWeek ?? 0) <= 0 ? 'abgenommen' : 'zugenommen'}.
              {settings.adaptive ? ` Teller rechnet deshalb jetzt mit ${fmt(adaptive.tdee)} kcal Verbrauch (Sicherheit ${Math.round(adaptive.confidence * 100)} %).` : ' Eingeschaltet würde Teller dein Ziel daran anpassen.'}
            </p>
          </>
        ) : (
          <>
            <p className="small" style={{ color: 'var(--ink-2)', lineHeight: 1.45 }}>
              Die Formel ist nur eine Schätzung. Sobald genug Daten da sind, berechnet Teller aus dem, was du isst, und deinem Gewichtsverlauf deinen echten Verbrauch und passt dein Ziel an.
            </p>
            <div className="small muted">{adaptive.reason}. Bisher: {adaptive.loggedDays} von 10 Tagen, {adaptive.weightPoints} Gewichtswerte.</div>
            <div className="bar"><i style={{ width: `${Math.min(100, (adaptive.loggedDays / 10) * 100)}%`, background: 'var(--brand)' }} /></div>
          </>
        )}
        <Toggle checked={settings.adaptive} onChange={(v) => actions.setSettings({ adaptive: v })} label="Ziel automatisch anpassen" hint="Teller lernt aus deinen Einträgen und deinem Gewicht" />
      </div>

      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <h2>Gewicht</h2>
        {weightData.length >= 2 ? (
          <div style={{ height: 180, marginLeft: -20 }}>
            <ResponsiveContainer>
              <LineChart data={weightData}>
                <CartesianGrid stroke={col.line} vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: col.muted }} axisLine={false} tickLine={false} />
                <YAxis domain={[yMin, yMax]} tick={{ fontSize: 11, fill: col.muted }} axisLine={false} tickLine={false} width={40} />
                <Tooltip formatter={(v) => [`${String(v).replace('.', ',')} kg`, 'Gewicht']} contentStyle={{ background: col.surface, border: 0, borderRadius: 12, color: col.ink }} />
                {profile.goalWeightKg && <ReferenceLine y={profile.goalWeightKg} stroke={col.brand} strokeDasharray="4 4" label={{ value: 'Ziel', fontSize: 11, fill: col.brand, position: 'insideTopRight' }} />}
                <Line type="monotone" animationDuration={500} dataKey="kg" stroke={col.brand} strokeWidth={3} dot={{ r: 3, fill: col.brand }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : <p className="sub">Trage dein Gewicht regelmäßig ein (am besten morgens nüchtern), dann erscheint hier dein Verlauf.</p>}
        <form className="row" onSubmit={(e) => {
          e.preventDefault();
          const kg = Number(w.replace(',', '.'));
          if (kg > 30 && kg < 300) { actions.logWeight(todayISO(), kg); setW(''); toast('Gewicht gespeichert'); }
        }}>
          <input className="input" inputMode="decimal" enterKeyHint="done" aria-label="Gewicht heute in kg" placeholder="Gewicht heute (kg)" value={w} onChange={(e) => setW(e.target.value)} />
          <button className="btn auto" type="submit">Speichern</button>
        </form>
      </div>

      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div className="row between"><h2>Kalorien diese Woche</h2><span className="small muted">Ziel {fmt(t.kcal)}</span></div>
        <div style={{ height: 170, marginLeft: -20 }}>
          <ResponsiveContainer>
            <BarChart data={week}>
              <CartesianGrid stroke={col.line} vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: col.muted }} axisLine={false} tickLine={false} />
              <YAxis domain={[0, Math.ceil((Math.max(t.kcal, ...week.map((x) => x.kcal)) * 1.15) / 500) * 500]} tick={{ fontSize: 11, fill: col.muted }} axisLine={false} tickLine={false} width={40} />
              <Tooltip formatter={(v) => [`${fmt(Number(v))} kcal`, 'Gegessen']} cursor={{ fill: col.surface2 }} contentStyle={{ background: col.surface, border: 0, borderRadius: 12, color: col.ink }} />
              <ReferenceLine y={t.kcal} stroke={col.ink} strokeDasharray="4 4" />
              <Bar dataKey="kcal" fill={col.brand} radius={[8, 8, 8, 8]} maxBarSize={28} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <h2>Erfolge</h2>
        <div className="badges">
          {badges.map(([Icon, l, ok]) => <div key={l} className={`badge ${ok ? '' : 'off'}`} aria-label={`${l}${ok ? ', erreicht' : ', noch offen'}`}><span className="e" aria-hidden="true"><Icon size={19} /></span>{l}</div>)}
        </div>
      </div>
    </div>
  );
}
