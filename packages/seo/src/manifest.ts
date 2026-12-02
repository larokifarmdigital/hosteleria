import type { APIRoute } from 'astro';
import type { ImageBuilder, RestaurantData } from '@hosteleria/content-client';
import { t } from '@hosteleria/i18n-utils';

export type CreateManifestOpts = {
  fetchRestaurantData: () => Promise<RestaurantData>;
  img: ImageBuilder;
  /** Color de fondo del splash PWA (fallback: '#f5f1e8'). */
  backgroundColor?: string;
  /** Color del tema PWA (color hex de la marca — mismo tono del CSS accent). */
  themeColor?: string;
  /** Con `createBrandIconRoute` apunta a sus PNG; sin él, usa la imagen del backoffice tal cual. */
  generatedIcons?: boolean;
};

/**
 * Manifest PWA generado desde los datos del restaurante.
 * Si el iconoApp aún no está subido, usa placeholders en /public.
 */
export function createManifestGET({
  fetchRestaurantData,
  img,
  backgroundColor = '#f5f1e8',
  themeColor,
  generatedIcons = false
}: CreateManifestOpts): APIRoute {
  return async () => {
    const { restaurant } = await fetchRestaurantData();
    const iconoApp = restaurant.iconoApp;
    const theme = themeColor ?? '#d2622a';
    const shortName = restaurant.nombre.split(' ').pop() ?? restaurant.nombre;
    const lang = restaurant.idiomaPorDefecto?.codigo ?? 'es';

    const icons = iconoApp && generatedIcons
      ? [
          { src: '/brand/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/brand/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/brand/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      : iconoApp
      ? [
          {
            src: img.pngSquare(iconoApp, 192)!,
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: img.pngSquare(iconoApp, 512)!,
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: img.pngSquare(iconoApp, 512)!,
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable'
          }
        ]
      : [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ];

    const manifest = {
      name: restaurant.nombre,
      short_name: shortName,
      description: t(restaurant.seoDescripcion, lang, lang) || restaurant.nombre,
      start_url: '/',
      scope: '/',
      display: 'standalone',
      orientation: 'portrait',
      lang,
      background_color: backgroundColor,
      theme_color: theme,
      icons
    };

    return new Response(JSON.stringify(manifest, null, 2), {
      headers: { 'content-type': 'application/manifest+json; charset=utf-8' }
    });
  };
}
