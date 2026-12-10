/**
 * Bildsprache von Teller: alles ist ein Teller von oben.
 * - DayPlate: der Tagesteller auf „Heute“ – der Rand füllt sich mit Protein/Kohlenhydraten/Fett
 * - Rezeptbilder: siehe PlateArt.tsx
 * Farben kommen aus den CSS-Variablen, damit hell und dunkel passen.
 */
export const MACRO_COLOR = { protein: 'var(--protein)', carbs: 'var(--carbs)', fat: 'var(--fat)' } as const;

/**
 * Tagesteller: Rand = Kalorien heute. Die Farbe zeigt, woher sie kommen
 * (Protein, Kohlenhydrate, Fett). Über dem Ziel wird der Überschuss rot markiert.
 */
export function DayPlate({ eaten, goal, protein, carbs, fat, size = 248, children }: {
  eaten: number; goal: number; protein: number; carbs: number; fat: number; size?: number; children?: React.ReactNode;
}) {
  const R = 44, C = 2 * Math.PI * R;
  const kcalP = protein * 4, kcalC = carbs * 4, kcalF = fat * 9;
  const macroSum = kcalP + kcalC + kcalF || 1;
  const filled = Math.min(1, goal > 0 ? eaten / goal : 0);
  const parts = [
    { key: 'p', color: MACRO_COLOR.protein, len: (kcalP / macroSum) * filled * C },
    { key: 'c', color: MACRO_COLOR.carbs, len: (kcalC / macroSum) * filled * C },
    { key: 'f', color: MACRO_COLOR.fat, len: (kcalF / macroSum) * filled * C },
  ];
  let offset = 0;
  const over = eaten > goal;
  return (
    <div style={{ position: 'relative', width: size, height: size }}>
      <svg viewBox="0 0 100 100" width={size} height={size} style={{ display: 'block' }} aria-hidden="true">
        <circle cx="50.8" cy="51.6" r="48" style={{ fill: 'var(--plate-shadow)' }} />
        <circle cx="50" cy="50" r="48" style={{ fill: 'var(--plate)' }} />
        <circle cx="50" cy="50" r={R} fill="none" strokeWidth="5" style={{ stroke: 'var(--plate-rim)' }} />
        <g transform="rotate(-90 50 50)">
          {parts.map((p) => {
            const el = p.len > 0.01 ? (
              <circle key={p.key} cx="50" cy="50" r={R} fill="none" strokeWidth="5"
                strokeDasharray={`${p.len} ${C}`} strokeDashoffset={-offset} style={{ stroke: p.color, transition: 'stroke-dasharray .6s ease, stroke-dashoffset .6s ease' }} />
            ) : null;
            offset += p.len;
            return el;
          })}
        </g>
        {over && <circle cx="50" cy="50" r={R + 4.2} fill="none" strokeWidth="1.6" strokeDasharray={`${Math.min(1, (eaten - goal) / goal) * 2 * Math.PI * (R + 4.2)} 999`} transform="rotate(-90 50 50)" style={{ stroke: 'var(--danger)' }} />}
        <circle cx="50" cy="50" r="36" fill="none" strokeWidth=".8" style={{ stroke: 'var(--plate-line)' }} />
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', textAlign: 'center' }}>{children}</div>
    </div>
  );
}
