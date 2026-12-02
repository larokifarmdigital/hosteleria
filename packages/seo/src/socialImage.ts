import { getImage } from 'astro:assets';

export interface SocialImage {
  url: string;
  width?: number;
  height?: number;
  type?: string;
}

const WIDTH = 1200;
const HEIGHT = 630;

/**
 * La imagen para redes (og:image, JSON-LD) se genera al compilar en 1200×630 y la sirve la propia
 * web, no `r2.dev`. Las redes la piden con URL absoluta. Si la descarga falla, la URL original.
 */
export async function socialImage(src: string | undefined, site: URL | string | undefined): Promise<SocialImage | undefined> {
  if (!src) return undefined;
  if (!/^https?:\/\//.test(src)) return { url: site ? new URL(src, site).href : src };
  try {
    const out = await getImage({ src, width: WIDTH, height: HEIGHT, fit: 'cover', position: 'center', format: 'jpg', quality: 82 });
    return { url: site ? new URL(out.src, site).href : out.src, width: WIDTH, height: HEIGHT, type: 'image/jpeg' };
  } catch (err) {
    console.warn('[og] sin optimizar:', src, (err as Error).message);
    return { url: src };
  }
}

type Ld = Record<string, unknown>;

/** La `image` del JSON-LD (también en objetos anidados) pasa a la versión servida por la web. */
export async function socialJsonLd(ld: Ld, site: URL | string | undefined): Promise<Ld> {
  const walk = async (value: unknown, key?: string): Promise<unknown> => {
    if (key === 'image') {
      if (typeof value === 'string') return (await socialImage(value, site))?.url ?? value;
      if (Array.isArray(value)) return Promise.all(value.map(async v => (typeof v === 'string' ? (await socialImage(v, site))?.url ?? v : walk(v))));
    }
    if (Array.isArray(value)) return Promise.all(value.map(v => walk(v)));
    if (value && typeof value === 'object') {
      const out: Ld = {};
      for (const [k, v] of Object.entries(value as Ld)) out[k] = await walk(v, k);
      return out;
    }
    return value;
  };
  return (await walk(ld)) as Ld;
}
