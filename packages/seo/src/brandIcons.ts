import type { APIRoute, GetStaticPaths } from 'astro';
import sharp from 'sharp';
import type { ContentImage, ImageBuilder, Restaurant, RestaurantData } from '@hosteleria/content-client';

// Solo reduce a cada tamaño: el fondo lo genera el backoffice. `logo` = original (cabecera,
// «any»); `favicon`/`iconoApp` = con fondo si era transparente (pestaña, iPhone, «maskable»).
type Source = 'logo' | 'app';

export const BRAND_ICONS = {
  'icon-32': { size: 32, from: 'app' },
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
