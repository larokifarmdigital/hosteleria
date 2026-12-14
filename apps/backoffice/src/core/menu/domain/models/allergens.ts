// Los 14 alérgenos de declaración obligatoria en la UE (Reglamento 1169/2011, anexo II).
// Misma lista que `@hosteleria/utils/allergens` (las webs); `tests/allergens.test.ts` comprueba que coinciden.
export const ALLERGENS = [
  'gluten', 'crustaceans', 'eggs', 'fish', 'peanuts', 'soy', 'milk',
  'nuts', 'celery', 'mustard', 'sesame', 'sulphites', 'lupin', 'molluscs'
] as const;
export type Allergen = (typeof ALLERGENS)[number];

/** Sin repetir y en el orden oficial; `null` (sin informar) se queda igual. */
export function normalizeAllergens(codes: readonly string[] | null | undefined): Allergen[] | null {
  if (codes == null) return null;
  const set = new Set(codes);
  return ALLERGENS.filter(a => set.has(a));
}
