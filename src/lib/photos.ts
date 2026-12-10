import { useEffect, useState } from 'react';
import { del, get, set } from 'idb-keyval';
import { actions, useAppState } from './store';
import { currentSession, getSupabase, useSync } from './sync';

/**
 * Rezeptfotos.
 * Reihenfolge der Bildquellen: eigenes Foto > mitgeliefertes Bild (src/assets/recipes/<id>.jpg) > Teller-Grafik.
 * Eigene Fotos: verkleinert (max. 1200 px, JPEG) in IndexedDB auf dem Gerät;
 * mit Konto zusätzlich im privaten Supabase-Bucket „recipe-photos“ unter <user-id>/<rezept-id>.jpg.
 * Im synchronisierten Zustand steht nur, dass/wann es ein Foto gibt (recipePhotos).
 */
const BUCKET = 'recipe-photos';
const key = (id: string) => `photo:${id}`;

// Mitgelieferte Bilder (z. B. KI-Bilder) – werden beim Build automatisch gefunden
const bundled = import.meta.glob('../assets/recipes/*.{jpg,jpeg,webp,png}', { eager: true, import: 'default', query: '?url' }) as Record<string, string>;
const BUNDLED: Record<string, string> = Object.fromEntries(
  Object.entries(bundled).map(([path, url]) => [path.split('/').pop()!.replace(/\.(jpe?g|webp|png)$/, ''), url]),
);
export const bundledImage = (id: string) => BUNDLED[id];

/** Bild verkleinern und als JPEG neu kodieren (iPhone-Fotos sind sonst 3–5 MB). */
export async function compress(file: File, max = 1200, quality = 0.82): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Bild konnte nicht verarbeitet werden'))), 'image/jpeg', quality));
}

const userId = () => currentSession()?.user.id;

export async function savePhoto(recipeId: string, file: File) {
  const blob = await compress(file);
  await set(key(recipeId), blob);
  actions.setRecipePhoto(recipeId, true);
  bump(recipeId);
  const uid = userId();
  const sb = uid ? await getSupabase() : null;
  if (sb && uid) {
    const { error } = await sb.storage.from(BUCKET).upload(`${uid}/${recipeId}.jpg`, blob, { upsert: true, contentType: 'image/jpeg' });
    if (error) throw new Error(`Foto gespeichert, aber nicht hochgeladen: ${error.message}`);
  }
}

export async function removePhoto(recipeId: string) {
  await del(key(recipeId));
  actions.setRecipePhoto(recipeId, false);
  bump(recipeId);
  const uid = userId();
  const sb = uid ? await getSupabase() : null;
  if (sb && uid) await sb.storage.from(BUCKET).remove([`${uid}/${recipeId}.jpg`]);
}

// kleine Benachrichtigung, damit alle Anzeigen eines Rezepts neu laden
const versions = new Map<string, number>();
const listeners = new Set<() => void>();
function bump(id: string) { versions.set(id, (versions.get(id) ?? 0) + 1); listeners.forEach((l) => l()); }

/** URL des eigenen Fotos (lädt bei Bedarf vom Server nach), sonst null. */
export function useRecipePhoto(recipeId: string): string | null {
  const { recipePhotos } = useAppState();
  const { session } = useSync();
  const has = (recipePhotos[recipeId] ?? 0) > 0;
  const [url, setUrl] = useState<string | null>(null);
  const [v, setV] = useState(0);

  useEffect(() => {
    const l = () => setV((x) => x + 1);
    listeners.add(l);
    return () => { listeners.delete(l); };
  }, []);

  useEffect(() => {
    let objectUrl: string | null = null;
    let cancelled = false;
    (async () => {
      if (!has) { setUrl(null); return; }
      let blob = (await get(key(recipeId))) as Blob | undefined;
      if (!blob && session) {
        const sb = await getSupabase();
        const { data } = (await sb?.storage.from(BUCKET).download(`${session.user.id}/${recipeId}.jpg`)) ?? { data: null };
        if (data) { blob = data; await set(key(recipeId), data); }
      }
      if (cancelled || !blob) return;
      objectUrl = URL.createObjectURL(blob);
      setUrl(objectUrl);
    })().catch(() => {});
    return () => { cancelled = true; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [recipeId, has, session, v]);

  return url;
}
