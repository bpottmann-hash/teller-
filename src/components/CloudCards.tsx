import { useEffect, useState } from 'react';
import { Check, ChevronDown, ChevronRight, Copy, Loader2, LogOut, RefreshCw, Trash2 } from 'lucide-react';
import { cloudEnabled, SUPABASE_ANON_KEY, SUPABASE_URL } from '../config';
import { cachedHealthToken, createHealthToken, deleteAccount, hasHealthToken, signIn, signOut, signUp, syncNow, useSync } from '../lib/sync';
import { Seg, toast } from './ui';

function CopyField({ label, value }: { label: string; value: string }) {
  const [done, setDone] = useState(false);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <span className="small bold muted">{label}</span>
      <div className="copy-field">
        <code className="grow small" style={{ overflowWrap: 'anywhere' }}>{value}</code>
        <button className="icon-btn" aria-label={`${label} kopieren`} onClick={() => {
          navigator.clipboard?.writeText(value).then(() => { setDone(true); setTimeout(() => setDone(false), 1500); }).catch(() => toast('Kopieren nicht möglich'));
        }}>{done ? <Check size={16} className="c-brand" /> : <Copy size={16} />}</button>
      </div>
    </div>
  );
}

/** Konto & Sync – gruppiert wie in den iOS-Einstellungen */
export function AccountGroup() {
  const sync = useSync();
  const [mode, setMode] = useState<'login' | 'neu'>('login');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (!cloudEnabled) return null;

  if (sync.loading) {
    return (
      <>
        <h2 className="group-title">Konto & Sync</h2>
        <div className="group"><div className="group-row"><Loader2 size={18} className="spin" /><span className="k muted">Anmeldung wird geladen …</span></div></div>
      </>
    );
  }

  if (sync.session) {
    const statusText = sync.status === 'synchronisiert …' ? 'Synchronisiert …'
      : sync.status === 'fehler' ? `Fehler: ${sync.error}`
      : sync.lastSync ? `Zuletzt ${new Date(sync.lastSync).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr` : 'Bereit';
    return (
      <>
        <h2 className="group-title">Konto & Sync</h2>
        <div className="group">
          <div className="group-row"><span className="k">Angemeldet als</span><span className="v ellipsis">{sync.session.user.email}</span></div>
          <button className="group-row" onClick={() => syncNow()}>
            <span className="ico"><RefreshCw size={16} className={sync.status === 'synchronisiert …' ? 'spin' : ''} /></span>
            <span className="k">Jetzt synchronisieren</span>
            <span className={`v small ${sync.status === 'fehler' ? 'danger' : ''}`}>{statusText}</span>
          </button>
          <button className="group-row" onClick={() => signOut()}><span className="ico"><LogOut size={16} /></span><span className="k">Abmelden</span></button>
          <DeleteAccount />
        </div>
      </>
    );
  }

  return (
    <>
      <h2 className="group-title">Konto & Sync</h2>
      <form className="group" onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true); setErr(null);
        try {
          if (mode === 'login') await signIn(email.trim(), pw);
          else await signUp(email.trim(), pw);
          toast('Angemeldet – Daten werden synchronisiert');
        } catch (x) { setErr(x instanceof Error ? x.message : String(x)); }
        setBusy(false);
      }}>
        <div className="group-pad">
          <p className="small muted">Mit Konto sind deine Daten gesichert, auf mehreren Geräten gleich, und Apple Health kann Schritte liefern.</p>
          <Seg label="Konto" value={mode} onChange={setMode} options={[['login', 'Anmelden'], ['neu', 'Konto erstellen']]} />
          <input className="input" type="email" autoComplete="email" aria-label="E-Mail" placeholder="E-Mail" value={email} onChange={(e) => setEmail(e.target.value)} />
          <input className="input" type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} aria-label="Passwort" placeholder="Passwort (mind. 6 Zeichen)" value={pw} onChange={(e) => setPw(e.target.value)} />
          {err && <div className="small danger" role="alert">{err}</div>}
          <button className="btn" disabled={busy || !email || pw.length < 6}>{busy ? 'Moment …' : mode === 'login' ? 'Anmelden' : 'Konto erstellen'}</button>
        </div>
      </form>
    </>
  );
}

const STEPS: [string, string][] = [
  ['Kurzbefehl anlegen', 'Öffne die App „Kurzbefehle“ → „+“ oben rechts → oben auf den Namen tippen und „Teller Health“ nennen.'],
  ['Schritte holen', 'Aktion „Health-Messungen suchen“ hinzufügen (NICHT „protokollieren“ – das würde Werte in Health schreiben). Typ: „Schritte“. Filter „Startdatum“ → „ist heute“. „Gruppieren nach“: „Tag“.'],
  ['Schritte zusammenzählen', 'Aktion „Statistik berechnen“ → „Summe“ (nicht „Durchschnitt“) von „Health-Messungen“.'],
  ['Aktive Energie holen', 'Schritte 2 und 3 nochmal, diesmal mit Typ „Aktiv verbrannte Energie“. Damit zählt auch Krafttraining, bei dem kaum Schritte zusammenkommen.'],
  ['Gewicht holen (optional)', 'Noch einmal „Health-Messungen suchen“, Typ „Gewicht“, Startdatum „ist heute“, „Sortieren nach“ Startdatum, „Neueste zuerst“, „Beschränken“ an mit 1. Einheit „kg“. Ideal mit einer Waage, die an Apple Health schreibt.'],
  ['An Teller senden', 'Aktion „Inhalte von URL abrufen“. URL unten einfügen. Auf „Mehr anzeigen“: Methode „POST“, Header hinzufügen: Schlüssel „apikey“, Wert = Schlüssel unten. Anfragetext „JSON“ mit drei Feldern: „token“ (Text) = dein Token, „steps“ (Zahl) = erste Statistik, „active_kcal“ (Zahl) = zweite Statistik. Optional ein viertes Feld „weight“ (Zahl) = Ergebnis der Gewichts-Suche.'],
  ['Testen', 'Kurzbefehl einmal mit ▶︎ starten und Zugriff auf Health erlauben. Antwort „OK …“ = geklappt. Dann hier auf „Jetzt synchronisieren“.'],
  ['Feste Uhrzeiten', 'Kurzbefehle → „Automation“ → „+“ → „Tageszeit“ (z. B. 13:00, 18:00 und 21:30 als eigene Automationen) → „Sofort ausführen“ → „Teller Health“.'],
  ['Beim Entsperren mitlaufen', 'Bei gesperrtem iPhone gibt Apple Health keine Daten heraus – dann fällt ein Lauf aus. Deshalb zusätzlich: „Automation“ → „+“ → „App“ → eine App, die du abends sowieso öffnest (z. B. WhatsApp) → „Wird geöffnet“ → „Sofort ausführen“, „Bei Ausführung benachrichtigen“ aus → „Teller Health“. So kommen auch die späten Schritte des Tages an.'],
];

export function HealthGroup() {
  const sync = useSync();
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

  if (!cloudEnabled) return null;

  return (
    <>
      <h2 className="group-title">Apple Health</h2>
      <div className="group">
        {!sync.session ? (
          <div className="group-pad"><p className="small muted">Schritte, aktive Energie und Gewicht aus Apple Health kommen über einen Kurzbefehl. Dafür bitte oben anmelden oder ein Konto erstellen.</p></div>
        ) : (
          <button className="group-row" onClick={() => setOpen(!open)} aria-expanded={open}>
            <span className="k">Kurzbefehl einrichten</span>
            <span className="v small">ca. 5 Minuten</span>
            {open ? <ChevronDown size={18} className="chev" /> : <ChevronRight size={18} className="chev" />}
          </button>
        )}
        {sync.session && open && (
          <div className="group-pad" style={{ gap: 14 }}>
            <p className="small muted">Web-Apps dürfen Apple Health nicht direkt lesen. Ein Kurzbefehl schickt deshalb Schritte, aktive Kalorien und (optional) dein Gewicht an Teller.</p>
            <ol style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 12 }}>
              {STEPS.map(([t, d], i) => (
                <li key={t} className="step"><span className="n" aria-hidden="true">{i + 1}</span><span className="small"><b>{t}</b><br />{d}</span></li>
              ))}
            </ol>
            <CopyField label="URL" value={`${SUPABASE_URL}/rest/v1/rpc/log_health`} />
            <CopyField label={'Schlüssel (Header „apikey“)'} value={SUPABASE_ANON_KEY} />
            {state === 'im-kurzbefehl' ? (
              <div className="hint stack">
                <b>Dein Token steckt bereits in deinem Kurzbefehl.</b>
                <span>Aus Sicherheitsgründen speichert Teller nur eine Prüfsumme und kann ihn nicht mehr anzeigen. Für ein neues Gerät oder einen neuen Kurzbefehl erzeugst du einfach einen neuen.</span>
                <button className="btn secondary small" onClick={renew}>Neuen Token erzeugen</button>
              </div>
            ) : (
              <>
                <CopyField label="Dein Token (geheim halten)" value={token ?? 'wird geladen …'} />
                <button className="btn ghost small" onClick={renew}>Token erneuern</button>
              </>
            )}
          </div>
        )}
      </div>
    </>
  );
}

function DeleteAccount() {
  const [step, setStep] = useState<0 | 1>(0);
  const [busy, setBusy] = useState(false);
  if (step === 0) {
    return <button className="group-row danger" onClick={() => setStep(1)}><span className="ico"><Trash2 size={16} /></span><span className="k">Konto und Daten löschen</span></button>;
  }
  return (
    <div className="group-pad">
      <div className="danger-card">
        <b>Konto wirklich löschen?</b>
        <span className="small">Dein Konto, alle synchronisierten Einträge, Gewichte, Fotos und Apple-Health-Werte werden auf dem Server endgültig gelöscht. Die Daten auf diesem iPhone bleiben, bis du sie unten unter „Daten“ selbst löschst.</span>
        <button className="btn destructive" disabled={busy} onClick={async () => {
          setBusy(true);
          try { await deleteAccount(); toast('Konto gelöscht'); } catch (e) { toast(`Löschen fehlgeschlagen: ${e instanceof Error ? e.message : e}`); }
          setBusy(false); setStep(0);
        }}>{busy ? 'Wird gelöscht …' : 'Endgültig löschen'}</button>
        <button className="btn ghost" onClick={() => setStep(0)}>Abbrechen</button>
      </div>
    </div>
  );
}
