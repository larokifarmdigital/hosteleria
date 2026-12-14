// Rutas de la carta de las mesas (tarjetas NFC y QR): `/carta` y, con varios espacios, `/<espacio>/carta`.
import { resolveActiveLocales } from '@hosteleria/i18n-utils';
import { fetchEspacioBySlug, fetchLegalPages, fetchRestaurantData } from './queries';
import { spacesOf } from './site';

export async function menuRoutePaths({ localized, bySpace }: { localized: boolean; bySpace: boolean }) {
  const { restaurant } = await fetchRestaurantData();
  const spaces = spacesOf(restaurant);
  if (bySpace && spaces.length < 2) return [];
  const defaultLocale = restaurant.idiomaPorDefecto?.codigo ?? 'es';
  const locales = localized
    ? resolveActiveLocales(defaultLocale, (restaurant.idiomasActivos ?? []).map(l => l.codigo)).filter(code => code !== defaultLocale)
    : [defaultLocale];
  const legalPages = await fetchLegalPages(restaurant._id);
  // `/carta` sin espacio enseña la del principal (va el primero).
  const targets = bySpace ? spaces : spaces.slice(0, 1);
  const data = await Promise.all(targets.map(e => fetchEspacioBySlug(e.slug!.current)));
  return locales.flatMap(locale => data.map((d, i) => ({
    params: { ...(localized ? { lang: locale } : {}), ...(bySpace ? { espacio: targets[i].slug!.current } : {}) },
    props: { data: d, legalPages, locale, defaultLocale, bySpace }
  })));
}
