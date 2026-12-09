import type { APIRoute, GetStaticPaths } from 'astro';
import sharp from 'sharp';
import type { ContentImage, ImageBuilder, Restaurant, RestaurantData } from '@hosteleria/content-client';

// Solo reduce a cada tamaño: el fondo lo genera el backoffice. `logo` = original (cabecera,
// «any»); `favicon`/`iconoApp` = con fondo si era transparente (pestaña, iPhone, «maskable»).
type Source = 'logo' | 'app';

export const BRAND_ICONS = {
  'icon-32': { size: 32, from: 'app' },
  /** Google solo acepta en los resultados iconos de 48 px o múltiplos: con 32 cogía otro del dominio. */
  'icon-48': { size: 48, from: 'app' },
  /** Logo de la cabecera (se ve a ~32 px; 96 cubre pantallas de 3x). */
  'icon-96': { size: 96, from: 'logo' },
  'icon-180': { size: 180, from: 'app' },
  'icon-192': { size: 192, from: 'logo' },
  'icon-512': { size: 512, from: 'logo' },
  /** Android: la versión con fondo ya deja el dibujo en la zona que no se recorta. */
  'icon-maskable-512': { size: 512, from: 'app' }
} as const satisfies Record<string, { size: number; from: Source }>;

export type BrandIconName = keyof typeof BRAND_ICONS;

type Icons = Pick<Restaurant, 'iconoApp' | 'favicon' | 'logo'>;
const sourceOf = (r: Icons, from: Source): ContentImage | undefined =>
  from === 'logo' ? r.logo ?? r.iconoApp ?? r.favicon : r.iconoApp ?? r.favicon ?? r.logo;

export const brandIconSource = (r: Icons) => r.logo ?? r.iconoApp ?? r.favicon;

export const brandIconPath = (name: BrandIconName) => `/brand/${name}.png`;

type Opts = {
  fetchRestaurantData: () => Promise<RestaurantData>;
  img: ImageBuilder;
};

const sources = new Map<string, Promise<Buffer>>();
const download = (url: string) => {
  if (!sources.has(url)) {
    sources.set(url, fetch(url).then(async res => {
      if (!res.ok) throw new Error(`No se pudo descargar el icono (${res.status}): ${url}`);
      return Buffer.from(await res.arrayBuffer());
    }));
  }
  return sources.get(url)!;
};

/** Para `src/pages/brand/[name].png.ts`: `export const { getStaticPaths, GET } = createBrandIconRoute(...)`. */
export function createBrandIconRoute({ fetchRestaurantData, img }: Opts) {
  const getStaticPaths: GetStaticPaths = async () => {
    const { restaurant } = await fetchRestaurantData();
    if (!img.url(brandIconSource(restaurant))) return [];
    return (Object.keys(BRAND_ICONS) as BrandIconName[]).map(name => ({ params: { name } }));
  };

  const GET: APIRoute = async ({ params }) => {
    const { restaurant } = await fetchRestaurantData();
    const spec = BRAND_ICONS[params.name as BrandIconName];
    const url = spec && img.url(sourceOf(restaurant, spec.from));
    if (!url) return new Response(null, { status: 404 });
    const png = await sharp(await download(url))
      .resize(spec.size, spec.size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png({ compressionLevel: 9 })
      .toBuffer();
    return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
  };

  return { getStaticPaths, GET };
}

/** ICO con PNG dentro (32 y 48 px), que lee cualquier navegador y Google. */
function toIco(pngs: { size: number; data: Buffer }[]): Buffer {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(pngs.length, 4);
  let offset = 6 + 16 * pngs.length;
  const entries = pngs.map(({ size, data }) => {
    const e = Buffer.alloc(16);
    e.writeUInt8(size >= 256 ? 0 : size, 0);
    e.writeUInt8(size >= 256 ? 0 : size, 1);
    e.writeUInt16LE(1, 4);
    e.writeUInt16LE(32, 6);
    e.writeUInt32LE(data.length, 8);
    e.writeUInt32LE(offset, 12);
    offset += data.length;
    return e;
  });
  return Buffer.concat([header, ...entries, ...pngs.map(p => p.data)]);
}

/** Para `src/pages/favicon.ico.ts`: `export const { GET } = createFaviconIcoRoute(...)`. */
export function createFaviconIcoRoute({ fetchRestaurantData, img }: Opts) {
  const GET: APIRoute = async () => {
    const { restaurant } = await fetchRestaurantData();
    const url = img.url(sourceOf(restaurant, 'app'));
    if (!url) return new Response(null, { status: 404 });
    const source = await download(url);
    const pngs = await Promise.all(
      [32, 48].map(async size => ({
        size,
        data: await sharp(source)
          .resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
          .png({ compressionLevel: 9 })
          .toBuffer()
      }))
    );
    return new Response(new Uint8Array(toIco(pngs)), { headers: { 'Content-Type': 'image/x-icon' } });
  };
  return { GET };
}
