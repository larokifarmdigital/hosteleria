/** Secciones a las que puede llevar el botón de un bloque destacado (`section:<clave>`). */
export const BLOCK_SECTIONS = ['menu', 'gallery', 'groups', 'faq', 'visit', 'about', 'hours'] as const;
export type BlockSection = (typeof BLOCK_SECTIONS)[number];

export interface BlockLinkOptions {
  locale: string;
  defaultLocale: string;
  single: boolean;
  /** Id del ancla de cada sección en esta web; si falta, el botón no sale. */
  anchors: Partial<Record<BlockSection, string>>;
  /** Con varios espacios: secciones que viven en la página del espacio principal, no en la portada. */
  spaceSections?: BlockSection[];
  mainSpace?: string;
  /** Solo los visibles. */
  spaces?: string[];
}

export interface BlockLink {
  href: string;
  external: boolean;
}

const pathFor = (path: string, locale: string, defaultLocale: string) => {
  const p = path.startsWith('/') ? path : `/${path}`;
  if (locale === defaultLocale) return p;
  return p === '/' ? `/${locale}/` : `/${locale}${p}`;
};

/** Resuelve `section:` / `space:`; cualquier otro valor se respeta tal cual (antiguos o externos). */
export function resolveBlockLink(value: string | undefined | null, o: BlockLinkOptions): BlockLink | null {
  const raw = value?.trim();
  if (!raw) return null;
  const home = pathFor('/', o.locale, o.defaultLocale);

  if (raw.startsWith('section:')) {
    const key = raw.slice('section:'.length) as BlockSection;
    const anchor = o.anchors[key];
    if (!anchor) return null;
    const inSpace = !o.single && o.mainSpace && o.spaceSections?.includes(key);
    const page = inSpace ? pathFor(`/${o.mainSpace}`, o.locale, o.defaultLocale) : home;
    return { href: `${page}#${anchor}`, external: false };
  }

  if (raw.startsWith('space:')) {
    const slug = raw.slice('space:'.length);
    const hasPage = !o.single && Boolean(slug) && (o.spaces ?? []).includes(slug);
    return { href: hasPage ? pathFor(`/${slug}`, o.locale, o.defaultLocale) : home, external: false };
  }

  return { href: raw, external: /^https?:\/\//i.test(raw) };
}
