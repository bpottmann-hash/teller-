import { useEffect, useState } from 'react';
import { Check, Cloud, Copy, HeartPulse, LogOut, RefreshCw } from 'lucide-react';
import { cloudEnabled, SUPABASE_ANON_KEY, SUPABASE_URL } from '../config';
import { actions, useAppState } from '../lib/store';
import { cachedHealthToken, createHealthToken, deleteAccount, hasHealthToken, signIn, signOut, signUp, syncNow, useSync } from '../lib/sync';
import { Seg, toast } from './ui';

function CopyField({ label, value }: { label: string; value: string }) {
  const [done, setDone] = useState(false);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <span className="small bold muted">{label}</span>
      <div className="row" style={{ background: 'var(--bg)', borderRadius: 12, padding: '8px 8px 8px 12px' }}>
        <code className="grow small" style={{ overflowWrap: 'anywhere' }}>{value}</code>
        <button className="icon-btn" aria-label={`${label} kopieren`} onClick={() => {
          navigator.clipboard?.writeText(value).then(() => { setDone(true); setTimeout(() => setDone(false), 1500); }).catch(() => toast('Kopieren nicht möglich'));
        }}>{done ? <Check size={16} color="var(--brand)" /> : <Copy size={16} />}</button>
      </div>
    </div>
  );
}

export function AccountCard() {
  const sync = useSync();
  const [mode, setMode] = useState<'login' | 'neu'>('login');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (!cloudEnabled) return null;

  if (sync.session) {
    return (
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <h3 className="row" style={{ gap: 8 }}><Cloud size={18} /> Konto & Sync</h3>
        <div className="small">Angemeldet als <b>{sync.session.user.email}</b></div>
        <div className="small muted">
          {sync.status === 'synchronisiert …' ? 'Synchronisiert …' :
            sync.status === 'fehler' ? `Fehler: ${sync.error}` :
            sync.lastSync ? `Zuletzt synchronisiert ${new Date(sync.lastSync).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr` : 'Bereit'}
        </div>
        <button className="btn secondary" onClick={() => syncNow()}><RefreshCw size={16} /> Jetzt synchronisieren</button>
        <button className="btn ghost" onClick={() => signOut()}><LogOut size={16} /> Abmelden</button>
        <DeleteAccount />
      </div>
    );
  }

  return (
    <form className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }} onSubmit={async (e) => {
      e.preventDefault();
      setBusy(true); setErr(null);
      try {
        if (mode === 'login') await signIn(email.trim(), pw);
        else await signUp(email.trim(), pw);
        toast('Angemeldet – Daten werden synchronisiert');
      } catch (x) { setErr(x instanceof Error ? x.message : String(x)); }
      setBusy(false);
    }}>
      <h3 className="row" style={{ gap: 8 }}><Cloud size={18} /> Konto & Sync</h3>
      <p className="small muted">Mit Konto sind deine Daten gesichert, auf mehreren Geräten gleich, und Apple Health kann Schritte liefern.</p>
      <Seg value={mode} onChange={setMode} options={[['login', 'Anmelden'], ['neu', 'Konto erstellen']]} />
      <input className="input" type="email" autoComplete="email" placeholder="E-Mail" value={email} onChange={(e) => setEmail(e.target.value)} />
      <input className="input" type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} placeholder="Passwort (mind. 6 Zeichen)" value={pw} onChange={(e) => setPw(e.target.value)} />
      {err && <div className="small" style={{ color: 'var(--kcal)' }}>{err}</div>}
      <button className="btn" disabled={busy || !email || pw.length < 6}>{busy ? 'Moment …' : mode === 'login' ? 'Anmelden' : 'Konto erstellen'}</button>
    </form>
  );
}

const STEPS: [string, string][] = [
  ['Kurzbefehl anlegen', 'Öffne die App „Kurzbefehle" → „+" oben rechts → oben auf den Namen tippen und „Teller Health" nennen.'],
  ['Schritte holen', 'Aktion „Health-Messungen suchen" hinzufügen (NICHT „protokollieren" – das würde Werte in Health schreiben). Typ: „Schritte". Filter „Startdatum" → „ist heute". „Gruppieren nach": „Tag".'],
  ['Schritte zusammenzählen', 'Aktion „Statistik berechnen" → „Summe" (nicht „Durchschnitt") von „Health-Messungen".'],
  ['Aktive Energie holen', 'Schritte 2 und 3 nochmal, diesmal mit Typ „Aktiv verbrannte Energie".'],
  ['Gewicht holen (optional)', 'Noch einmal „Health-Messungen suchen“, Typ „Gewicht“, Startdatum „ist heute“, „Sortieren nach“ Startdatum, „Neueste zuerst“, „Beschränken“ an mit 1. Einheit „kg“. Ideal mit einer Waage, die an Apple Health schreibt.'],
  ['An Teller senden', 'Aktion „Inhalte von URL abrufen". URL unten einfügen. Auf „Mehr anzeigen": Methode „POST", Header hinzufügen: Schlüssel „apikey", Wert = Schlüssel unten. Anfragetext „JSON" mit drei Feldern: „token" (Text) = dein Token, „steps" (Zahl) = erste Statistik, „active_kcal" (Zahl) = zweite Statistik. Optional ein viertes Feld „weight" (Zahl) = Ergebnis der Gewichts-Suche.'],
  ['Testen', 'Kurzbefehl einmal mit ▶︎ starten und Zugriff auf Health erlauben. Antwort „OK …" = geklappt. Dann hier auf „Jetzt synchronisieren".'],
  ['Automatisch laufen lassen', 'Kurzbefehle → „Automation" → „+" → „Tageszeit" (z. B. 13:00, 18:00, 21:30 als eigene Automationen) → „Sofort ausführen" → „Teller Health". Hinweis: Bei gesperrtem iPhone gibt Apple Health keine Daten frei – der nächste Lauf holt sie nach.'],
];

export function HealthCard() {
  const sync = useSync();
  const { settings } = useAppState();
  const [token, setToken] = useState<string | null>(null);
  const [state, setState] = useState<'laden' | 'sichtbar' | 'im-kurzbefehl'>('laden');
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open || !sync.session) return;
    const cached = cachedHealthToken();
    if (cached) { setToken(cached); setState('sichtbar'); return; }
    // Der Server speichert nur einen Hash – vorhandene Tokens sind nicht mehr lesbar
    hasHealthToken()
      .then(async (exists) => {
        if (exists) setState('im-kurzbefehl');
        else { setToken(await createHealthToken()); setState('sichtbar'); }
      })
      .catch((e) => toast(`Fehler: ${e.message ?? e}`));
  }, [open, sync.session]);

  const renew = () => {
    if (state === 'sichtbar' && !confirm('Neuen Token erzeugen? Der bisherige Kurzbefehl funktioniert dann erst wieder mit dem neuen Token.')) return;
    createHealthToken().then((t) => { setToken(t); setState('sichtbar'); toast('Neuer Token erstellt'); }).catch((e) => toast(`Fehler: ${e.message ?? e}`));
  };

  return (
    <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <h3 className="row" style={{ gap: 8 }}><HeartPulse size={18} color="var(--fat)" /> Bewegung & Apple Health</h3>
      <label className="row between">
        <span className="small"><b>Bewegungsbonus</b><br /><span className="muted">Mehr kcal an Tagen mit vielen Schritten</span></span>
        <input type="checkbox" checked={settings.activityBonus} onChange={(e) => actions.setSettings({ activityBonus: e.target.checked })} style={{ width: 22, height: 22, accentColor: 'var(--brand)' }} />
      </label>
      {!cloudEnabled ? null : !sync.session ? (
        <p className="small muted">Für Apple Health bitte oben ein Konto erstellen bzw. anmelden.</p>
      ) : !open ? (
        <button className="btn secondary" onClick={() => setOpen(true)}>Apple Health verbinden</button>
      ) : (
        <>
          <p className="small muted">Web-Apps dürfen Apple Health nicht direkt lesen. Ein Kurzbefehl schickt deshalb Schritte und aktive Kalorien an Teller. Einmalig ca. 5 Minuten:</p>
          {STEPS.map(([t, d], i) => (
            <div key={t} className="step"><span className="n">{i + 1}</span><span className="small"><b>{t}</b><br />{d}</span></div>
          ))}
          <CopyField label="URL" value={`${SUPABASE_URL}/rest/v1/rpc/log_health`} />
          <CopyField label={'Schlüssel (Header „apikey“)'} value={SUPABASE_ANON_KEY} />
          {state === 'im-kurzbefehl' ? (
            <div className="card" style={{ background: 'var(--surface-2)', display: 'flex', flexDirection: 'column', gap: 8 }}>
              <b className="small">Dein Token steckt bereits in deinem Kurzbefehl.</b>
              <span className="small muted">Aus Sicherheitsgründen speichert Teller nur noch eine verschlüsselte Prüfsumme und kann ihn nicht mehr anzeigen. Für ein neues Gerät oder einen neuen Kurzbefehl erzeugst du einfach einen neuen.</span>
              <button className="btn secondary" onClick={renew}>Neuen Token erzeugen</button>
            </div>
          ) : (
            <>
              <CopyField label="Dein Token (geheim halten)" value={token ?? 'wird geladen …'} />
              <button className="btn ghost small" onClick={renew}>Token erneuern</button>
            </>
          )}
        </>
      )}
    </div>
  );
}

function DeleteAccount() {
  const [step, setStep] = useState<0 | 1>(0);
  const [busy, setBusy] = useState(false);
  if (step === 0) return <button className="btn ghost danger small" onClick={() => setStep(1)}>Konto und Daten löschen</button>;
  return (
    <div className="card" style={{ background: '#FBEDEA', display: 'flex', flexDirection: 'column', gap: 10 }}>
      <b>Konto wirklich löschen?</b>
      <span className="small">Dein Konto, alle synchronisierten Einträge, Gewichte und Apple-Health-Werte werden auf dem Server endgültig gelöscht. Die Daten auf diesem iPhone bleiben erhalten, bis du sie im Profil selbst löschst.</span>
      <button className="btn" style={{ background: 'var(--danger)' }} disabled={busy} onClick={async () => {
        setBusy(true);
        try { await deleteAccount(); toast('Konto gelöscht'); } catch (e) { toast(`Löschen fehlgeschlagen: ${e instanceof Error ? e.message : e}`); }
        setBusy(false); setStep(0);
      }}>{busy ? 'Wird gelöscht …' : 'Endgültig löschen'}</button>
      <button className="btn ghost" onClick={() => setStep(0)}>Abbrechen</button>
    </div>
  );
}
