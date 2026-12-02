// Etiquetas de las claves que guarda el backoffice (`EXTRA_SERVICES`, `PAYMENT_METHODS`).
type Labels = Record<string, Record<string, string>>;

const SERVICES: Labels = {
  es: { vegetariano: 'Opciones vegetarianas', vegano: 'Opciones veganas', sin_gluten: 'Sin gluten', menu_dia: 'Menú del día', menu_degustacion: 'Menú degustación', carta_vinos: 'Carta de vinos', terraza: 'Terraza', sala_privada: 'Sala privada', grupos: 'Grupos y eventos', bar: 'Bar y vermut', coctel: 'Coctelería', live_music: 'Música en directo', familiar: 'Para ir con niños', pet_friendly: 'Admite mascotas', accesible: 'Accesible en silla de ruedas', aparcamiento: 'Aparcamiento cerca', a_domicilio: 'Comida a domicilio' },
  ca: { vegetariano: 'Opcions vegetarianes', vegano: 'Opcions veganes', sin_gluten: 'Sense gluten', menu_dia: 'Menú del dia', menu_degustacion: 'Menú degustació', carta_vinos: 'Carta de vins', terraza: 'Terrassa', sala_privada: 'Sala privada', grupos: 'Grups i esdeveniments', bar: 'Bar i vermut', coctel: 'Cocteleria', live_music: 'Música en directe', familiar: 'Per anar amb nens', pet_friendly: 'Admet mascotes', accesible: 'Accessible amb cadira de rodes', aparcamiento: 'Aparcament a prop', a_domicilio: 'Menjar a domicili' },
  en: { vegetariano: 'Vegetarian options', vegano: 'Vegan options', sin_gluten: 'Gluten-free', menu_dia: 'Set lunch', menu_degustacion: 'Tasting menu', carta_vinos: 'Wine list', terraza: 'Terrace', sala_privada: 'Private room', grupos: 'Groups & events', bar: 'Bar & vermouth', coctel: 'Cocktails', live_music: 'Live music', familiar: 'Family friendly', pet_friendly: 'Pet friendly', accesible: 'Wheelchair accessible', aparcamiento: 'Parking nearby', a_domicilio: 'Food delivery' },
  fr: { vegetariano: 'Options végétariennes', vegano: 'Options véganes', sin_gluten: 'Sans gluten', menu_dia: 'Menu du jour', menu_degustacion: 'Menu dégustation', carta_vinos: 'Carte des vins', terraza: 'Terrasse', sala_privada: 'Salle privée', grupos: 'Groupes et événements', bar: 'Bar et vermouth', coctel: 'Cocktails', live_music: 'Musique live', familiar: 'Adapté aux enfants', pet_friendly: 'Animaux acceptés', accesible: 'Accessible en fauteuil roulant', aparcamiento: 'Parking à proximité', a_domicilio: 'Livraison à domicile' },
  it: { vegetariano: 'Opzioni vegetariane', vegano: 'Opzioni vegane', sin_gluten: 'Senza glutine', menu_dia: 'Menù del giorno', menu_degustacion: 'Menù degustazione', carta_vinos: 'Carta dei vini', terraza: 'Terrazza', sala_privada: 'Sala privata', grupos: 'Gruppi ed eventi', bar: 'Bar e vermut', coctel: 'Cocktail bar', live_music: 'Musica dal vivo', familiar: 'Adatto ai bambini', pet_friendly: 'Animali ammessi', accesible: 'Accessibile in sedia a rotelle', aparcamiento: 'Parcheggio vicino', a_domicilio: 'Consegna a domicilio' }
};

const PAYMENTS: Labels = {
  es: { cash: 'Efectivo', credit_card: 'Tarjeta de crédito', debit_card: 'Tarjeta de débito', contactless: 'Sin contacto', apple_pay: 'Apple Pay', google_pay: 'Google Pay', bizum: 'Bizum', amex: 'American Express' },
  ca: { cash: 'Efectiu', credit_card: 'Targeta de crèdit', debit_card: 'Targeta de dèbit', contactless: 'Sense contacte', apple_pay: 'Apple Pay', google_pay: 'Google Pay', bizum: 'Bizum', amex: 'American Express' },
  en: { cash: 'Cash', credit_card: 'Credit card', debit_card: 'Debit card', contactless: 'Contactless', apple_pay: 'Apple Pay', google_pay: 'Google Pay', bizum: 'Bizum', amex: 'American Express' },
  fr: { cash: 'Espèces', credit_card: 'Carte de crédit', debit_card: 'Carte de débit', contactless: 'Sans contact', apple_pay: 'Apple Pay', google_pay: 'Google Pay', bizum: 'Bizum', amex: 'American Express' },
  it: { cash: 'Contanti', credit_card: 'Carta di credito', debit_card: 'Carta di debito', contactless: 'Contactless', apple_pay: 'Apple Pay', google_pay: 'Google Pay', bizum: 'Bizum', amex: 'American Express' }
};

const pick = (labels: Labels, locale: string) => labels[locale] ?? labels.en;

export function serviceLabels(keys: string[] | undefined, locale: string): string[] {
  const l = pick(SERVICES, locale);
  return (keys ?? []).map(k => l[k]).filter((v): v is string => Boolean(v));
}

export function paymentLabels(keys: string[] | undefined, locale: string): string[] {
  const l = pick(PAYMENTS, locale);
  return (keys ?? []).map(k => l[k] ?? k);
}

/** «Unos 25 € por persona», con el número en el formato del idioma. */
export function formatAvgPrice(price: number | undefined | null, locale: string, template: string): string | null {
  if (!price || price <= 0) return null;
  const n = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(price);
  return template.replace('{price}', n);
}
