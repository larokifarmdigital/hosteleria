import { getImage } from 'astro:assets';

const STEPS = [320, 480, 640, 800, 1024, 1280, 1600, 2000];

/** En la vista previa (SSR por visita) las fotos van sin optimizar: hacerlo ahí sería lento. */
let photosAsIs = false;
export const servePhotosAsIs = () => { photosAsIs = true; };

export interface ResponsiveImage {
  src: string;
  srcset?: string;
  width?: number;
  height?: number;
}

/**
 * Versiones WebP de una foto de R2 hechas en la compilación y servidas por la web (con su caché),
 * en vez del original a tamaño completo. Si la descarga falla, se usa el original.
 */
export async function responsiveImage(
  src: string,
  { width, height, maxWidth = 1600 }: { width?: number; height?: number; maxWidth?: number }
): Promise<ResponsiveImage> {
  if (photosAsIs) return { src, width, height };
  try {
    const target = Math.min(width ?? maxWidth, maxWidth);
    const widths = [...STEPS.filter(w => w < target), target];
    const result = width && height
      ? await getImage({ src, width: target, height: Math.round((target * height) / width), widths, format: 'webp' })
      : await getImage({ src, inferSize: true, widths, format: 'webp' });
    return {
      src: result.src,
      srcset: result.srcSet.attribute || undefined,
      width: Number(result.attributes.width) || width,
      height: Number(result.attributes.height) || height
    };
  } catch (err) {
    console.warn('[images] sin optimizar:', src, (err as Error).message);
    return { src, width, height };
  }
}
