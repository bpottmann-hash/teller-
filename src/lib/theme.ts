import { useMemo, useSyncExternalStore } from 'react';
import { getState, subscribe } from './store';
import type { ThemePref } from './types';

/**
 * Hell/Dunkel. Gewählt wird im Profil („Wie das iPhone“, „Hell“, „Dunkel“).
 * Das Inline-Skript in index.html setzt das Thema schon vor dem ersten Bild
 * (aus `teller:theme`), damit nichts aufblitzt. Die Statusleiste färbt iOS
 * automatisch passend zur Seite ein (siehe index.html).
 */
export const THEME_BG = { light: '#E9ECE6', dark: '#141A17' } as const;
export type Theme = keyof typeof THEME_BG;

const mq = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

export function resolveTheme(pref: ThemePref): Theme {
  if (pref === 'hell') return 'light';
  if (pref === 'dunkel') return 'dark';
  return mq?.matches ? 'dark' : 'light';
}

let current: Theme = (typeof document !== 'undefined' && document.documentElement.dataset.theme === 'dark') ? 'dark' : 'light';
const subs = new Set<() => void>();

export function applyTheme(pref: ThemePref) {
  const t = resolveTheme(pref);
  const root = document.documentElement;
  if (root.dataset.theme !== t) root.dataset.theme = t;
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', THEME_BG[t]));
  try { localStorage.setItem('teller:theme', pref); } catch { /* egal */ }
  if (t !== current) {
    current = t;
    subs.forEach((s) => s());
  }
}

export function initTheme() {
  let last: ThemePref | undefined;
  const sync = () => {
    const pref = getState().settings.theme ?? 'system';
    if (pref !== last) { last = pref; applyTheme(pref); }
  };
  sync();
  subscribe(sync);
  mq?.addEventListener?.('change', () => applyTheme(getState().settings.theme ?? 'system'));
}

export const useResolvedTheme = () =>
  useSyncExternalStore((l) => { subs.add(l); return () => subs.delete(l); }, () => current);

/** Farben aus den CSS-Variablen – für Diagramme, deren SVG-Attribute kein var() verstehen. */
export function useThemeColors() {
  const theme = useResolvedTheme();
  return useMemo(() => {
    const cs = getComputedStyle(document.documentElement);
    const v = (name: string) => cs.getPropertyValue(name).trim();
    return {
      theme,
      brand: v('--brand'),
      ink: v('--ink'),
      muted: v('--muted'),
      line: v('--line'),
      surface: v('--surface'),
      surface2: v('--surface-2'),
    };
  }, [theme]);
}
