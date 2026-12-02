import type { MediaAsset } from '@hosteleria/api-client';

/** Restaurante al que pertenecen las fotos y los idiomas en los que hay que describirlas. */
export interface MediaScope {
  restaurantSlug: string;
  locales: string[];
  defaultLocale: string;
  localeNames: Record<string, string>;
  activeLocale?: string;
}

/** Idiomas en los que la foto aún no tiene descripción. */
export function missingAltLocales(asset: MediaAsset, locales: string[]): string[] {
  return locales.filter(code => !asset.altText?.[code]?.trim());
}

/** Cómo nombrar la foto en la interfaz: su descripción si la tiene, y si no el nombre del archivo. */
export function mediaLabel(asset: MediaAsset, defaultLocale: string): string {
  return asset.altText?.[defaultLocale]?.trim() || asset.name;
}

export const isVideoAsset = (asset: Pick<MediaAsset, 'mimeType'>) => asset.mimeType.startsWith('video/');

export function thumbnailUrl(asset: Pick<MediaAsset, 'mimeType' | 'publicUrl' | 'posterUrl'>): string {
  return isVideoAsset(asset) ? asset.posterUrl ?? asset.publicUrl : asset.publicUrl;
}

export function altFor(asset: Pick<MediaAsset, 'altText'>, scope: MediaScope): { text: string; missingIn?: string } {
  const locale = scope.activeLocale ?? scope.defaultLocale;
  const own = asset.altText?.[locale]?.trim();
  if (own) return { text: own };
  const fallback = asset.altText?.[scope.defaultLocale]?.trim() ?? '';
  return { text: fallback, missingIn: locale === scope.defaultLocale ? undefined : scope.localeNames[locale] ?? locale.toUpperCase() };
}
