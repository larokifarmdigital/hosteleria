import { paymentLabels } from './business';
import { t, localizedPath, stripEmphasis } from '@hosteleria/i18n-utils';
import { buildFaqJsonLd, buildMenuJsonLd, geoFromMapUrl } from '@hosteleria/seo';
import type { EspacioData, Espacio, Restaurant, GrupoData } from './queries';
import { img } from './content';
import { bookingUrlFor } from './booking';
import { spaceTypeLabel } from './copy';

/** Con un solo espacio en la web, todo vive en la portada: no hay páginas por espacio. */
export const isSingleSpace = (espacios: Espacio[]) => espacios.length === 1;

const DIA_SCHEMA: Record<string, string> = {
  Su: 'Sunday', Mo: 'Monday', Tu: 'Tuesday', We: 'Wednesday', Th: 'Thursday', Fr: 'Friday', Sa: 'Saturday'
};

const TYPE_MAP: Record<string, string> = {
  restaurant: 'Restaurant',
  coctel: 'BarOrPub',
  club: 'NightClub',
  cafe: 'CafeOrCoffeeShop',
  terraza: 'Restaurant',
  live_music: 'NightClub',
  otro: 'LocalBusiness'
};

interface Options {
  siteUrl: string;
  /** Ruta sin idioma: `/<slug>` en una página de espacio, `/` con un solo espacio. */
  path: string;
  locale: string;
  defaultLocale: string;
  single: boolean;
}

type HoursDay = { dia: string; turnos?: { apertura: string; cierre: string }[] };

function openingHoursOf(days: HoursDay[] | undefined) {
  return (days ?? []).flatMap(d => {
    const dayName = DIA_SCHEMA[d.dia];
    if (!dayName || !d.turnos?.length) return [];
    return d.turnos.map(tu => ({
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: dayName,
      opens: tu.apertura,
      closes: tu.cierre === '24:00' ? '23:59' : tu.cierre
    }));
  });
}

const priceRangeOf = (restaurant: Restaurant) =>
  restaurant.precioMedio ? '€'.repeat(Math.max(1, Math.min(4, Math.ceil(restaurant.precioMedio / 20)))) : undefined;

function geoOf(restaurant: Restaurant) {
  const point = geoFromMapUrl(restaurant.mapaUrl);
  return point ? { geo: { '@type': 'GeoCoordinates', ...point } } : {};
}

function addressOf(restaurant: Restaurant) {
  const dir = restaurant.direccion ?? {};
  return {
    '@type': 'PostalAddress',
    ...(dir.calle && { streetAddress: dir.calle }),
    ...(dir.ciudad && { addressLocality: dir.ciudad }),
    ...(dir.provincia && { addressRegion: dir.provincia }),
    ...(dir.codigoPostal && { postalCode: dir.codigoPostal }),
    ...(dir.pais && { addressCountry: dir.pais })
  };
}

function reservationsOf(restaurant: Restaurant, locale: string) {
  const url = bookingUrlFor(restaurant, locale);
  if (url) return { acceptsReservations: true, potentialAction: { '@type': 'ReserveAction', target: url } };
  return restaurant.aceptaReservas != null ? { acceptsReservations: restaurant.aceptaReservas } : {};
}

const sameAsOf = (restaurant: Restaurant) => restaurant.mostrarRedes
  ? [restaurant.redes?.instagram, restaurant.redes?.facebook, restaurant.redes?.tiktok].filter(Boolean)
  : [];

/** Dónde está, para el título: el nombre de la calle o plaza sin el número (o el barrio). */
function placeOf(restaurant: Restaurant): string {
  const dir = restaurant.direccion ?? {};
  const street = dir.calle?.split(',')[0]?.replace(/\s+\d[\d\s\-–]*$/, '').trim();
  return [street || dir.barrio, dir.ciudad].filter(Boolean).join(', ');
}

/** Título, descripción, imagen y JSON-LD de la página de un espacio (o de la portada, con uno solo). */
export function spacePageSeo(data: EspacioData, { siteUrl, path, locale, defaultLocale, single }: Options) {
  const { restaurant, espacio } = data;
  const tt = (v: Parameters<typeof t>[0]) => t(v, locale, defaultLocale);
  const canonical = `${siteUrl}${localizedPath(path, locale, defaultLocale)}`;
  const dir = restaurant.direccion ?? {};
  const ciudad = dir.ciudad ?? '';

  const type = spaceTypeLabel(espacio.tipo, locale);
  const place = placeOf(restaurant);
  const title = single
    ? tt(restaurant.seoTitulo) || restaurant.nombre
    : [espacio.nombre, [type, place].filter(Boolean).join(' · ')].filter(Boolean).join(' — ') || `${espacio.nombre} · ${restaurant.nombre}${ciudad ? ` — ${ciudad}` : ''}`;
  const description = single
    ? tt(restaurant.seoDescripcion) || tt(espacio.manifiestoTexto) || tt(espacio.heroNota) || ''
    : tt(espacio.manifiestoTexto) || tt(espacio.heroNota) || tt(restaurant.seoDescripcion) || '';
  const ogSource = single
    ? (img.url(restaurant.seoImagen) ? restaurant.seoImagen : espacio.heroImagen)
    : (img.url(espacio.heroImagen) ? espacio.heroImagen : restaurant.seoImagen);
  const ogImage = img.url(ogSource);
  const ogImageAlt = tt((ogSource as { alt?: Parameters<typeof t>[0] } | undefined)?.alt);

  const openingHours = openingHoursOf(espacio.horariosSemana);
  const contacto = restaurant.contacto ?? {};
  const sameAs = sameAsOf(restaurant);
  const priceRange = priceRangeOf(restaurant);
  const homeUrl = `${siteUrl}${localizedPath('/', locale, defaultLocale)}`;

  const menu = buildMenuJsonLd({
    dishCategories: [...data.dishCategories, ...(data.drinkCategories as unknown as typeof data.dishCategories)],
    dishes: [...data.dishes, ...(data.drinks as unknown as typeof data.dishes)],
    restaurantName: single ? restaurant.nombre : `${restaurant.nombre} ${espacio.nombre}`,
    canonical,
    locale,
    defaultLocale
  });

  const business = {
    '@context': 'https://schema.org',
    '@type': TYPE_MAP[espacio.tipo ?? 'otro'] ?? 'LocalBusiness',
    '@id': `${canonical}#place`,
    name: single ? restaurant.nombre : `${restaurant.nombre} ${espacio.nombre}`,
    description,
    url: canonical,
    ...(ogImage && { image: ogImage }),
    ...(priceRange && (espacio.tipo === 'restaurant' || espacio.tipo === 'cafe') && { priceRange }),
    ...reservationsOf(restaurant, locale),
    ...(menu && { hasMenu: { '@id': `${canonical}#menu` } }),
    ...(data.dishes.length > 0 && { servesCuisine: ['Mediterránea', 'Catalana', 'Tapas'] }),
    address: addressOf(restaurant),
    ...geoOf(restaurant),
    ...(contacto.telefono && { telephone: contacto.telefono }),
    ...(contacto.email && { email: contacto.email }),
    ...(openingHours.length && { openingHoursSpecification: openingHours }),
    ...(sameAs.length && { sameAs }),
    ...(restaurant.formasPago?.length && { paymentAccepted: paymentLabels(restaurant.formasPago, 'en').join(', ') }),
    ...(restaurant.mapaUrl && { hasMap: restaurant.mapaUrl }),
    ...(!single && {
      parentOrganization: {
        '@type': 'Organization',
        name: restaurant.nombre,
        url: homeUrl
      }
    })
  };

  const breadcrumbs = single ? null : {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: restaurant.nombre, item: homeUrl },
      { '@type': 'ListItem', position: 2, name: espacio.nombre, item: canonical }
    ]
  };

  return {
    canonical,
    title: stripEmphasis(title),
    description: stripEmphasis(description),
    ogImage,
    ogImageAlt,
    jsonLd: [business, menu, breadcrumbs, buildFaqJsonLd(restaurant.faq, locale, defaultLocale)].filter(Boolean)
  };
}

/** JSON-LD de la portada con varios espacios: el local con su horario (el del principal), sus espacios y la carta del principal. */
export function homeJsonLd(data: GrupoData, { siteUrl, locale, defaultLocale, description, image }: {
  siteUrl: string; locale: string; defaultLocale: string; description: string; image?: string;
}) {
  const { restaurant, espacios } = data;
  const canonical = `${siteUrl}${localizedPath('/', locale, defaultLocale)}`;
  const contacto = restaurant.contacto ?? {};
  const sameAs = sameAsOf(restaurant);
  const priceRange = priceRangeOf(restaurant);
  const main = espacios[0];
  const urlOf = (slug: string) => `${siteUrl}${localizedPath(`/${slug}`, locale, defaultLocale)}`;
  const openingHours = openingHoursOf(main?.horariosSemana);

  const departments = espacios.map(esp => {
    const url = urlOf(esp.slug?.current ?? '');
    const hours = openingHoursOf(esp.horariosSemana);
    return {
      '@type': TYPE_MAP[esp.tipo ?? 'otro'] ?? 'LocalBusiness',
      '@id': `${url}#place`,
      name: `${restaurant.nombre} ${esp.nombre}`,
      url,
      ...(img.url(esp.heroImagen) && { image: img.url(esp.heroImagen) }),
      ...(hours.length && { openingHoursSpecification: hours })
    };
  });

  return {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    '@id': `${canonical}#group`,
    name: restaurant.nombre,
    description: stripEmphasis(description),
    url: canonical,
    ...(image && { image }),
    address: addressOf(restaurant),
    ...geoOf(restaurant),
    ...(contacto.telefono && { telephone: contacto.telefono }),
    ...(contacto.email && { email: contacto.email }),
    ...(priceRange && { priceRange }),
    ...(openingHours.length && { openingHoursSpecification: openingHours }),
    ...(sameAs.length && { sameAs }),
    ...(restaurant.formasPago?.length && { paymentAccepted: paymentLabels(restaurant.formasPago, 'en').join(', ') }),
    ...(restaurant.mapaUrl && { hasMap: restaurant.mapaUrl }),
    ...(main?.slug?.current && { hasMenu: { '@id': `${urlOf(main.slug.current)}#menu` } }),
    department: departments,
    ...reservationsOf(restaurant, locale)
  };
}
