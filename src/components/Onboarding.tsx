import { useMemo, useState } from 'react';
import { Armchair, Bike, Briefcase, Car, ChevronLeft, Dumbbell, Footprints, GraduationCap, Flame, HardHat, Leaf, PersonStanding, Rabbit, Scale, ShoppingBag, Snail, Timer, Zap, type LucideIcon } from 'lucide-react';
import { bmi, calcTargets, EVERYDAY_LABEL, GOAL_LABEL, JOB_LABEL, PACE_LABEL, SPORT_LABEL, weeksToGoal } from '../lib/calc';
import { actions, todayISO } from '../lib/store';
import type { Everyday, Goal, Job, Pace, Profile, Sport } from '../lib/types';
import { fmt, NumInput, Seg } from './ui';

type Draft = Omit<Profile, 'createdAt'>;

const DEFAULT: Draft = {
  name: '', sex: 'm', age: 25, heightCm: 180, weightKg: 80, job: 'student', everyday: 'mittel', sport: '1-3', goal: 'abnehmen', pace: 'normal',
};

const GOAL_EMO: Record<Goal, [LucideIcon, string]> = {
  abnehmen: [Flame, 'Körperfett reduzieren, Muskeln erhalten'],
  aufbauen: [Dumbbell, 'Kraft und Muskelmasse aufbauen'],
  halten: [Scale, 'Aktuelles Gewicht stabil halten'],
  gesund: [Leaf, 'Ausgewogener essen, ohne Diät'],
};
const JOB_EMO: Record<Job, LucideIcon> = { sitzend: Briefcase, student: GraduationCap, gemischt: ShoppingBag, koerperlich: HardHat };
const EVERYDAY_EMO: Record<Everyday, LucideIcon> = { wenig: Car, mittel: Footprints, viel: Bike };
const SPORT_EMO: Record<Sport, LucideIcon> = { '0': Armchair, '1-3': PersonStanding, '4-5': Timer, '6+': Zap };
const PACE_INFO: Record<Pace, [LucideIcon, string]> = {
  sanft: [Snail, 'Kleiner Unterschied, leicht durchzuhalten'],
  normal: [Footprints, 'Empfohlen: spürbar und alltagstauglich'],
  zuegig: [Rabbit, 'Schnellere Ergebnisse, braucht mehr Disziplin'],
};

function Option({ on, emo: Icon, title, text, onClick }: { on: boolean; emo: LucideIcon; title: string; text?: string; onClick: () => void }) {
  return (
    <button className={`option ${on ? 'on' : ''}`} aria-pressed={on} onClick={onClick}>
      <div className="emo"><Icon size={21} strokeWidth={1.8} /></div>
      <div><b>{title}</b>{text && <span>{text}</span>}</div>
    </button>
  );
}

function Num({ label, value, unit, onChange, step = 1 }: { label: string; value: number | undefined; unit: string; onChange: (v: number) => void; step?: number }) {
  return (
    <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <span className="small bold muted">{label}</span>
      <div className="row">
        <NumInput value={value} onChange={(v) => onChange(v ?? 0)} decimal={step < 1} />
        <span className="muted bold" style={{ width: 34 }}>{unit}</span>
      </div>
    </label>
  );
}

export default function Onboarding({ initial, onDone }: { initial?: Profile | null; onDone: () => void }) {
  const [d, setD] = useState<Draft>(initial ?? DEFAULT);
  const [step, setStep] = useState(initial ? 1 : 0);
  const up = (p: Partial<Draft>) => setD((x) => ({ ...x, ...p }));
  const needsPace = d.goal === 'abnehmen' || d.goal === 'aufbauen';

  const steps = ['start', 'goal', 'body1', 'body2', 'job', 'everyday', 'sport', ...(needsPace ? ['pace'] : []), 'result'];
  const key = steps[step];
  const profile: Profile = { ...d, createdAt: initial?.createdAt ?? todayISO() };
  const targets = useMemo(() => calcTargets(profile), [d]); // eslint-disable-line react-hooks/exhaustive-deps

  const valid =
    key === 'start' ? d.name.trim().length > 0 :
    key === 'body1' ? d.age >= 14 && d.age <= 100 :
    key === 'body2' ? d.heightCm >= 120 && d.heightCm <= 230 && d.weightKg >= 35 && d.weightKg <= 300 :
    true;

  const next = () => {
    if (key === 'result') {
      actions.saveProfile(profile);
      onDone();
    } else setStep((s) => s + 1);
  };

  const weeks = weeksToGoal(profile, targets);

  return (
    <div className="page" style={{ minHeight: '100dvh', paddingBottom: 'calc(24px + var(--safe-bottom))' }}>
      <div className="row between" style={{ height: 44 }}>
        {step > 0 ? <button className="icon-btn" onClick={() => setStep((s) => s - 1)} aria-label="Zurück"><ChevronLeft size={20} /></button> : <span />}
        {key !== 'start' && <div className="bar" role="progressbar" aria-label="Fortschritt der Analyse" aria-valuenow={step} aria-valuemin={0} aria-valuemax={steps.length - 1} style={{ width: 140, background: 'var(--line)' }}><i style={{ width: `${(step / (steps.length - 1)) * 100}%`, background: 'var(--brand)' }} /></div>}
        <span style={{ width: 44 }} />
      </div>

      {key === 'start' && (
        <>
          <div style={{ width: 150, height: 150, marginTop: 20 }}>
            <svg viewBox="0 0 100 100" width="150" height="150" aria-hidden="true">
              <circle cx="51.5" cy="53" r="46" style={{ fill: 'var(--plate-shadow)' }} /><circle cx="50" cy="50" r="46" style={{ fill: 'var(--plate)' }} />
              <circle cx="50" cy="50" r="40" fill="none" strokeWidth="6" style={{ stroke: 'var(--plate-rim)' }} />
              <circle cx="50" cy="50" r="40" fill="none" strokeWidth="6" strokeDasharray="70 300" transform="rotate(-90 50 50)" style={{ stroke: 'var(--protein)' }} />
              <circle cx="50" cy="50" r="40" fill="none" strokeWidth="6" strokeDasharray="60 300" strokeDashoffset="-70" transform="rotate(-90 50 50)" style={{ stroke: 'var(--carbs)' }} />
              <circle cx="50" cy="50" r="40" fill="none" strokeWidth="6" strokeDasharray="40 300" strokeDashoffset="-130" transform="rotate(-90 50 50)" style={{ stroke: 'var(--fat)' }} />
            </svg>
          </div>
          <h1 className="page-title">Willkommen bei Teller</h1>
          <p className="sub" style={{ fontSize: 16 }}>In 2 Minuten berechnen wir deinen persönlichen Kalorien- und Nährstoffbedarf – passend zu deinem Körper, Alltag und Ziel.</p>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 10 }}>
            <span className="small bold muted">Wie heißt du?</span>
            <input className="input" value={d.name} placeholder="Vorname" onChange={(e) => up({ name: e.target.value })} autoFocus />
          </label>
        </>
      )}

      {key === 'goal' && (
        <>
          <h1 className="page-title">Was ist dein Ziel?</h1>
          <div className="options">
            {(Object.keys(GOAL_LABEL) as Goal[]).map((g) => (
              <Option key={g} on={d.goal === g} emo={GOAL_EMO[g][0]} title={GOAL_LABEL[g]} text={GOAL_EMO[g][1]} onClick={() => up({ goal: g })} />
            ))}
          </div>
        </>
      )}

      {key === 'body1' && (
        <>
          <h1 className="page-title">Ein paar Eckdaten</h1>
          <p className="sub">Brauchen wir für deinen Grundumsatz.</p>
          <span className="small bold muted">Geschlecht</span>
          <Seg label="Geschlecht" value={d.sex} options={[['m', 'Männlich'], ['w', 'Weiblich']]} onChange={(sex) => up({ sex })} />
          <Num label="Alter" value={d.age} unit="J." onChange={(age) => up({ age })} />
        </>
      )}

      {key === 'body2' && (
        <>
          <h1 className="page-title">Größe & Gewicht</h1>
          <Num label="Größe" value={d.heightCm} unit="cm" onChange={(heightCm) => up({ heightCm })} />
          <Num label="Aktuelles Gewicht" value={d.weightKg} unit="kg" step={0.1} onChange={(weightKg) => up({ weightKg })} />
          {needsPace && (
            <Num label="Zielgewicht (optional)" value={d.goalWeightKg} unit="kg" step={0.5} onChange={(v) => up({ goalWeightKg: v || undefined })} />
          )}
          {d.heightCm > 0 && d.weightKg > 0 && <p className="sub">BMI: {bmi(d).toFixed(1).replace('.', ',')}</p>}
        </>
      )}

      {key === 'job' && (
        <>
          <h1 className="page-title">Was machst du tagsüber?</h1>
          <div className="options">
            {(Object.keys(JOB_LABEL) as Job[]).map((j) => (
              <Option key={j} on={d.job === j} emo={JOB_EMO[j]} title={JOB_LABEL[j]} onClick={() => up({ job: j })} />
            ))}
          </div>
        </>
      )}

      {key === 'everyday' && (
        <>
          <h1 className="page-title">Wie bewegst du dich im Alltag?</h1>
          <p className="sub">Wege zur Uni/Arbeit, Einkaufen, Treppen …</p>
          <div className="options">
            {(Object.keys(EVERYDAY_LABEL) as Everyday[]).map((e) => (
              <Option key={e} on={d.everyday === e} emo={EVERYDAY_EMO[e]} title={EVERYDAY_LABEL[e].split(' – ')[0]} text={EVERYDAY_LABEL[e].split(' – ')[1]} onClick={() => up({ everyday: e })} />
            ))}
          </div>
        </>
      )}

      {key === 'sport' && (
        <>
          <h1 className="page-title">Wie oft machst du Sport?</h1>
          <p className="sub">Training, Joggen, Fußball, Fitnessstudio – mind. 30 Minuten.</p>
          <div className="options">
            {(Object.keys(SPORT_LABEL) as Sport[]).map((s) => (
              <Option key={s} on={d.sport === s} emo={SPORT_EMO[s]} title={SPORT_LABEL[s]} onClick={() => up({ sport: s })} />
            ))}
          </div>
        </>
      )}

      {key === 'pace' && (
        <>
          <h1 className="page-title">Wie schnell soll es gehen?</h1>
          <div className="options">
            {(Object.keys(PACE_LABEL) as Pace[]).map((p) => (
              <Option key={p} on={d.pace === p} emo={PACE_INFO[p][0]} title={PACE_LABEL[p]} text={PACE_INFO[p][1]} onClick={() => up({ pace: p })} />
            ))}
          </div>
        </>
      )}

      {key === 'result' && (
        <>
          <h1 className="page-title">Dein Plan, {d.name.split(' ')[0]}</h1>
          <div className="card" style={{ background: 'var(--ink)', color: 'var(--on-ink)' }}>
            <div className="small" style={{ color: 'var(--on-ink-2)' }}>Dein Tagesziel für „{GOAL_LABEL[d.goal]}“</div>
            <div style={{ fontSize: 58, fontWeight: 700, letterSpacing: -2.4, lineHeight: 1.05, marginTop: 6 }}>{fmt(targets.kcal)} <span style={{ fontSize: 18, letterSpacing: 0, fontWeight: 500, color: 'var(--on-ink-2)' }}>kcal</span></div>
          </div>
          <div className="nutri card">
            <div><b className="c-protein">{targets.protein} g</b><span>Protein</span></div>
            <div><b className="c-carbs">{targets.carbs} g</b><span>Kohlenhydrate</span></div>
            <div><b className="c-fat">{targets.fat} g</b><span>Fett</span></div>
            <div><b>{targets.fiber} g</b><span>Ballaststoffe</span></div>
          </div>
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 14 }}>
            <h2>So haben wir gerechnet</h2>
            <div className="row between"><span className="muted">Grundumsatz</span><b>{fmt(targets.bmr)} kcal</b></div>
            <div className="row between"><span className="muted">Aktivitätsfaktor (PAL)</span><b>× {targets.pal.toFixed(2).replace('.', ',')}</b></div>
            <div className="row between"><span className="muted">Gesamtumsatz</span><b>{fmt(targets.tdee)} kcal</b></div>
            <div className="row between"><span className="muted">Anpassung für dein Ziel</span><b>{targets.kcal - targets.tdee > 0 ? '+' : ''}{fmt(targets.kcal - targets.tdee)} kcal</b></div>
            <div className="row between"><span className="muted">Wasser</span><b>{(targets.waterMl / 1000).toFixed(1).replace('.', ',')} l</b></div>
            {weeks && <p className="small muted" style={{ marginTop: 4 }}>Bei diesem Plan erreichst du {d.goalWeightKg} kg voraussichtlich in ca. <b>{weeks} Wochen</b>.</p>}
          </div>
          <p className="small muted">Richtwerte nach der Mifflin-St-Jeor-Formel. Keine medizinische Beratung – bei Vorerkrankungen bitte ärztlich abklären.</p>
        </>
      )}

      <div style={{ flex: 1 }} />
      <button className="btn" disabled={!valid} onClick={next}>
        {key === 'result' ? (initial ? 'Speichern' : "Los geht's") : key === 'start' ? 'Analyse starten' : 'Weiter'}
      </button>
    </div>
  );
}
