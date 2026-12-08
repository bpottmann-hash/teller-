// Ersatz für die Vorschau-Version ohne Service Worker
export function registerSW(_opts?: unknown) {
  return async (_reload?: boolean) => {};
}
