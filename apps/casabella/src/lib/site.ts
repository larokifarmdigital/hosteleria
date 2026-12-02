import { localizedPath } from '@hosteleria/i18n-utils';
import type { ContentImage, Espacio, Restaurant } from './queries';
import { img } from './content';

/** Espacios publicados con página propia. */
export function spacesOf(restaurant: Restaurant): Espacio[] {
  return (restaurant.espacios ?? []).filter(e => e.slug?.current);
}

/** Foto de la portada con varios espacios: de «Sobre nosotros» o de redes, distinta de la del principal para no repetir. */
export function homeHeroImage(restaurant: Restaurant, main: Espacio | undefined): ContentImage | undefined {
  const refOf = (image: ContentImage | undefined) => image?.asset?._ref;
  return [...(restaurant.sobreImagenes ?? []), restaurant.seoImagen]
    .find(image => image && img.url(image) && refOf(image) !== refOf(main?.heroImagen));
}

export const isMultiSpace = (restaurant: Restaurant) => spacesOf(restaurant).length > 1;

export const spaceHref = (slug: string, locale: string, defaultLocale: string) => localizedPath(`/${slug}`, locale, defaultLocale);
export const homeHref = (locale: string, defaultLocale: string) => localizedPath('/', locale, defaultLocale);
