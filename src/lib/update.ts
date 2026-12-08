import { useSyncExternalStore } from 'react';
import { registerSW } from 'virtual:pwa-register';

/**
 * App-Updates: statt automatisch neu zu laden (könnte eine Eingabe unterbrechen)
 * zeigen wir einen Hinweis, und der Nutzer lädt neu, wann es passt.
 */
let needRefresh = false;
const subs = new Set<() => void>();
const updateSW = registerSW({
  immediate: true,
  onNeedRefresh() { needRefresh = true; subs.forEach((s) => s()); },
  onRegisteredSW(_url: string, reg: ServiceWorkerRegistration | undefined) {
    // stündlich nach Updates schauen, solange die App offen ist
    if (reg) setInterval(() => reg.update().catch(() => {}), 60 * 60 * 1000);
  },
});

export const applyUpdate = () => updateSW(true);
export const useNeedRefresh = () => useSyncExternalStore((l) => { subs.add(l); return () => subs.delete(l); }, () => needRefresh);
