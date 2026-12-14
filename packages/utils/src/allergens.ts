// Los 14 alérgenos de declaración obligatoria en la UE (Reglamento 1169/2011, anexo II), con su nombre en cada idioma.
// El backoffice guarda los códigos en `dishes.allergens`: null = sin informar, [] = no contiene ninguno.

export const ALLERGENS = [
  'gluten', 'crustaceans', 'eggs', 'fish', 'peanuts', 'soy', 'milk',
  'nuts', 'celery', 'mustard', 'sesame', 'sulphites', 'lupin', 'molluscs'
] as const;
export type Allergen = (typeof ALLERGENS)[number];

type Names = Record<Allergen, string>;

const NAMES: Record<string, Names> = {
  es: { gluten: 'Gluten', crustaceans: 'Crustáceos', eggs: 'Huevo', fish: 'Pescado', peanuts: 'Cacahuete', soy: 'Soja', milk: 'Lácteos', nuts: 'Frutos de cáscara', celery: 'Apio', mustard: 'Mostaza', sesame: 'Sésamo', sulphites: 'Sulfitos', lupin: 'Altramuces', molluscs: 'Moluscos' },
  ca: { gluten: 'Gluten', crustaceans: 'Crustacis', eggs: 'Ou', fish: 'Peix', peanuts: 'Cacauet', soy: 'Soja', milk: 'Làctics', nuts: 'Fruits de closca', celery: 'Api', mustard: 'Mostassa', sesame: 'Sèsam', sulphites: 'Sulfits', lupin: 'Tramussos', molluscs: 'Mol·luscs' },
  en: { gluten: 'Gluten', crustaceans: 'Crustaceans', eggs: 'Egg', fish: 'Fish', peanuts: 'Peanuts', soy: 'Soy', milk: 'Milk', nuts: 'Tree nuts', celery: 'Celery', mustard: 'Mustard', sesame: 'Sesame', sulphites: 'Sulphites', lupin: 'Lupin', molluscs: 'Molluscs' },
  fr: { gluten: 'Gluten', crustaceans: 'Crustacés', eggs: 'Œuf', fish: 'Poisson', peanuts: 'Arachide', soy: 'Soja', milk: 'Lait', nuts: 'Fruits à coque', celery: 'Céleri', mustard: 'Moutarde', sesame: 'Sésame', sulphites: 'Sulfites', lupin: 'Lupin', molluscs: 'Mollusques' },
  it: { gluten: 'Glutine', crustaceans: 'Crostacei', eggs: 'Uova', fish: 'Pesce', peanuts: 'Arachidi', soy: 'Soia', milk: 'Latte', nuts: 'Frutta a guscio', celery: 'Sedano', mustard: 'Senape', sesame: 'Sesamo', sulphites: 'Solfiti', lupin: 'Lupini', molluscs: 'Molluschi' },
  de: { gluten: 'Gluten', crustaceans: 'Krebstiere', eggs: 'Ei', fish: 'Fisch', peanuts: 'Erdnüsse', soy: 'Soja', milk: 'Milch', nuts: 'Schalenfrüchte', celery: 'Sellerie', mustard: 'Senf', sesame: 'Sesam', sulphites: 'Sulfite', lupin: 'Lupinen', molluscs: 'Weichtiere' },
  pt: { gluten: 'Glúten', crustaceans: 'Crustáceos', eggs: 'Ovo', fish: 'Peixe', peanuts: 'Amendoim', soy: 'Soja', milk: 'Leite', nuts: 'Frutos de casca rija', celery: 'Aipo', mustard: 'Mostarda', sesame: 'Sésamo', sulphites: 'Sulfitos', lupin: 'Tremoço', molluscs: 'Moluscos' }
};

export const isAllergen = (code: string): code is Allergen => (ALLERGENS as readonly string[]).includes(code);

export function allergenName(code: Allergen, locale: string): string {
  return (NAMES[locale] ?? NAMES.es)[code];
}

/** Los códigos válidos, sin repetir y en el orden oficial. `null`/`undefined` = sin informar. */
export function normalizeAllergens(codes: readonly string[] | null | undefined): Allergen[] | null {
  if (codes == null) return null;
  const set = new Set(codes);
  return ALLERGENS.filter(a => set.has(a));
}
