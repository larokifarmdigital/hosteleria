// El sitio publicado del api, con la forma que consumen los componentes de las
// landings (`./types`): campos en español y textos traducidos como listas
// `{ _key: idioma, value }`.
import type { PublishedMedia, PublishedSite, PublishedSpace } from '@hosteleria/api-client';
import type {
  CartaParte, Dish, MenuDelDia, DishCategory, Drink, DrinkCategory, Espacio, EspacioData, EspacioMenu, Evento, GrupoData, LegalPageDoc, Restaurant,
  RestaurantData, ContentImage, Wine, WineCategory
} from './types';
import { markdownToBlocks } from './markdown';
import { withUiTextDefault } from './uiTextDefaults';

type I18n = Partial<Record<string, string>> | undefined;
type I18nField = { _key: string; value: string }[] | undefined;

/** `{ es: '…' }` → `[{ _key: 'es', value: '…' }]`, en el orden de los idiomas del restaurante. */
function i18n(value: I18n, locales: string[]): I18nField {
  if (!value) return undefined;
  const codes = [...locales.filter(c => c in value), ...Object.keys(value).filter(c => !locales.includes(c))];
  const out = codes.flatMap(code => (value[code] ? [{ _key: code, value: value[code]! }] : []));
  return out.length > 0 ? out : undefined;
}

/** En un vídeo, `asset.url` es la carátula (una web sin vídeo enseña la foto) y el vídeo va en `video`. */
export type ApiImage = ContentImage & {
  asset: { _ref: string; url: string };
  alt?: I18nField;
  width?: number;
  height?: number;
  video?: { url: string; mimeType: string };
};

function image(id: string | null | undefined, media: Record<string, PublishedMedia>, locales: string[]): ApiImage | undefined {
  const m = id ? media[id] : undefined;
  if (!id || !m) return undefined;
  const video = m.mimeType.startsWith('video/');
  // Sin carátula no hay foto que enseñar.
  if (video && !m.posterUrl) return undefined;
  return {
    asset: { _ref: id, url: video ? m.posterUrl! : m.url },
    ...(video ? { video: { url: m.url, mimeType: m.mimeType } } : {}),
    alt: i18n(m.alt, locales),
    ...(m.width ? { width: m.width } : {}),
    ...(m.height ? { height: m.height } : {})
  };
}

// Misma regla que `groupsEnabled` del backoffice; mantenerlas sincronizadas.
function groupsEnabled(g: PublishedSite['restaurant']['groups'] | undefined): boolean {
  if (!g) return false;
  if (typeof g.enabled === 'boolean') return g.enabled;
  const any = (v: Partial<Record<string, string>> | undefined) => Object.values(v ?? {}).some(x => x?.trim());
  return any(g.title) || any(g.eyebrow) || any(g.cta) || Boolean(g.imageAssetId) || (g.highlights?.length ?? 0) > 0 || (g.features?.length ?? 0) > 0;
}

const UI_TEXT_FIELDS = {
  nav: {
    field: 'textosNav',
    keys: { place: 'linkLocal', kitchen: 'linkCocina', wines: 'linkVinos', gallery: 'linkGaleria', book: 'linkReservar' }
  },
  sections: {
    field: 'textosSecciones',
    keys: {
      dishesEyebrow: 'platosEyebrow', dishesTitle: 'platosTitulo', winesEyebrow: 'vinosEyebrow', winesTitle: 'vinosTitulo',
      winesFootnote: 'vinosNotaFinal', galleryEyebrow: 'galeriaEyebrow', galleryTitle: 'galeriaTitulo',
      drinksEyebrow: 'bebidasEyebrow', drinksTitle: 'bebidasTitulo'
    }
  },
  form: {
    field: 'textosForm',
    keys: {
      title: 'titulo', intro: 'intro', labelName: 'labelNombre', labelPhone: 'labelTelefono', labelEmail: 'labelEmail',
      labelGuests: 'labelComensales', labelDate: 'labelFecha', labelTime: 'labelHora', labelNotes: 'labelNotas',
      submit: 'submit', success: 'exito'
    }
  },
  footer: { field: 'textosFooter', keys: { contactColumn: 'colContacto', byline: 'bylineIzq' } }
} as const;

const LEGAL_TYPE = { 'legal-notice': 'aviso-legal', privacy: 'privacidad', cookies: 'cookies' } as const;

/** Quita las claves sin valor: los componentes tratan igual «vacío» que «no está». */
function compact<T extends Record<string, unknown>>(obj: T): T {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined && v !== null)) as T;
}

function orUndefined<T extends Record<string, unknown>>(obj: T): T | undefined {
  const c = compact(obj);
  return Object.keys(c).length > 0 ? c : undefined;
}

function address(a: { street?: string; postalCode?: string; city?: string; province?: string; district?: string; country?: string } | undefined) {
  return orUndefined({
    calle: a?.street, codigoPostal: a?.postalCode, ciudad: a?.city, provincia: a?.province, barrio: a?.district, pais: a?.country
  });
}

function toEspacio(s: PublishedSpace, index: number, media: Record<string, PublishedMedia>, locales: string[]): Espacio {
  const t = (v: I18n) => i18n(v, locales);
  return compact({
    _id: s.id,
    nombre: s.name,
    slug: { current: s.slug },
    tipo: s.type,
    orden: (index + 1) * 10,
    heroTitulo: t(s.hero?.title),
    heroSubtitulo: t(s.hero?.subtitle),
    heroMetaIzq: t(s.hero?.metaLeft),
    heroMetaDer: t(s.hero?.metaRight),
    heroNota: t(s.hero?.note),
    heroCta: t(s.hero?.cta),
    heroImagen: image(s.hero?.imageAssetId, media, locales),
    manifiestoEyebrow: t(s.manifesto?.eyebrow),
    manifiestoTexto: t(s.manifesto?.text),
    galeria: s.gallery?.length ? s.gallery.flatMap(id => image(id, media, locales) ?? []) : undefined,
    horariosSemana: weekOf(s),
    direccion: address(s.address),
    mapaUrl: s.mapUrl ?? undefined,
    contactoReserva: orUndefined({ telefono: s.bookingContact?.phone, whatsapp: s.bookingContact?.whatsapp, email: s.bookingContact?.email })
  }) as Espacio;
}

function toRestaurant(site: PublishedSite): Restaurant {
  const r = site.restaurant;
  const locales = r.activeLocales;
  const media = site.media;
  const t = (v: I18n) => i18n(v, locales);
  const img = (id: string | undefined) => image(id, media, locales);

  const uiTexts = Object.fromEntries(
    (Object.keys(UI_TEXT_FIELDS) as (keyof typeof UI_TEXT_FIELDS)[]).flatMap(group => {
      const { field, keys } = UI_TEXT_FIELDS[group];
      const values = (r.uiTexts?.[group] ?? {}) as Record<string, I18n>;
      const out = compact(Object.fromEntries(Object.entries(keys).map(([from, to]) => [to, t(withUiTextDefault(group, from, values[from], locales))])));
      return Object.keys(out).length > 0 ? [[field, out]] : [];
    })
  );

  return compact({
    _id: `restaurante-${r.slug}`,
    nombre: r.name,
    slug: { current: r.slug },
    dominio: r.domain ? (/^https?:\/\//.test(r.domain) ? r.domain : `https://${r.domain}`) : undefined,
    logo: img(r.branding?.logoAssetId),
    favicon: img(r.branding?.faviconAssetId),
    iconoApp: img(r.branding?.appIconAssetId),
    idiomaPorDefecto: r.locales.find(l => l.code === r.defaultLocale)
      ? { codigo: r.defaultLocale, nombre: r.locales.find(l => l.code === r.defaultLocale)!.name }
      : { codigo: r.defaultLocale, nombre: r.defaultLocale },
    idiomasActivos: r.locales.map(l => ({ codigo: l.code, nombre: l.name })),
    anyoFundacion: r.foundedYear ?? undefined,
    espacios: site.spaces.map((s, i) => toEspacio(s, i, media, locales)),
    // El horario del restaurante es el de su espacio principal: lo usan el JSON-LD (Google) y llms.txt.
    horariosSemana: weekOf(site.spaces.find(s => s.isDefault) ?? site.spaces[0]),
    bloquesHome: r.homeBlocks?.length
      ? r.homeBlocks.map(b => compact({
          _key: b.id, titulo: t(b.title), texto: t(b.text), imagen: img(b.imageAssetId), ctaTexto: t(b.ctaText), ctaHref: b.ctaHref
        }))
      : undefined,
    eventos: site.events?.length ? site.events.map(e => toEvento(e, media, locales)) : undefined,
    sobreEyebrow: t(r.about?.eyebrow),
    sobreTitulo: t(r.about?.title),
    // Texto plano con párrafos separados por una línea en blanco → un bloque por párrafo.
    sobreCuerpo: r.about?.body
      ? t(r.about.body)?.map(entry => ({
          _key: entry._key,
          value: entry.value.split(/\n{2,}/).map(p => p.trim()).filter(Boolean).map(p => ({ _type: 'block', children: [{ text: p }] }))
        }))
      : undefined,
    sobreImagenes: r.about?.imageAssetIds?.length ? r.about.imageAssetIds.flatMap(id => img(id) ?? []) : undefined,
    gruposActivo: groupsEnabled(r.groups),
    gruposEyebrow: t(r.groups?.eyebrow),
    gruposTitulo: t(r.groups?.title),
    gruposCta: t(r.groups?.cta),
    gruposImagen: img(r.groups?.imageAssetId),
    gruposDestacados: r.groups?.highlights?.length ? r.groups.highlights.map(h => compact({ _key: h.id, texto: t(h.text) })) : undefined,
    gruposFeatures: r.groups?.features?.length
      ? r.groups.features.map(f => compact({ _key: f.id, icon: f.icon, label: t(f.label), texto: t(f.text) }))
      : undefined,
    direccion: address(r.address),
    contacto: orUndefined({ telefono: r.contact?.phone, whatsapp: r.contact?.whatsapp, email: r.contact?.email, web: r.contact?.web, reservasUrl: r.contact?.bookingUrl }),
    mapaUrl: r.mapUrl ?? undefined,
    mostrarRedes: r.showSocials,
    redes: orUndefined({ ...r.socials }),
    mostrarResenas: r.showReviews,
    ...uiTexts,
    seoTitulo: t(r.seo?.title),
    seoDescripcion: t(r.seo?.description),
    seoImagen: img(r.seo?.imageAssetId),
    resumenIA: t(r.aiSummary),
    aceptaReservas: r.acceptsBookings,
    precioMedio: r.business?.averagePrice,
    cloudflareAnalyticsToken: r.analyticsToken ?? undefined,
    formasPago: r.business?.paymentMethods?.length ? r.business.paymentMethods : undefined,
    serviciosExtras: r.business?.extraServices?.length ? r.business.extraServices : undefined,
    faqEyebrow: t(r.faq?.eyebrow),
    faqTitulo: t(r.faq?.title),
    faqTituloAcento: t(r.faq?.titleAccent),
    faq: r.faq?.items?.length ? r.faq.items.map(q => compact({ _key: q.id, pregunta: t(q.question), respuesta: t(q.answer) })) : undefined
  }) as Restaurant;
}

const BUTTON_KIND = { book: 'reservar', info: 'info', tickets: 'entradas', call: 'llamar' } as const;

function toEvento(e: NonNullable<PublishedSite['events']>[number], media: Record<string, PublishedMedia>, locales: string[]): Evento {
  return compact({
    _id: e.id,
    espacioId: e.spaceId ?? undefined,
    titulo: i18n(e.title, locales),
    descripcion: i18n(e.description, locales),
    imagen: image(e.imageAssetId, media, locales),
    fechaInicio: e.startDate,
    horaInicio: e.startTime ?? undefined,
    fechaFin: e.endDate,
    horaFin: e.endTime ?? undefined,
    todoElDia: e.allDay,
    boton: e.button ? compact({ tipo: BUTTON_KIND[e.button.kind], url: e.button.url ?? undefined }) : undefined
  }) as Evento;
}

function menuOf(space: PublishedSpace | undefined, locales: string[], media: Record<string, PublishedMedia> = {}): EspacioMenu {
  const t = (v: I18n) => i18n(v, locales);
  const dishCategories: DishCategory[] = [];
  const dishes: Dish[] = [];
  const wineCategories: WineCategory[] = [];
  const wines: Wine[] = [];
  const drinkCategories: DrinkCategory[] = [];
  const drinks: Drink[] = [];
  (space?.drinkCategories ?? []).forEach((c, ci) => {
    const categoria = { _id: c.id, orden: (ci + 1) * 10, nombre: t(c.name) };
    drinkCategories.push(categoria);
    c.drinks.forEach((d, di) => drinks.push(compact({
      _id: d.id, nombre: t(d.name), nota: t(d.note), precio: d.price ?? undefined, orden: (di + 1) * 10, activo: true, categoria,
      alergenos: d.allergens ?? undefined
    }) as Drink));
  });
  (space?.dishCategories ?? []).forEach((c, ci) => {
    const categoria = { _id: c.id, orden: (ci + 1) * 10, nombre: t(c.name) };
    dishCategories.push(categoria);
    c.dishes.forEach((d, di) => dishes.push(compact({
      _id: d.id, nombre: t(d.name), nota: t(d.note), precio: d.price ?? undefined, orden: (di + 1) * 10, activo: true, categoria,
      imagen: image(d.imageAssetId, media, locales), alergenos: d.allergens ?? undefined
    }) as Dish));
  });
  (space?.wineCategories ?? []).forEach((c, ci) => {
    const categoria = { _id: c.id, orden: (ci + 1) * 10, nombre: t(c.name) };
    wineCategories.push(categoria);
    c.wines.forEach((w, wi) => wines.push(compact({
      _id: w.id, nombre: w.name, region: w.region ?? undefined, nota: t(w.note), precioCopa: w.priceGlass ?? undefined,
      precioBotella: w.priceBottle ?? undefined, orden: (wi + 1) * 10, activo: true, categoria
    }) as Wine));
  });
  const cartaPartes: CartaParte[] = (space?.menuParts ?? []).map((p, pi) => {
    const categorias: DishCategory[] = [];
    const platos: Dish[] = [];
    p.categories.forEach((c, ci) => {
      const categoria = { _id: c.id, orden: (ci + 1) * 10, nombre: t(c.name) };
      categorias.push(categoria);
      c.items.forEach((d, di) => platos.push(compact({
        _id: d.id, nombre: t(d.name), nota: t(d.note), precio: d.price ?? undefined, orden: (di + 1) * 10, activo: true, categoria,
        imagen: image(d.imageAssetId, media, locales), alergenos: d.allergens ?? undefined
      }) as Dish));
    });
    return compact({ _id: p.id, nombre: t(p.name), orden: (pi + 1) * 10, categorias, platos }) as CartaParte;
  });
  const menuDelDia = space?.dailyMenu ? toMenuDelDia(space.dailyMenu, locales) : undefined;
  return { dishCategories, dishes, wineCategories, wines, drinkCategories, drinks, cartaPartes, ...(menuDelDia ? { menuDelDia } : {}) };
}

const WEEK = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'] as const;

function toMenuDelDia(m: NonNullable<PublishedSpace['dailyMenu']>, locales: string[]): MenuDelDia | undefined {
  const t = (v: I18n) => i18n(v, locales);
  const dias = WEEK.flatMap(dia => {
    const day = m.days[dia];
    const grupos = (day?.courses ?? [])
      .map(c => compact({
        tipo: c.kind,
        nombre: c.kind === 'custom' ? t(c.name) : undefined,
        platos: c.items
          .filter(i => Object.values(i.name ?? {}).some(v => v?.trim()))
          .map(i => compact({ nombre: t(i.name), nota: t(i.note), alergenos: i.allergens ?? undefined }))
      }) as MenuDelDia['dias'][number]['grupos'][number])
      .filter(g => g.platos.length > 0);
    return grupos.length > 0 ? [compact({ dia, precio: day?.price ?? undefined, grupos }) as MenuDelDia['dias'][number]] : [];
  });
  if (dias.length === 0) return undefined;
  return compact({
    nombre: t(m.name), precio: m.price ?? undefined, incluye: t(m.includes), nota: t(m.note),
    desde: m.serveFrom ?? undefined, hasta: m.serveTo ?? undefined, dias
  }) as MenuDelDia;
}

/** Principal primero: las webs tratan «el primer espacio» como el principal. */
function withDefaultFirst(site: PublishedSite): PublishedSite {
  const main = site.spaces.find(s => s.isDefault);
  return main ? { ...site, spaces: [main, ...site.spaces.filter(s => s !== main)] } : site;
}

/** Ficha, espacios y la carta del espacio principal. */
export function toRestaurantData(input: PublishedSite): RestaurantData {
  const site = withDefaultFirst(input);
  return { restaurant: toRestaurant(site), ...menuOf(site.spaces[0], site.restaurant.activeLocales, site.media) };
}

/** La carta de un espacio concreto, para landings con varios. */
export function toSpaceMenu(site: PublishedSite, spaceId: string): EspacioMenu {
  return menuOf(site.spaces.find(s => s.id === spaceId), site.restaurant.activeLocales, site.media);
}

/** Ficha y espacios, sin cartas: para la portada de un grupo con varios espacios. */
export function toGroupData(input: PublishedSite): GrupoData {
  const restaurant = toRestaurant(withDefaultFirst(input));
  return { restaurant, espacios: restaurant.espacios ?? [] };
}

/** Un espacio por su slug, con su carta; `null` si no existe o no está publicado. */
export function toSpaceData(input: PublishedSite, spaceSlug: string): EspacioData | null {
  const site = withDefaultFirst(input);
  const space = site.spaces.find(s => s.slug === spaceSlug);
  if (!space) return null;
  const restaurant = toRestaurant(site);
  const espacio = restaurant.espacios!.find(e => e.slug?.current === spaceSlug)!;
  return { restaurant, espacio, ...menuOf(space, site.restaurant.activeLocales, site.media) };
}

export function toLegalPages(site: PublishedSite): LegalPageDoc[] {
  const locales = site.restaurant.activeLocales;
  return site.legalPages.map((p, i) => compact({
    _id: `paginaLegal-${site.restaurant.slug}-${LEGAL_TYPE[p.type]}`,
    tipo: LEGAL_TYPE[p.type],
    titulo: i18n(p.title, locales),
    contenido: i18n(p.content, locales)?.map(entry => ({ _key: entry._key, value: markdownToBlocks(entry.value) })),
    ultimaActualizacion: p.lastUpdated ?? undefined,
    orden: (i + 1) * 10
  }) as LegalPageDoc);
}

/** Los turnos de la semana en la forma de las landings. */
function weekOf(space: PublishedSite['spaces'][number] | undefined) {
  return space?.schedule.map(d => ({ dia: d.day, turnos: d.shifts.map(x => ({ apertura: x.open, cierre: x.close })) }));
}
