import { getImage } from 'astro:assets';

export interface ResponsiveImage {
  src: string;
  srcset?: string;
  sizes?: string;
  width?: number;
  height?: number;
}

const WIDTHS = [400, 800, 1200, 1600];

/** En la vista previa (SSR por visita) las fotos van sin optimizar: hacerlo ahí sería lento. */
let photosAsIs = false;
export const servePhotosAsIs = () => { photosAsIs = true; };

/** Sizes de la portada; la precarga usa los mismos para pedir la misma variante. */
export const HERO_SIZES = '(min-width: 961px) 45vw, 100vw';

/** Descarga y optimiza fotos de R2 al compilar; si falla, devuelve la URL original para no romper el build. */
export async function responsive(url: string | undefined, sizes: string, widths: number[] = WIDTHS): Promise<ResponsiveImage | undefined> {
  if (!url) return undefined;
  if (photosAsIs || !/^https?:\/\//.test(url)) return { src: url };
  try {
    const out = await getImage({ src: url, inferSize: true, widths, sizes, format: 'webp' });
    const width = Number(out.attributes.width) || undefined;
    const height = Number(out.attributes.height) || undefined;
    return { src: out.src, srcset: out.srcSet.attribute || undefined, sizes, width, height };
  } catch (err) {
    console.warn('[images] sin optimizar:', url, (err as Error).message);
    return { src: url };
  }
}

/** Una sola variante (miniaturas, logo): un ancho fijo en WebP. */
export async function fixedWidth(url: string | undefined, width: number): Promise<string | undefined> {
  if (!url) return undefined;
  if (photosAsIs || !/^https?:\/\//.test(url)) return url;
  try {
    return (await getImage({ src: url, inferSize: true, width, format: 'webp' })).src;
  } catch {
    return url;
  }
}
