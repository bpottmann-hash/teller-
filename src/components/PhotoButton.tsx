import { useRef, useState } from 'react';
import { Camera, Loader2, Trash2 } from 'lucide-react';
import { removePhoto, savePhoto, useRecipePhoto } from '../lib/photos';
import type { Recipe } from '../lib/recipes';
import { toast } from './ui';

/** Foto aufnehmen/auswählen (iPhone bietet Kamera oder Mediathek an) bzw. entfernen. */
export default function PhotoButton({ recipe }: { recipe: Recipe }) {
  const input = useRef<HTMLInputElement>(null);
  const own = useRecipePhoto(recipe.id);
  const [busy, setBusy] = useState(false);

  return (
    <div className="photo-actions">
      <button className="photo-btn" onClick={() => input.current?.click()} disabled={busy}>
        {busy ? <Loader2 size={16} className="spin" /> : <Camera size={16} />}
        {own ? 'Foto ändern' : 'Eigenes Foto'}
      </button>
      {own && (
        <button className="photo-btn" aria-label="Foto entfernen" onClick={async () => {
          await removePhoto(recipe.id);
          toast('Foto entfernt');
        }}><Trash2 size={16} /></button>
      )}
      <input ref={input} type="file" accept="image/*" hidden onChange={async (e) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        setBusy(true);
        try { await savePhoto(recipe.id, file); toast('Foto gespeichert'); }
        catch (err) { toast(err instanceof Error ? err.message : 'Foto konnte nicht gespeichert werden'); }
        setBusy(false);
      }} />
    </div>
  );
}
