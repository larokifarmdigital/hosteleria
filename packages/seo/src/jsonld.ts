import { buildAiSummary, serviceLabel } from './summary.ts';
import { localizeBookingUrl } from '@hosteleria/utils';
import { t, stripEmphasis, type CodigoIdioma } from '@hosteleria/i18n-utils';
import type { ImageBuilder, Restaurant, DishCategory, Dish } from '@hosteleria/content-client';

const HTML_LANG_MENU: Record<string, string> = {
  es: 'es-ES',
  en: 'en',
  ca: 'ca-ES'
};

function extraerCoordsDeMapaUrl(mapaUrl: string | undefined): { lat: number; lng: number } | null {
  if (!mapaUrl) return null;
  const srcMatch = mapaUrl.match(/src=["']([^"']+)["']/i);
  const src = srcMatch ? srcMatch[1] : mapaUrl;
  const lngMatch = src.match(/!2d(-?\d+\.?\d*)/);
  const latMatch = src.match(/!3d(-?\d+\.?\d*)/);
  if (!lngMatch || !latMatch) return null;
  const lat = parseFloat(latMatch[1]);
  const lng = parseFloat(lngMatch[1]);
  if (isNaN(lat) || isNaN(lng)) return null;
  return { lat, lng };
}

const DIA_SCHEMA: Record<string, string> = {
  Su: 'Sunday',
  Mo: 'Monday',
  Tu: 'Tuesday',
  We: 'Wednesday',
  Th: 'Thursday',
  Fr: 'Friday',
  Sa: 'Saturday'
};

const PAGO_SCHEMA: Record<string, string> = {
  cash: 'Cash',
  credit_card: 'Credit Card',
  debit_card: 'Debit Card',
  contactless: 'Contactless',
  apple_pay: 'Apple Pay',
  google_pay: 'Google Pay',
  bizum: 'Bizum',
  amex: 'American Express'
};

export type BuildRestaurantJsonLdOpts = {
  restaurant: Restaurant;
  locale: CodigoIdioma;
  defaultLocale: CodigoIdioma;
  canonical: string;
  img: ImageBuilder;
  servesCuisine?: string[];
  /** Si se pasa, añade `hasMenu: { @id: menuId }` al Restaurant, linkeando
   *  con el JSON-LD Menu que se emite por separado. */
  menuId?: string;
};

/**
 * JSON-LD `Restaurant` (schema.org). Solo incluye campos con valor.
 */
export function buildRestaurantJsonLd(opts: BuildRestaurantJsonLdOpts) {
  const { restaurant, locale, defaultLocale, canonical, img, servesCuisine, menuId } = opts;
  const dir = restaurant.direccion ?? {};
  const contacto = restaurant.contacto ?? {};
  const logoUrl = img.url(restaurant.logo);
  const heroImageUrl = img.url(restaurant.heroImagen);
  const seoImageUrl = img.url(restaurant.seoImagen);
  const images = [heroImageUrl, seoImageUrl].filter((u): u is string => Boolean(u));

  const openingHours = (restaurant.horariosSemana ?? []).flatMap((dia) => {
    const dayName = DIA_SCHEMA[dia.dia];
    if (!dayName || !dia.turnos?.length) return [];
    return dia.turnos.map((tu) => ({
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: dayName,
      opens: tu.apertura,
      closes: tu.cierre === '24:00' ? '23:59' : tu.cierre
    }));
  });

  const paymentAccepted = (restaurant.formasPago ?? [])
    .map((p) => PAGO_SCHEMA[p])
    .filter(Boolean)
    .join(', ');

  const sameAs = restaurant.mostrarRedes
    ? [restaurant.redes?.instagram, restaurant.redes?.facebook, restaurant.redes?.tiktok].filter(
        Boolean
      )
    : [];

  const description = buildAiSummary(restaurant, locale, defaultLocale) || undefined;

  const reservasUrl = contacto.reservasUrl?.trim();
  const bookingUrl = restaurant.aceptaReservas !== false && reservasUrl ? localizeBookingUrl(reservasUrl, locale) : undefined;

  const priceFromMedio = restaurant.precioMedio
    ? '€'.repeat(Math.max(1, Math.min(4, Math.ceil(restaurant.precioMedio / 20))))
    : undefined;

  return {
    '@context': 'https://schema.org',
    '@type': 'Restaurant',
    '@id': `${canonical}#restaurant`,
    name: restaurant.nombre,
    ...(description && { description }),
    url: canonical,
    ...(logoUrl && { logo: logoUrl }),
    ...(images.length && { image: images }),
    ...(priceFromMedio && { priceRange: priceFromMedio }),
    ...(servesCuisine?.length && { servesCuisine }),
    ...(restaurant.aceptaReservas != null && {
      acceptsReservations: restaurant.aceptaReservas
    }),
    ...(paymentAccepted && { paymentAccepted }),
    smokingAllowed: false,
    address: {
      '@type': 'PostalAddress',
      ...(dir.calle && { streetAddress: dir.calle }),
      ...(dir.ciudad && { addressLocality: dir.ciudad }),
      ...(dir.provincia && { addressRegion: dir.provincia }),
      ...(dir.codigoPostal && { postalCode: dir.codigoPostal }),
      ...(dir.pais && { addressCountry: dir.pais })
    },
    ...((() => {
      const geo = extraerCoordsDeMapaUrl(restaurant.mapaUrl);
      return geo
        ? {
            geo: {
              '@type': 'GeoCoordinates',
              latitude: geo.lat,
              longitude: geo.lng
            }
          }
        : {};
    })()),
    ...(contacto.telefono && { telephone: contacto.telefono }),
    ...(contacto.email && { email: contacto.email }),
    ...(openingHours.length && { openingHoursSpecification: openingHours }),
    ...(sameAs.length && { sameAs }),
    ...(restaurant.mapaUrl && { hasMap: restaurant.mapaUrl }),
    ...(menuId && { hasMenu: { '@id': menuId } }),
    ...(bookingUrl && {
      potentialAction: {
        '@type': 'ReserveAction',
        target: { '@type': 'EntryPoint', urlTemplate: bookingUrl, inLanguage: locale },
        result: { '@type': 'FoodEstablishmentReservation', name: restaurant.nombre }
      }
    }),
    ...(restaurant.serviciosExtras?.length && {
      amenityFeature: restaurant.serviciosExtras.map((s) => ({
        '@type': 'LocationFeatureSpecification',
        name: serviceLabel(s, locale),
        value: true
      }))
    })
  };
}

export type BuildMenuJsonLdOpts = {
  dishCategories: DishCategory[];
  dishes: Dish[];
  restaurantName: string;
  /** URL canónica de la página; se usa para construir `@id` de Menu y linkear con Restaurant. */
  canonical: string;
  locale: CodigoIdioma;
  defaultLocale: CodigoIdioma;
  /** Código ISO 4217 de moneda. Default EUR. */
  currency?: string;
  /** Etiqueta opcional para el nombre del menú ("Carta breve", "Menú temporada", …). */
  label?: string;
};

/**
 * JSON-LD `Menu` (schema.org). Genera secciones y items desde los platos
 * activos. Google puede mostrar la carta expandida como rich
 * result bajo el resultado orgánico. `null` si no hay platos con nombre.
 */
export function buildMenuJsonLd(opts: BuildMenuJsonLdOpts) {
  const {
    dishCategories,
    dishes,
    restaurantName,
    canonical,
    locale,
    defaultLocale,
    currency = 'EUR',
    label
  } = opts;

  const sections = dishCategories
    .map((cat) => {
      const catName = t(cat.nombre, locale, defaultLocale);
      if (!catName) return null;

      const items = dishes
        .filter((d) => d.categoria?._id === cat._id)
        .map((d) => {
          const name = t(d.nombre, locale, defaultLocale);
          if (!name) return null;
          const description = t(d.nota, locale, defaultLocale);
          const item: Record<string, unknown> = {
            '@type': 'MenuItem',
            name
          };
          if (description) item.description = description;
          if (d.precio != null) {
            item.offers = {
              '@type': 'Offer',
              price: d.precio.toFixed(2),
              priceCurrency: currency
            };
          }
          return item;
        })
        .filter((it): it is Record<string, unknown> => Boolean(it));

      if (!items.length) return null;

      return {
        '@type': 'MenuSection',
        name: catName,
        hasMenuItem: items
      };
    })
    .filter((s): s is { '@type': string; name: string; hasMenuItem: unknown[] } => Boolean(s));

  if (!sections.length) return null;

  return {
    '@context': 'https://schema.org',
    '@type': 'Menu',
    '@id': `${canonical}#menu`,
    name: label ?? `Carta — ${restaurantName}`,
    inLanguage: HTML_LANG_MENU[locale] ?? locale,
    hasMenuSection: sections
  };
}

/**
 * FAQPage JSON-LD.
 */
export function buildFaqJsonLd(
  faq: Restaurant['faq'],
  locale: CodigoIdioma,
  defaultLocale: CodigoIdioma
) {
  if (!faq?.length) return null;
  const entries = faq
    .map((item) => {
      const pregunta = stripEmphasis(t(item.pregunta, locale, defaultLocale));
      const respuesta = stripEmphasis(t(item.respuesta, locale, defaultLocale));
      if (!pregunta || !respuesta) return null;
      return {
        '@type': 'Question',
        name: pregunta,
        acceptedAnswer: {
          '@type': 'Answer',
          text: respuesta
        }
      };
    })
    .filter(Boolean);
  if (!entries.length) return null;
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: entries
  };
}
