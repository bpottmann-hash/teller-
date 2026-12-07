import { useEffect, useState } from 'react';
import { Check, Cloud, Copy, HeartPulse, LogOut, RefreshCw } from 'lucide-react';
import { cloudEnabled, SUPABASE_ANON_KEY, SUPABASE_URL } from '../config';
import { actions, useAppState } from '../lib/store';
import { getHealthToken, signIn, signOut, signUp, syncNow, useSync } from '../lib/sync';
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
  ['An Teller senden', 'Aktion „Inhalte von URL abrufen". URL unten einfügen. Auf „Mehr anzeigen": Methode „POST", Header hinzufügen: Schlüssel „apikey", Wert = Schlüssel unten. Anfragetext „JSON" mit drei Feldern: „token" (Text) = dein Token, „steps" (Zahl) = erste Statistik, „active_kcal" (Zahl) = zweite Statistik.'],
  ['Testen', 'Kurzbefehl einmal mit ▶︎ starten und Zugriff auf Health erlauben. Antwort „OK …" = geklappt. Dann hier auf „Jetzt synchronisieren".'],
  ['Automatisch laufen lassen', 'Kurzbefehle → „Automation" → „+" → „Tageszeit" (z. B. 13:00, 18:00, 21:30 als eigene Automationen) → „Sofort ausführen" → „Teller Health". Hinweis: Bei gesperrtem iPhone gibt Apple Health keine Daten frei – der nächste Lauf holt sie nach.'],
];

export function HealthCard() {
  const sync = useSync();
  const { settings } = useAppState();
  const [token, setToken] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (open && sync.session && !token) getHealthToken().then(setToken).catch((e) => toast(`Fehler: ${e.message ?? e}`));
  }, [open, sync.session, token]);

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
          <CopyField label="Dein Token (geheim halten)" value={token ?? 'wird geladen …'} />
          <button className="btn ghost small" onClick={() => {
            if (confirm('Neuen Token erzeugen? Der alte Kurzbefehl funktioniert dann nicht mehr.')) getHealthToken(true).then(setToken);
          }}>Token erneuern</button>
        </>
      )}
    </div>
  );
}
