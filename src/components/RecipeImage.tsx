import { bundledImage, useRecipePhoto } from '../lib/photos';
import type { Recipe } from '../lib/recipes';
import { PlateArt } from './PlateArt';

/** Rezeptbild: eigenes Foto > mitgeliefertes Bild > generierte Teller-Grafik */
export default function RecipeImage({ recipe }: { recipe: Recipe }) {
  const own = useRecipePhoto(recipe.id);
  const src = own ?? bundledImage(recipe.id);
  if (!src) return <PlateArt recipe={recipe} />;
  return <img src={src} alt={recipe.title} loading="lazy" decoding="async" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />;
}
