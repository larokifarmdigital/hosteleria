import { t, stripEmphasis } from '@hosteleria/i18n-utils';
import type { Restaurant } from '@hosteleria/content-client';

/** Resumen para IA (llms.txt, JSON-LD) calculado del contenido publicado. */

type Lang = 'es' | 'ca' | 'en';

const L = {
  es: {
    at: 'está en', spaces: (n: number, list: string) => `Tiene ${n} espacios: ${list}.`,
    services: 'Servicios', price: (p: number) => `Precio medio: unos ${p} € por persona.`,
    bookLink: 'Acepta reservas en línea.', bookForm: 'Acepta reservas desde su web.',
    noBook: (tel: string) => `No hace reservas${tel ? `; para dudas o grupos, teléfono ${tel}` : ''}.`,
    tel: (tel: string) => `Teléfono: ${tel}.`, langs: 'Web en'
  },
  ca: {
    at: 'és a', spaces: (n: number, list: string) => `Té ${n} espais: ${list}.`,
    services: 'Serveis', price: (p: number) => `Preu mitjà: uns ${p} € per persona.`,
    bookLink: 'Accepta reserves en línia.', bookForm: 'Accepta reserves des del seu web.',
    noBook: (tel: string) => `No fa reserves${tel ? `; per a dubtes o grups, telèfon ${tel}` : ''}.`,
    tel: (tel: string) => `Telèfon: ${tel}.`, langs: 'Web en'
  },
  en: {
    at: 'is at', spaces: (n: number, list: string) => `It has ${n} spaces: ${list}.`,
    services: 'Services', price: (p: number) => `Average price: about €${p} per person.`,
    bookLink: 'Takes online bookings.', bookForm: 'Takes bookings through its website.',
    noBook: (tel: string) => `No reservations${tel ? `; for questions or groups, call ${tel}` : ''}.`,
    tel: (tel: string) => `Phone: ${tel}.`, langs: 'Website in'
  }
} satisfies Record<Lang, unknown>;

const SERVICE: Record<string, Record<Lang, string>> = {
  terraza: { es: 'terraza', ca: 'terrassa', en: 'terrace' },
  grupos: { es: 'grupos y eventos', ca: 'grups i esdeveniments', en: 'groups and events' },
  sala_privada: { es: 'sala privada', ca: 'sala privada', en: 'private room' },
  vegetariano: { es: 'opciones vegetarianas', ca: 'opcions vegetarianes', en: 'vegetarian options' },
  vegano: { es: 'opciones veganas', ca: 'opcions veganes', en: 'vegan options' },
  sin_gluten: { es: 'opciones sin gluten', ca: 'opcions sense gluten', en: 'gluten-free options' },
  menu_dia: { es: 'menú del día', ca: 'menú del dia', en: 'set lunch menu' },
  menu_degustacion: { es: 'menú degustación', ca: 'menú degustació', en: 'tasting menu' },
  carta_vinos: { es: 'carta de vinos', ca: 'carta de vins', en: 'wine list' },
  bar: { es: 'bar', ca: 'bar', en: 'bar' },
  coctel: { es: 'coctelería', ca: 'cocteleria', en: 'cocktails' },
  live_music: { es: 'música en directo', ca: 'música en directe', en: 'live music' },
  familiar: { es: 'ambiente familiar', ca: 'ambient familiar', en: 'family friendly' },
  pet_friendly: { es: 'se admiten mascotas', ca: 's’admeten mascotes', en: 'pet friendly' },
  accesible: { es: 'accesible en silla de ruedas', ca: 'accessible en cadira de rodes', en: 'wheelchair accessible' },
  aparcamiento: { es: 'aparcamiento cerca', ca: 'aparcament a prop', en: 'parking nearby' },
  a_domicilio: { es: 'comida a domicilio', ca: 'menjar a domicili', en: 'food delivery' }
};

export function serviceLabel(key: string, locale: string): string {
  const lang: Lang = locale === 'ca' || locale === 'en' ? locale : 'es';
  return SERVICE[key]?.[lang] ?? key.replace(/_/g, ' ');
}

export function buildAiSummary(restaurant: Restaurant, locale: string, defaultLocale: string): string {
  const lang: Lang = locale === 'ca' || locale === 'en' ? locale : 'es';
  const tx = L[lang];
  const dir = restaurant.direccion ?? {};
  const tel = restaurant.contacto?.telefono ?? restaurant.contacto?.whatsapp ?? '';
  const lead = stripEmphasis(t(restaurant.seoDescripcion, locale, defaultLocale));
  const where = [dir.calle, dir.barrio, dir.ciudad].filter(Boolean).join(', ');
  const spaces = (restaurant.espacios ?? []).map(e => e.nombre).filter(Boolean);
  const services = (restaurant.serviciosExtras ?? []).map(s => SERVICE[s]?.[lang] ?? s);
  const langs = (restaurant.idiomasActivos ?? []).map(l => l.nombre || l.codigo);
  const booking = restaurant.aceptaReservas === false
    ? tx.noBook(tel)
    : restaurant.contacto?.reservasUrl ? tx.bookLink : restaurant.contacto?.email ? tx.bookForm : tel ? tx.tel(tel) : '';

  return [
    lead,
    where && `${restaurant.nombre} ${tx.at} ${where}.`,
    spaces.length > 1 && tx.spaces(spaces.length, spaces.join(', ')),
    services.length > 0 && `${tx.services}: ${services.join(', ')}.`,
    restaurant.precioMedio != null && tx.price(restaurant.precioMedio),
    booking,
    langs.length > 1 && `${tx.langs} ${langs.join(', ')}.`
  ].filter(Boolean).join(' ');
}
