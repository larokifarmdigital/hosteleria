// Rutas de la carta de las mesas (tarjetas NFC y QR): `/carta` y, con varios espacios, `/<espacio>/carta`.
import { resolveActiveLocales } from '@hosteleria/i18n-utils';
import { fetchEspacioBySlug, fetchGrupoData, fetchLegalPages } from './queries';
import { isSingleSpace } from './spaceSeo';

export async function menuRoutePaths({ localized, bySpace }: { localized: boolean; bySpace: boolean }) {
  const { restaurant, espacios } = await fetchGrupoData();
  if (bySpace && isSingleSpace(espacios)) return [];
  const defaultLocale = restaurant.idiomaPorDefecto?.codigo ?? 'ca';
  const locales = localized
    ? resolveActiveLocales(defaultLocale, (restaurant.idiomasActivos ?? []).map(l => l.codigo)).filter(code => code !== defaultLocale)
    : [defaultLocale];
  const legalPages = await fetchLegalPages(restaurant._id);
  // `/carta` sin espacio enseña la del principal (va el primero).
  const slugs = espacios.map(e => e.slug?.current).filter((s): s is string => Boolean(s));
  const targets = bySpace ? slugs : slugs.slice(0, 1);
  const data = await Promise.all(targets.map(slug => fetchEspacioBySlug(slug)));
  return locales.flatMap(locale => data.map((d, i) => ({
    params: { ...(localized ? { lang: locale } : {}), ...(bySpace ? { espacio: targets[i] } : {}) },
    props: { data: d, espacios, legalPages, locale, defaultLocale, bySpace }
  })));
}
