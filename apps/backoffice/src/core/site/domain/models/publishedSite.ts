import type { I18nValue } from '@/core/shared/domain';
import { dailyMenuOnWeb, type DailyMenu, type DailyMenuContent, type Dish, type DishCategory, type DishKind, type MenuPart, type Wine, type WineCategory } from '@/core/menu/domain';
import type { LegalPage, LegalPageType } from '@/core/legal/domain';
import { posterKeyOf, type MediaAsset } from '@/core/media/domain';
import type { EventButtonKind, SiteEvent } from '@/core/events/domain';
import {
  RESTAURANT_CONTENT_KEYS,
  restaurantMediaUses,
  type Restaurant,
  type RestaurantContent
} from '@/core/restaurants/domain';
import {
  SPACE_CONTENT_KEYS,
  spaceMediaIds,
  type ScheduleDay,
  type Space,
  type SpaceContent,
  type SpaceType,
  type WeekDay
} from '@/core/spaces/domain';

/**
 * Lo que una landing necesita para construirse: solo lo publicado. El borrador
 * no sale nunca de aquí; la carta y las páginas legales no tienen borrador y
 * salen tal como están guardadas.
 */

export interface PublishedMedia {
  url: string;
  width: number | null;
  height: number | null;
  mimeType: string;
  alt: I18nValue;
  posterUrl?: string;
}

export interface PublishedDish {
  id: string;
  name: I18nValue;
  note: I18nValue;
  price: number | null;
  imageAssetId: string | null;
  /** null = sin informar; [] = ninguno. */
  allergens: string[] | null;
}

export interface PublishedWine {
  id: string;
  name: string;
  region: string | null;
  note: I18nValue;
  priceGlass: number | null;
  priceBottle: number | null;
}

export interface PublishedSpace extends SpaceContent {
  id: string;
  slug: string;
  type: SpaceType;
  isDefault: boolean;
  /** Los siete días, de lunes a domingo; sin turnos = cerrado. */
  schedule: ScheduleDay[];
  dishCategories: { id: string; name: I18nValue; dishes: PublishedDish[] }[];
  /** Carta de bebidas: misma forma que la de platos. */
  drinkCategories: { id: string; name: I18nValue; drinks: PublishedDish[] }[];
  wineCategories: { id: string; name: I18nValue; wines: PublishedWine[] }[];
  menuParts: { id: string; name: I18nValue; categories: { id: string; name: I18nValue; items: PublishedDish[] }[] }[];
  /** Menú del día: en vivo, lo añade `SiteEventsAttacher`. */
  dailyMenu?: Omit<DailyMenuContent, 'enabled'>;
}

/** Un evento de la agenda tal como lo lee la web (publicado y sin terminar). */
export interface PublishedEvent {
  id: string;
  /** null = de todo el restaurante. */
  spaceId: string | null;
  title: I18nValue;
  description: I18nValue;
  imageAssetId: string | null;
  startDate: string;
  startTime: string | null;
  endDate: string;
  endTime: string | null;
  allDay: boolean;
  /** `book` sin `url` = el enlace de reservas (o el teléfono) del restaurante. */
  button: { kind: EventButtonKind; url: string | null } | null;
}

export interface PublishedSite {
  restaurant: RestaurantContent & {
    slug: string;
    defaultLocale: string;
    /** El principal primero; el resto, por código. */
    activeLocales: string[];
    /** Los mismos idiomas, con el nombre que se enseña en el selector. */
    locales: { code: string; name: string }[];
    publishedAt: string | null;
  };
  /** Solo los espacios publicados, en su orden. */
  spaces: PublishedSpace[];
  legalPages: { type: LegalPageType; title: I18nValue; content: I18nValue; lastUpdated: string | null }[];
  /** Agenda: no pasa por «Publicar cambios»; sale en vivo, por fecha. */
  events: PublishedEvent[];
  /** Por id de imagen. Un id que no esté aquí es una imagen que ya no existe. */
  media: Record<string, PublishedMedia>;
}

// Campos que se añadieron cuando ya había restaurantes publicados: un snapshot
// anterior no los trae. Van vacíos, nunca con el valor del borrador.
const RESTAURANT_LATER_DEFAULTS: Partial<RestaurantContent> = {
  foundedYear: null, branding: {}, homeBlocks: [], about: {}, groups: {}, mapUrl: null,
  showReviews: false, uiTexts: {}, faq: {}, aiSummary: {}, analyticsToken: null, business: {}
};
const SPACE_LATER_DEFAULTS: Partial<SpaceContent> = {
  gallery: [], scheduleTexts: {}, address: {}, mapUrl: null, bookingContact: {}
};

const WEEK: WeekDay[] = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

function fromSnapshot<T extends object>(
  keys: readonly (keyof T)[],
  snapshot: Partial<T>,
  laterDefaults: Partial<T>,
  current: T
): T {
  const out = {} as T;
  for (const key of keys) {
    if (snapshot[key] !== undefined) out[key] = snapshot[key] as T[keyof T];
    else if (key in laterDefaults) out[key] = laterDefaults[key] as T[keyof T];
    // Campos de identidad que todo snapshot trae; el valor actual es solo una red.
    else out[key] = current[key];
  }
  return out;
}

/** `null` si el restaurante no se ha publicado nunca. */
export function publishedRestaurantContent(r: Restaurant): RestaurantContent | null {
  if (!r.publishedSnapshot) return null;
  return fromSnapshot<RestaurantContent>(RESTAURANT_CONTENT_KEYS, r.publishedSnapshot, RESTAURANT_LATER_DEFAULTS, r);
}

export function publishedSpaceContent(s: Space): SpaceContent | null {
  if (!s.publishedSnapshot) return null;
  return fromSnapshot<SpaceContent>(SPACE_CONTENT_KEYS, s.publishedSnapshot, SPACE_LATER_DEFAULTS, s);
}

export interface PublishedSiteSources {
  restaurant: Restaurant;
  spaces: Space[];
  dishCategories: DishCategory[];
  dishes: Dish[];
  wineCategories: WineCategory[];
  wines: Wine[];
  /** Las copias guardadas antes de que existieran no lo traen. */
  menuParts?: MenuPart[];
  /** Menú del día de cada espacio (uno como mucho). Las copias anteriores no lo traen. */
  dailyMenus?: DailyMenu[];
  legalPages: LegalPage[];
  /** Idiomas dados de alta, para dar nombre a los del restaurante. */
  languages?: { code: string; name: string }[];
}

/** Un espacio oculto no sale en la web; las copias anteriores al campo no lo traen. */
export const isOnWeb = (s: Pick<Space, 'visible'>) => s.visible !== false;

/** Ids de las imágenes que salen en la web publicada. */
export function publishedSiteMediaIds(src: Pick<PublishedSiteSources, 'restaurant' | 'spaces' | 'dishes'>): string[] {
  const ids = new Set<string>();
  for (const use of restaurantMediaUses(publishedRestaurantContent(src.restaurant))) ids.add(use.assetId);
  const publishedSpaceIds = new Set<string>();
  for (const s of src.spaces) {
    const content = isOnWeb(s) ? publishedSpaceContent(s) : null;
    if (!content) continue;
    publishedSpaceIds.add(s.id);
    for (const id of spaceMediaIds(content)) ids.add(id);
  }
  for (const d of src.dishes) {
    if (d.active && d.imageAssetId && publishedSpaceIds.has(d.spaceId)) ids.add(d.imageAssetId);
  }
  return [...ids];
}

/** `null` si el restaurante no se ha publicado nunca. */
export function buildPublishedSite(
  src: PublishedSiteSources,
  media: MediaAsset[],
  mediaBaseUrl: string
): PublishedSite | null {
  const r = src.restaurant;
  const content = publishedRestaurantContent(r);
  if (!content) return null;

  // Con el mismo número de orden, el id decide: la web sale igual se lea de donde se lea.
  const byOrder = <T extends { order: number; id: string }>(a: T, b: T) => a.order - b.order || a.id.localeCompare(b.id);

  const spaces: PublishedSpace[] = [];
  for (const s of [...src.spaces].sort(byOrder)) {
    const spaceContent = isOnWeb(s) ? publishedSpaceContent(s) : null;
    if (!spaceContent) continue;
    const schedule = s.publishedSnapshot?.schedule ?? s.schedule;

    const menu = (kind: DishKind, partId?: string) => src.dishCategories
      .filter(c => c.spaceId === s.id && c.kind === kind && (!partId || c.partId === partId))
      .sort(byOrder)
      .map(c => ({
        id: c.id,
        name: c.name ?? {},
        items: src.dishes
          .filter(d => d.categoryId === c.id && d.active)
          .sort(byOrder)
          .map(d => ({ id: d.id, name: d.name ?? {}, note: d.note ?? {}, price: d.price, imageAssetId: d.imageAssetId, allergens: d.allergens ?? null }))
      }))
      .filter(c => c.items.length > 0);
    const dishCategories = menu('dish').map(({ items, ...c }) => ({ ...c, dishes: items }));
    const drinkCategories = menu('drink').map(({ items, ...c }) => ({ ...c, drinks: items }));
    const menuParts = (src.menuParts ?? [])
      .filter(p => p.spaceId === s.id)
      .sort(byOrder)
      .map(p => ({ id: p.id, name: p.name ?? {}, categories: menu('custom', p.id) }))
      .filter(p => p.categories.length > 0);

    const wineCategories = src.wineCategories
      .filter(c => c.spaceId === s.id)
      .sort(byOrder)
      .map(c => ({
        id: c.id,
        name: c.name ?? {},
        wines: src.wines
          .filter(w => w.categoryId === c.id && w.active)
          .sort(byOrder)
          .map(w => ({
            id: w.id, name: w.name, region: w.region, note: w.note ?? {},
            priceGlass: w.priceGlass, priceBottle: w.priceBottle
          }))
      }))
      .filter(c => c.wines.length > 0);

    const dailyMenu = dailyMenuOnWeb((src.dailyMenus ?? []).find(m => m.spaceId === s.id) ?? null);
    spaces.push({
      id: s.id,
      slug: s.slug,
      type: s.type,
      isDefault: s.isDefault,
      ...spaceContent,
      schedule: WEEK.map(day => ({ day, shifts: schedule.find(d => d.day === day)?.shifts ?? [] })),
      dishCategories,
      drinkCategories,
      wineCategories,
      menuParts,
      ...(dailyMenu ? { dailyMenu } : {})
    });
  }

  // Solo imágenes confirmadas y de este restaurante: una referencia a cualquier
  // otra cosa no debe servir para sacar su URL por aquí.
  const base = mediaBaseUrl.replace(/\/$/, '');
  const wanted = new Set(publishedSiteMediaIds(src));
  const mediaMap: Record<string, PublishedMedia> = {};
  for (const m of media) {
    if (!wanted.has(m.id) || !m.confirmedAt || m.restaurantId !== r.id) continue;
    mediaMap[m.id] = toPublishedMedia(m, base);
  }

  // jsonb y la tabla de idiomas no guardan orden: se fija uno para que dos
  // builds del mismo contenido salgan iguales.
  const defaultLocale = r.publishedSnapshot?.defaultLocaleCode ?? r.defaultLocaleCode;
  const activeLocales = [...new Set([defaultLocale, ...[...(r.publishedSnapshot?.activeLocaleCodes ?? r.activeLocaleCodes)].sort()])];

  return {
    restaurant: {
      slug: r.slug,
      ...content,
      defaultLocale,
      activeLocales,
      locales: activeLocales.map(code => ({ code, name: src.languages?.find(l => l.code === code)?.name ?? code })),
      publishedAt: r.lastPublishedAt?.toISOString() ?? null
    },
    spaces,
    legalPages: src.legalPages.map(p => ({ type: p.type, title: p.title, content: p.content, lastUpdated: p.lastUpdated })),
    events: [],
    media: mediaMap
  };
}

function toPublishedMedia(m: MediaAsset, base: string): PublishedMedia {
  const poster = posterKeyOf(m);
  return {
    url: `${base}/${m.r2Key}`, width: m.width, height: m.height, mimeType: m.mimeType, alt: m.altText ?? {},
    ...(poster ? { posterUrl: `${base}/${poster}` } : {})
  };
}

/**
 * Añade la agenda a una web ya construida. Las fotos de los eventos entran en
 * `media` con la misma regla: confirmadas, de este restaurante y que no sean vídeo.
 */
export function withEvents(
  site: PublishedSite,
  events: SiteEvent[],
  media: MediaAsset[],
  restaurantId: string,
  mediaBaseUrl: string
): PublishedSite {
  const base = mediaBaseUrl.replace(/\/$/, '');
  const usable = new Map(
    media.filter(m => m.confirmedAt && m.restaurantId === restaurantId && !m.mimeType.startsWith('video/')).map(m => [m.id, m])
  );
  const extraMedia: Record<string, PublishedMedia> = {};
  const list: PublishedEvent[] = events.flatMap(e => {
    if (!e.startDate) return [];
    const image = e.imageAssetId ? usable.get(e.imageAssetId) : undefined;
    if (image) extraMedia[image.id] = toPublishedMedia(image, base);
    return [{
      id: e.id,
      spaceId: e.spaceId,
      title: e.title,
      description: e.description,
      imageAssetId: image ? image.id : null,
      startDate: e.startDate,
      startTime: e.allDay ? null : e.startTime,
      endDate: e.endDate ?? e.startDate,
      endTime: e.allDay ? null : e.endTime,
      allDay: e.allDay,
      button: e.buttonKind ? { kind: e.buttonKind, url: e.buttonKind === 'call' ? null : e.buttonUrl } : null
    }];
  });
  return { ...site, events: list, media: { ...site.media, ...extraMedia } };
}
