import { useTargets } from '../lib/adaptive';
import { useRef, useState } from 'react';
import { ChevronRight, Download, Pencil, Plus, Share, Trash2, Upload } from 'lucide-react';
import { APP_VERSION } from '../config';
import { EVERYDAY_LABEL, GOAL_LABEL, JOB_LABEL, SPORT_LABEL } from '../lib/calc';
import { actions, todayISO, useAppState } from '../lib/store';
import { useSync } from '../lib/sync';
import type { CustomFood, Profile, ThemePref } from '../lib/types';
import CustomFoodForm from './CustomFoodForm';
import { AccountGroup, HealthGroup } from './CloudCards';
import { fmt, plural, Seg, Sheet, toast, Toggle } from './ui';

/** Backup über das Teilen-Menü (Dateien/iCloud Drive, AirDrop, Nachricht) – sonst als Download. */
async function saveBackup() {
  const name = `teller-backup-${todayISO()}.json`;
  const file = new File([actions.exportJSON()], name, { type: 'application/json' });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Teller-Backup' });
      toast('Backup gesichert');
      return;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return; // Teilen abgebrochen
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  toast('Backup heruntergeladen');
}

export default function ProfileView({ profile, onEdit }: { profile: Profile; onEdit: () => void }) {
  const { targets: t, adaptive } = useTargets(profile);
  const file = useRef<HTMLInputElement>(null);
  const { customFoods, foodFavorites, settings } = useAppState();
  const sync = useSync();
  const [editing, setEditing] = useState<CustomFood | null | 'neu'>(null);
  const isStandalone = typeof window !== 'undefined' && (window.matchMedia?.('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone);

  const rows: [string, string][] = [
    ['Ziel', GOAL_LABEL[profile.goal]],
    ['Alter', `${profile.age} Jahre`],
    ['Größe', `${profile.heightCm} cm`],
    ['Gewicht', `${profile.weightKg.toLocaleString('de-DE')} kg`],
    ...(profile.goalWeightKg ? [['Zielgewicht', `${profile.goalWeightKg.toLocaleString('de-DE')} kg`] as [string, string]] : []),
    ['Tätigkeit', JOB_LABEL[profile.job]],
    ['Alltag', EVERYDAY_LABEL[profile.everyday].split(' – ')[0]],
    ['Sport', SPORT_LABEL[profile.sport]],
  ];

  return (
    <div className="page">
      <h1 className="page-title">Hallo {profile.name.split(' ')[0]}</h1>

      <div className="card stack" style={{ gap: 8 }}>
        <div className="row between"><h2>Dein Tagesziel</h2><b className="c-brand" style={{ fontSize: 20 }}>{fmt(t.kcal)} kcal</b></div>
        <div className="nutri">
          <div><b className="c-protein">{t.protein} g</b><span>Protein</span></div>
          <div><b className="c-carbs">{t.carbs} g</b><span>Kohlenh.</span></div>
          <div><b className="c-fat">{t.fat} g</b><span>Fett</span></div>
          <div><b>{t.fiber} g</b><span>Ballastst.</span></div>
        </div>
        <p className="small muted">
          {adaptive.ready && settings.adaptive
            ? `Gesamtumsatz ${fmt(t.tdee)} kcal, gelernt aus deinen Daten (Formel: ${fmt(adaptive.formulaTdee)} kcal).`
            : `Grundumsatz ${fmt(t.bmr)} kcal, Aktivitätsfaktor ${t.pal.toFixed(2).replace('.', ',')}, Gesamtumsatz ${fmt(t.tdee)} kcal.`}
          {profile.goal === 'abnehmen' && profile.goalWeightKg ? ' Protein bezogen auf dein Zielgewicht.' : ''}
        </p>
      </div>

      <h2 className="group-title">Körper & Alltag</h2>
      <div className="group">
        {rows.map(([k, v]) => <div key={k} className="group-row"><span className="k">{k}</span><span className="v">{v}</span></div>)}
        <button className="group-row" onClick={onEdit}>
          <span className="ico"><Pencil size={16} /></span><span className="k c-brand bold">Analyse neu durchführen</span><ChevronRight size={18} className="chev" />
        </button>
      </div>

      <h2 className="group-title">Einstellungen</h2>
      <div className="group">
        <Toggle checked={settings.activityBonus} onChange={(v) => actions.setSettings({ activityBonus: v })}
          label="Bewegungsbonus" hint="Mehr kcal an Tagen mit vielen Schritten oder viel aktiver Energie" />
        <Toggle checked={settings.adaptive} onChange={(v) => actions.setSettings({ adaptive: v })}
          label="Verbrauch aus deinen Daten lernen" hint="Passt dein Ziel an, sobald genug Einträge und Gewichtswerte da sind" />
        <div className="group-pad" style={{ gap: 8 }}>
          <span className="tl" style={{ fontWeight: 600 }}>Darstellung</span>
          <Seg<ThemePref> label="Darstellung" value={settings.theme ?? 'system'} onChange={(theme) => actions.setSettings({ theme })}
            options={[['system', 'Wie iPhone'], ['hell', 'Hell'], ['dunkel', 'Dunkel']]} />
        </div>
      </div>

      <AccountGroup />
      <HealthGroup />

      <h2 className="group-title">Eigene Lebensmittel</h2>
      <div className="group">
        {customFoods.map((c) => (
          <button key={c.id} className="group-row" onClick={() => setEditing(c)}>
            <span className="k ellipsis">{c.name}{c.brand ? <span className="muted small">, {c.brand}</span> : null}</span>
            <span className="v small">{c.per100.kcal} kcal/100 {c.unit}</span>
            <ChevronRight size={18} className="chev" />
          </button>
        ))}
        <button className="group-row" onClick={() => setEditing('neu')}>
          <span className="ico"><Plus size={16} /></span><span className="k c-brand bold">Neues Lebensmittel</span>
        </button>
      </div>
      <p className="group-note">
        {customFoods.length === 0 ? 'Lege Produkte an, die Teller nicht kennt – z. B. beim Scannen, wenn ein Barcode nicht gefunden wird. ' : ''}
        {foodFavorites.length > 0 ? `${plural(foodFavorites.length, 'Favorit', 'Favoriten')} gemerkt – sie erscheinen als Ein-Tipp-Knöpfe unter deinen Mahlzeiten.` : 'Mit dem Stern bei einem Lebensmittel merkst du es dir als Favorit.'}
      </p>
      <Sheet open={editing !== null} onClose={() => setEditing(null)} title={editing === 'neu' ? 'Neues Lebensmittel' : 'Bearbeiten'}>
        {editing !== null && (
          <CustomFoodForm initial={editing === 'neu' ? undefined : editing} onBack={() => setEditing(null)} onSaved={() => setEditing(null)} addAfter={false} />
        )}
      </Sheet>

      {!isStandalone && (
        <>
          <h2 className="group-title">Als App installieren</h2>
          <div className="group">
            <div className="group-pad">
              <p className="small">In Safari unten auf <Share size={14} style={{ verticalAlign: -2 }} aria-label="Teilen" /> <b>Teilen</b> tippen, dann <b>„Zum Home-Bildschirm“</b>. Danach startet Teller im Vollbild wie eine normale App.</p>
            </div>
          </div>
        </>
      )}

      <h2 className="group-title">Daten</h2>
      <div className="group">
        <button className="group-row" onClick={saveBackup}><span className="ico"><Download size={16} /></span><span className="k">Backup sichern</span><span className="v small">in Dateien, iCloud …</span></button>
        <button className="group-row" onClick={() => file.current?.click()}><span className="ico"><Upload size={16} /></span><span className="k">Backup laden</span></button>
        <button className="group-row danger" onClick={() => {
          if (confirm(sync.session
            ? 'Alle Daten auf diesem Gerät löschen? Dein Konto bleibt bestehen – beim nächsten Sync kommen die Daten vom Server zurück. Endgültig löschen geht über „Konto und Daten löschen“.'
            : 'Wirklich alle Daten auf diesem Gerät löschen? Das lässt sich nicht rückgängig machen.')) actions.reset();
        }}><span className="ico"><Trash2 size={16} /></span><span className="k">Alle Daten auf diesem Gerät löschen</span></button>
      </div>
      <input ref={file} type="file" accept="application/json,.json" hidden onChange={async (e) => {
        const f = e.target.files?.[0];
        e.target.value = '';
        if (!f) return;
        if (!confirm('Backup laden? Die Daten auf diesem Gerät werden durch das Backup ersetzt.')) return;
        try { actions.importJSON(await f.text()); toast('Backup geladen'); } catch { toast('Datei konnte nicht gelesen werden'); }
      }} />
      <p className="group-note">{sync.session ? 'Deine Daten sind mit deinem Konto gesichert. Ein Backup ist trotzdem eine gute Idee.' : 'Ohne Konto liegen deine Daten nur auf diesem Gerät. Sichere ab und zu ein Backup.'}</p>

      <p className="small muted center" style={{ marginTop: 8 }}>Teller, Testversion {APP_VERSION}<br />Produktdaten: Open Food Facts (ODbL)</p>
    </div>
  );
}
