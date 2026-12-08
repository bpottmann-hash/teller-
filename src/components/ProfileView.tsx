import { useTargets } from '../lib/adaptive';
import { useRef, useState } from 'react';
import { Download, Pencil, Share, Upload } from 'lucide-react';
import { EVERYDAY_LABEL, GOAL_LABEL, JOB_LABEL, SPORT_LABEL } from '../lib/calc';
import { actions, useAppState } from '../lib/store';
import type { CustomFood } from '../lib/types';
import CustomFoodForm from './CustomFoodForm';
import type { Profile } from '../lib/types';
import { AccountCard, HealthCard } from './CloudCards';
import { fmt, Sheet, toast } from './ui';

export default function ProfileView({ profile, onEdit }: { profile: Profile; onEdit: () => void }) {
  const { targets: t, adaptive } = useTargets(profile);
  const file = useRef<HTMLInputElement>(null);
  const { customFoods, foodFavorites, settings } = useAppState();
  const [editing, setEditing] = useState<CustomFood | null | 'neu'>(null);
  const isStandalone = typeof window !== 'undefined' && (window.matchMedia?.('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone);

  const rows: [string, string][] = [
    ['Ziel', GOAL_LABEL[profile.goal]],
    ['Alter', `${profile.age} Jahre`],
    ['Größe', `${profile.heightCm} cm`],
    ['Gewicht', `${profile.weightKg.toString().replace('.', ',')} kg`],
    ...(profile.goalWeightKg ? [['Zielgewicht', `${profile.goalWeightKg} kg`] as [string, string]] : []),
    ['Tätigkeit', JOB_LABEL[profile.job]],
    ['Alltag', EVERYDAY_LABEL[profile.everyday].split(' – ')[0]],
    ['Sport', SPORT_LABEL[profile.sport]],
  ];

  return (
    <div className="page">
      <h1 className="page-title">Hallo {profile.name.split(' ')[0]}</h1>

      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div className="row between"><h3>Dein Tagesziel</h3><b style={{ color: 'var(--brand)', fontSize: 20 }}>{fmt(t.kcal)} kcal</b></div>
        <div className="nutri">
          <div><b style={{ color: 'var(--protein)' }}>{t.protein} g</b><span>Protein</span></div>
          <div><b style={{ color: 'var(--carbs)' }}>{t.carbs} g</b><span>Kohlenh.</span></div>
          <div><b style={{ color: 'var(--fat)' }}>{t.fat} g</b><span>Fett</span></div>
          <div><b>{t.fiber} g</b><span>Ballastst.</span></div>
        </div>
        <p className="small muted">
          {adaptive.ready && settings.adaptive
            ? `Gesamtumsatz ${fmt(t.tdee)} kcal, gelernt aus deinen Daten (Formel: ${fmt(adaptive.formulaTdee)} kcal).`
            : `Grundumsatz ${fmt(t.bmr)} kcal, Aktivitätsfaktor ${t.pal.toFixed(2).replace('.', ',')}, Gesamtumsatz ${fmt(t.tdee)} kcal.`}
          {profile.goal === 'abnehmen' && profile.goalWeightKg ? ` Protein bezogen auf dein Zielgewicht.` : ''}
        </p>
      </div>

      <div className="card">
        {rows.map(([k, v]) => <div key={k} className="ing-row"><span className="muted">{k}</span><b>{v}</b></div>)}
        <button className="btn secondary" style={{ marginTop: 12 }} onClick={onEdit}><Pencil size={16} /> Analyse neu durchführen</button>
      </div>

      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div className="row between"><h3>Eigene Lebensmittel</h3><span className="small muted">{foodFavorites.length} Favoriten</span></div>
        {customFoods.length === 0 && <p className="small muted">Noch keine. Lege Produkte an, die Teller nicht kennt – z. B. beim Scannen, wenn ein Barcode nicht gefunden wird.</p>}
        {customFoods.map((c) => (
          <button key={c.id} className="ing-row" style={{ textAlign: 'left' }} onClick={() => setEditing(c)}>
            <span className="ellipsis">{c.name}{c.brand ? <span className="muted small"> · {c.brand}</span> : null}</span>
            <b className="small" style={{ whiteSpace: 'nowrap' }}>{c.per100.kcal} kcal/100 {c.unit}</b>
          </button>
        ))}
        <button className="btn secondary" onClick={() => setEditing('neu')}>+ Neues Lebensmittel</button>
      </div>
      <Sheet open={editing !== null} onClose={() => setEditing(null)} title={editing === 'neu' ? 'Neues Lebensmittel' : 'Bearbeiten'}>
        {editing !== null && (
          <CustomFoodForm initial={editing === 'neu' ? undefined : editing} onBack={() => setEditing(null)} onSaved={() => setEditing(null)} addAfter={false} />
        )}
      </Sheet>

      <AccountCard />
      <HealthCard />

      {!isStandalone && (
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <h3>Als App installieren</h3>
          <p className="small">In Safari unten auf <Share size={14} style={{ verticalAlign: -2 }} /> <b>Teilen</b> tippen → <b>„Zum Home-Bildschirm"</b>. Danach startet Teller im Vollbild wie eine normale App.</p>
        </div>
      )}

      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <h3>Daten</h3>
        <p className="small muted">Ohne Konto liegen deine Daten nur auf diesem iPhone. Mach ab und zu ein Backup.</p>
        <button className="btn secondary" onClick={() => {
          const blob = new Blob([actions.exportJSON()], { type: 'application/json' });
          const a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = `teller-backup-${new Date().toISOString().slice(0, 10)}.json`;
          a.click();
        }}><Download size={16} /> Backup exportieren</button>
        <button className="btn secondary" onClick={() => file.current?.click()}><Upload size={16} /> Backup importieren</button>
        <input ref={file} type="file" accept="application/json" hidden onChange={async (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          try { actions.importJSON(await f.text()); toast('Backup geladen'); } catch { toast('Datei konnte nicht gelesen werden'); }
        }} />
        <button className="btn ghost" onClick={() => { if (confirm('Wirklich alle Daten löschen?')) actions.reset(); }}>Alle Daten löschen</button>
      </div>

      <p className="small muted center">Teller · Testversion 0.7<br />Produktdaten: Open Food Facts (ODbL)</p>
    </div>
  );
}
