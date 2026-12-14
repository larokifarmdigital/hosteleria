import { getImage } from 'astro:assets';

export interface ResponsiveImage {
  src: string;
  srcset?: string;
  sizes?: string;
  width?: number;
  height?: number;
  /** Versión diminuta (16 px) que se ve ampliada y borrosa mientras llega la foto. */
  placeholder?: string;
}

const WIDTHS = [400, 800, 1200, 1600];

/** En la vista previa (SSR por visita) las fotos van sin optimizar: hacerlo ahí sería lento. */
let photosAsIs = false;
export const servePhotosAsIs = () => { photosAsIs = true; };

/** La portada ocupa todo el ancho; la precarga usa el mismo `sizes` para pedir la misma variante. */
export const HERO_SIZES = '100vw';

/**
 * Las fotos de R2 se descargan y optimizan al compilar (WebP en varios anchos): la web las sirve
 * desde su propio dominio con caché, no desde `r2.dev` a tamaño original. Si una falla, se usa
 * la URL original para no romper la compilación.
 */
export async function responsive(url: string | undefined, sizes: string, widths: number[] = WIDTHS): Promise<ResponsiveImage | undefined> {
  if (!url) return undefined;
  if (photosAsIs || !/^https?:\/\//.test(url)) return { src: url };
  try {
    const out = await getImage({ src: url, inferSize: true, widths, sizes, format: 'webp' });
    const width = Number(out.attributes.width) || undefined;
    const height = Number(out.attributes.height) || undefined;
    return { src: out.src, srcset: out.srcSet.attribute || undefined, sizes, width, height, placeholder: await tinyOf(url, width, height) };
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

/**
 * La foto a 16 px: el navegador la amplía suavizada (borrosa) de fondo hasta que llega la buena.
 * Con las medidas ya conocidas: `inferSize` volvería a pedir la foto a R2 (y R2 corta con 429).
 */
async function tinyOf(url: string, width?: number, height?: number): Promise<string | undefined> {
  if (!width || !height) return undefined;
  try {
    return (await getImage({ src: url, width: 16, height: Math.max(1, Math.round((16 * height) / width)), format: 'webp', quality: 50 })).src;
  } catch {
    return undefined;
  }
}

/** `style` de una `<img>` con su versión diminuta de fondo mientras carga (el JPG/WebP es opaco: no se ve después). */
export const ph = (pic: { placeholder?: string } | undefined | null): string | undefined =>
  pic?.placeholder ? `background:center/cover no-repeat url(${pic.placeholder})` : undefined;
