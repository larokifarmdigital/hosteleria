/**
 * Types del contrato API. Espejo de los shapes que devuelven las rutas
 * del api (`apps/backoffice/src/core`) — mantener sincronizado cuando cambien los DTOs.
 *
 * Este paquete es la fuente única de tipos para el backoffice; se
 * elimina la duplicación con `apps/backoffice/src/lib/types.ts` (ese
 * archivo re-exporta desde aquí).
 */

// ─── i18n ────────────────────────────────────────────────────────
export type LocaleCode = 'es' | 'ca' | 'en' | (string & {});
export type I18nString = Partial<Record<LocaleCode, string>>;
export type I18nText = Partial<Record<LocaleCode, string>>;

// ─── Language ────────────────────────────────────────────────────
export interface Language {
  id: string;
  code: LocaleCode;
  name: string;
  usedByCount: number;
}

// ─── Auth ────────────────────────────────────────────────────────
export type UserRole = 'admin' | 'editor';

export interface User {
  id: string;
  email: string;
  name: string;
  initials: string;
  avatarColor: string;
  role: UserRole;
  restaurants: string[];         // slugs; '*' si admin
  /** `null` = aún no ha entrado nunca. */
  lastAccessAt: string | null;
  /** Suspendida: no puede iniciar sesión. */
  suspended: boolean;
}

/** Enlace de un solo uso para que un usuario elija su contraseña: `/set-password?token=`. */
export interface Invitation {
  token: string;
  expiresAt: string;
}

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  avatarColor: string;
  /** Tema del backoffice que eligió (claro, oscuro o del sistema). */
  appearance: Appearance;
}

export interface Appearance {
  theme?: 'light' | 'dark' | 'system';
}

// ─── Restaurants ─────────────────────────────────────────────────
export type PublishState = 'published' | 'draft' | 'warnings' | 'new';

export interface Address {
  street?: string;
  postalCode?: string;
  city?: string;
  province?: string;
  district?: string;
  country?: string;
}
export interface Contact {
  phone?: string;
  whatsapp?: string;
  email?: string;
  web?: string;
  bookingUrl?: string;
}
export type SocialNetwork =
  | 'facebook' | 'instagram' | 'linkedin' | 'pinterest' | 'telegram'
  | 'threads' | 'tiktok' | 'twitter' | 'whatsapp' | 'youtube';
export type Socials = Partial<Record<SocialNetwork, string>>;
export interface Seo {
  title?: I18nString;
  description?: I18nText;
  /** Imagen al compartir el enlace. */
  imageAssetId?: string;
}

export interface Branding {
  logoAssetId?: string;
  faviconAssetId?: string;
  appIconAssetId?: string;
  /** Color del fondo de la versión del icono para pestaña y app (#rrggbb). */
  iconBackground?: string;
}
/** Tarjeta destacada de la portada de un grupo con varios espacios. */
export interface HomeBlock {
  id: string;
  title?: I18nString;
  text?: I18nText;
  imageAssetId?: string;
  ctaText?: I18nString;
  ctaHref?: string;
}
export interface About {
  eyebrow?: I18nString;
  title?: I18nString;
  /** Texto plano; los párrafos se separan con una línea en blanco. */
  body?: I18nText;
  imageAssetIds?: string[];
}
export type GroupFeatureIcon =
  | 'users' | 'chef' | 'wine' | 'clock' | 'pin' | 'star' | 'cake' | 'champagne' | 'cocktail' | 'coffee' | 'kitchen' | 'vegetarian' | 'music' | 'stage' | 'projector' | 'wifi' | 'camera' | 'gift' | 'terrace' | 'parking' | 'accessible' | 'kids' | 'pets' | 'calendar';
export interface Groups {
  enabled?: boolean;
  eyebrow?: I18nString;
  title?: I18nString;
  cta?: I18nString;
  imageAssetId?: string;
  highlights?: Array<{ id: string; text?: I18nString }>;
  features?: Array<{ id: string; icon: GroupFeatureIcon; label?: I18nString; text?: I18nText }>;
}
/** Textos fijos de la landing (menú, títulos de sección, formulario, pie). */
export interface UiTexts {
  nav?: Partial<Record<'place' | 'kitchen' | 'wines' | 'gallery' | 'book', I18nString>>;
  sections?: Partial<Record<
    'dishesEyebrow' | 'dishesTitle' | 'winesEyebrow' | 'winesTitle' | 'winesFootnote' |
    'galleryEyebrow' | 'galleryTitle' | 'drinksEyebrow' | 'drinksTitle', I18nString>>;
  form?: Partial<Record<
    'title' | 'intro' | 'labelName' | 'labelPhone' | 'labelEmail' | 'labelGuests' |
    'labelDate' | 'labelTime' | 'labelNotes' | 'submit' | 'success', I18nString>>;
  footer?: Partial<Record<'contactColumn' | 'byline', I18nString>>;
}
export interface Faq {
  eyebrow?: I18nString;
  title?: I18nString;
  titleAccent?: I18nString;
  items?: Array<{ id: string; question?: I18nString; answer?: I18nText }>;
}
export type PaymentMethod = 'cash' | 'credit_card' | 'debit_card' | 'contactless' | 'apple_pay' | 'google_pay' | 'bizum' | 'amex';
export type ExtraService =
  | 'terraza' | 'grupos' | 'sala_privada' | 'vegetariano' | 'vegano' | 'sin_gluten' | 'menu_dia'
  | 'menu_degustacion' | 'carta_vinos' | 'bar' | 'familiar' | 'pet_friendly' | 'accesible' | 'aparcamiento'
  | 'coctel' | 'live_music' | 'a_domicilio';
/** Datos del negocio para buscadores (JSON-LD). */
export interface Business {
  averagePrice?: number;
  paymentMethods?: PaymentMethod[];
  extraServices?: ExtraService[];
}

/** Campos del restaurante que entran en el borrador y en lo publicado. */
export type RestaurantContentKey =
  | 'name' | 'domain' | 'logoInitial' | 'coverGradient' | 'timezone'
  | 'address' | 'contact' | 'socials' | 'seo' | 'acceptsBookings' | 'showSocials'
  | 'foundedYear' | 'branding' | 'homeBlocks' | 'about' | 'groups' | 'mapUrl'
  | 'showReviews' | 'uiTexts' | 'faq' | 'aiSummary' | 'analyticsToken' | 'business';

/** Lo que publicó `POST /restaurants/:slug/publish`. */
export interface PublishAllResult {
  restaurant: boolean;
  spaces: { id: string; name: string }[];
  /** Textos publicados sin traducir del todo (en esos idiomas la web enseña el principal). */
  untranslated?: string[];
}

/** Qué ha cambiado desde el último «Publicar» en carta, vinos, legales y espacios. */
export interface SiteRowChange {
  status: 'new' | 'changed';
  /** Precios de la web de ahora, si han cambiado. */
  before?: { price?: number | null; priceGlass?: number | null; priceBottle?: number | null };
}
export interface SiteRemovedRow {
  kind: 'dish' | 'drink' | 'custom' | 'wine';
  partId?: string | null;
  id: string;
  spaceId: string;
  categoryId: string;
  categoryName: I18nString;
  name: I18nString | string;
  price: number | null;
}
export interface SiteChanges {
  hasCopy: boolean;
  rows: Record<string, SiteRowChange>;
  removed: SiteRemovedRow[];
  legal: LegalPageType[];
  spaces: { order: boolean; isDefault: boolean; removed: { id: string; name: string }[]; visibility: { id: string; name: string; visible: boolean }[] };
  menuSpaceIds: string[];
  /** Espacios cuyo menú del día cambia en la web al publicar. */
  dailyMenuSpaceIds?: string[];
}

export interface Restaurant {
  id: string;
  slug: string;
  name: string;
  domain: string;
  logoInitial: string;
  /** Dirección del logo (Icono de la web); solo viene en la lista de restaurantes. */
  logoUrl: string | null;
  coverGradient: string;
  state: PublishState;
  activeLocales: LocaleCode[];
  defaultLocale: LocaleCode;
  acceptsBookings: boolean;
  showSocials: boolean;
  /** IANA timezone (ej. 'Europe/Madrid'). */
  timezone: string;
  /** URL del Vercel Deploy Hook de la landing — null si no está configurado. */
  rebuildHookUrl: string | null;
  address: Address;
  contact: Contact;
  socials: Socials;
  seo: Seo;
  foundedYear: number | null;
  branding: Branding;
  homeBlocks: HomeBlock[];
  about: About;
  groups: Groups;
  /** Enlace o código de inserción de Google Maps. */
  mapUrl: string | null;
  showReviews: boolean;
  uiTexts: UiTexts;
  faq: Faq;
  /** Resumen para asistentes de IA (`llms.txt`). */
  aiSummary: I18nText;
  analyticsToken: string | null;
  business: Business;
  lastPublishedAt: string | null;
  /** Lo último publicado; `null` si nunca se publicó. Los antiguos no traen los campos añadidos después. */
  publishedSnapshot: (Partial<Pick<Restaurant, RestaurantContentKey>> & { activeLocaleCodes?: LocaleCode[]; defaultLocaleCode?: LocaleCode }) | null;
  completePercent: number;
  spacesCount: number;
  /** Solo platos; las bebidas van en `drinksCount`. */
  dishesCount: number;
  drinksCount: number;
  /** Espacios con cambios sin publicar o que nunca se publicaron. */
  unpublishedSpacesCount: number;
  winesCount: number;
}

// ─── Spaces ──────────────────────────────────────────────────────
export type SpaceType = 'restaurant' | 'cafe' | 'coctel' | 'club' | 'terraza' | 'live_music' | 'otro';

export interface ScheduleShift { open: string; close: string; }
export interface ScheduleDay {
  day: 'Mo' | 'Tu' | 'We' | 'Th' | 'Fr' | 'Sa' | 'Su';
  shifts: ScheduleShift[];
}

export interface Hero {
  title?: I18nString;
  subtitle?: I18nString;
  metaLeft?: I18nString;
  metaRight?: I18nString;
  note?: I18nText;
  cta?: I18nString;
  imageAlt?: I18nString;
  imageAssetId?: string;
}
export interface Manifesto {
  eyebrow?: I18nString;
  text?: I18nText;
}

export interface ScheduleTexts {
  title?: I18nString;
  text?: I18nText;
  open?: I18nString;
  nextOpening?: I18nString;
  closed?: I18nString;
}
export interface BookingContact {
  phone?: string;
  whatsapp?: string;
  email?: string;
}

export interface Space {
  id: string;
  restaurantId: string;
  slug: string;
  name: string;
  type: SpaceType;
  isDefault: boolean;
  /** Oculto en la web (se aplica al publicar). */
  visible: boolean;
  order: number;
  state: PublishState;
  coverGradient: string;
  descriptor: string;
  hero: Hero;
  manifesto: Manifesto;
  /** Ids de imagen, en el orden en que se enseñan. */
  gallery: string[];
  scheduleTexts: ScheduleTexts;
  /** Dirección, mapa y contacto propios; vacíos = los del restaurante. */
  address: Address;
  mapUrl: string | null;
  bookingContact: BookingContact;
  schedule: ScheduleDay[];
  /** Lo último publicado; `null` si nunca se publicó. */
  publishedSnapshot: Partial<Pick<Space, 'name' | 'hero' | 'manifesto' | 'descriptor' | 'coverGradient' | 'schedule' | 'gallery' | 'scheduleTexts' | 'address' | 'mapUrl' | 'bookingContact'>> | null;
  galleryCount: number;
  dishesCount: number;
  winesCount: number;
  completePercent: number;
  lastEditedAt: string;
}

// ─── Menu ────────────────────────────────────────────────────────
/** Platos y bebidas tienen la misma forma; la categoría dice de qué carta es. */
export type DishKind = 'dish' | 'drink' | 'custom';
export interface DishCategory {
  id: string;
  spaceId: string;
  name: I18nString;
  order: number;
  kind: DishKind;
  partId: string | null;
}
export interface MenuPart {
  id: string;
  spaceId: string;
  name: I18nString;
  order: number;
}
export interface Dish {
  id: string;
  spaceId: string;
  categoryId: string;
  restaurantSlug: string;
  restaurantName: string;
  categoryName: string;
  kind: DishKind;
  name: I18nString;
  note: I18nText;
  price: number | null;
  order: number;
  active: boolean;
  localesFilled: LocaleCode[];
  imageAssetId: string | null;
  imageGradient: string;
  /** Códigos de `ALLERGENS` (14 de la UE). `null` = sin informar; `[]` = no contiene ninguno. */
  allergens: string[] | null;
}
export interface WineCategory {
  id: string;
  spaceId: string;
  name: I18nString;
  order: number;
}
export interface Wine {
  id: string;
  spaceId: string;
  categoryId: string;
  restaurantSlug: string;
  restaurantName: string;
  categoryName: string;
  name: string;
  region: string | null;
  note: I18nText;
  priceGlass: number | null;
  priceBottle: number | null;
  order: number;
  active: boolean;
  localesFilled: LocaleCode[];
  imageGradient: string;
}

// ─── Media ───────────────────────────────────────────────────────
export type MediaUsage = 'hero' | 'gallery' | 'dish' | 'unused';

export interface MediaAsset {
  id: string;
  name: string;
  r2Key: string;
  publicUrl: string;
  posterUrl: string | null;
  mimeType: string;
  sizeKb: number;
  width: number | null;
  height: number | null;
  usage: MediaUsage;
  hasAltText: boolean;
  altText: I18nString;
  restaurantSlug: string | null;
  restaurantName: string | null;
  uploadedBy: string | null;
  createdAt: string;
}

/** Dónde se usa una imagen: platos con esa foto y espacios con esa portada. */
export type RestaurantMediaUse = 'logo' | 'favicon' | 'appIcon' | 'seo' | 'about' | 'groups' | 'homeBlock';
export interface MediaReferences {
  dishes: Array<{ id: string; name: I18nString }>;
  /** Espacios que la usan de portada. */
  spaces: Array<{ id: string; name: string }>;
  /** Espacios que la tienen en la galería. */
  galleries: Array<{ id: string; name: string }>;
  /** Sitios de la ficha del restaurante donde se usa. */
  restaurant: RestaurantMediaUse[];
  /** Eventos de la agenda que la usan. */
  events?: Array<{ id: string; title: I18nString }>;
  /** Sale en la web publicada: no se puede borrar hasta publicar sin ella. */
  published?: boolean;
}

// ─── Legal pages ─────────────────────────────────────────────────
export type LegalPageType = 'legal-notice' | 'privacy' | 'cookies';
export interface LegalPage {
  id: string;
  type: LegalPageType;
  title: I18nString;
  /** Markdown por idioma. */
  content: I18nText;
  /** "YYYY-MM-DD". */
  lastUpdated: string | null;
  updatedAt: string;
}

// ─── Agenda (eventos) ────────────────────────────────────────────
export type SiteEventState = 'draft' | 'published';
/** Reservar (sin enlace = el de reservas del local), más información, entradas o llamar. */
export type SiteEventButtonKind = 'book' | 'info' | 'tickets' | 'call';
/** Fechas `YYYY-MM-DD` y horas `HH:MM` de pared, en la hora del restaurante. */
export interface SiteEvent {
  id: string;
  /** null = todo el restaurante. */
  spaceId: string | null;
  title: I18nString;
  description: I18nText;
  imageAssetId: string | null;
  startDate: string | null;
  startTime: string | null;
  endDate: string | null;
  endTime: string | null;
  allDay: boolean;
  buttonKind: SiteEventButtonKind | null;
  buttonUrl: string | null;
  /** `published` = sale en la web hasta que termina; no espera a «Publicar cambios». */
  state: SiteEventState;
  ended: boolean;
  ongoing: boolean;
  publishedAt: string | null;
  updatedAt: string;
}
export type SiteEventInput = Partial<Omit<SiteEvent, 'id' | 'ended' | 'ongoing' | 'publishedAt' | 'updatedAt'>>;

// ─── Tareas pendientes ───────────────────────────────────────────
/** Parte de la ficha del restaurante donde está el texto. */
export type RestaurantArea = 'content' | 'uiTexts' | 'search';
type SpaceRef = { spaceId: string; spaceName: string };
export type TaskTarget =
  | { kind: 'restaurant'; area?: RestaurantArea }
  | ({ kind: 'space' } & SpaceRef)
  | ({ kind: 'menu'; menu: 'dishes' | 'drinks' | 'wines' } & SpaceRef)
  | { kind: 'legal'; legalType: LegalPageType }
  | { kind: 'media' };
/** Lo que le falta al contenido guardado de un restaurante. */
export type PendingTask =
  /** Textos que están en unos idiomas activos y en otros no. */
  | { type: 'translations'; target: TaskTarget; count: number; locales: LocaleCode[]; examples: string[] }
  /** Fotos en uso sin descripción en algún idioma activo. */
  | { type: 'image_descriptions'; target: { kind: 'media' }; count: number; locales: LocaleCode[] }
  /** Espacio sin ningún turno: la web lo enseña como cerrado toda la semana. */
  | { type: 'no_schedule'; target: { kind: 'space' } & SpaceRef }
  | { type: 'required'; target: { kind: 'restaurant' }; items: PublishRequirement[] }
  /** Nunca publicado, o con cambios guardados que la web aún no enseña. */
  | { type: 'unpublished'; target: { kind: 'restaurant' } | ({ kind: 'space' } & SpaceRef); neverPublished: boolean };

export interface PublishRequirement {
  label: string;
  field: string;
  space?: { id: string; name: string };
}

// ─── Estado de la web ────────────────────────────────────────────
export type SiteState =
  /** La web enseña lo último publicado. */
  | 'up_to_date'
  /** Hay cambios que la web aún no enseña y se pidió regenerarla hace poco. */
  | 'updating'
  /** Hay cambios que la web no enseña y ya debería haberse regenerado. */
  | 'outdated'
  /** No se ha podido leer la web. */
  | 'unknown'
  /** El restaurante no se ha publicado nunca. */
  | 'unpublished';
export interface SiteStatus {
  state: SiteState;
  siteUrl: string | null;
  builtAt: string | null;
  lastRebuildAt: string | null;
  /** Si la última petición de regenerar fue aceptada; `null` si no se ha pedido nunca. */
  lastRebuildOk: boolean | null;
  /** Sin hook, la web no se regenera sola. */
  canRebuild: boolean;
}

// ─── Sitio publicado (lectura pública, sin sesión) ───────────────
export interface PublishedMedia {
  url: string;
  width: number | null;
  height: number | null;
  mimeType: string;
  alt: I18nString;
  posterUrl?: string;
}
export interface PublishedDish {
  id: string;
  name: I18nString;
  note: I18nText;
  price: number | null;
  imageAssetId: string | null;
  /** Falta en copias publicadas antes de los alérgenos (= sin informar). */
  allergens?: string[] | null;
}
export interface PublishedWine {
  id: string;
  name: string;
  region: string | null;
  note: I18nText;
  priceGlass: number | null;
  priceBottle: number | null;
}
export interface PublishedSpace extends Pick<Space,
  'id' | 'slug' | 'type' | 'isDefault' | 'name' | 'hero' | 'manifesto' | 'descriptor' | 'coverGradient'
  | 'gallery' | 'scheduleTexts' | 'address' | 'mapUrl' | 'bookingContact'> {
  /** Los siete días, de lunes a domingo; sin turnos = cerrado. */
  schedule: ScheduleDay[];
  /** Solo platos activos; las categorías sin ninguno no salen. */
  dishCategories: { id: string; name: I18nString; dishes: PublishedDish[] }[];
  /** Carta de bebidas: misma forma que la de platos. */
  drinkCategories: { id: string; name: I18nString; drinks: PublishedDish[] }[];
  wineCategories: { id: string; name: I18nString; wines: PublishedWine[] }[];
  menuParts?: { id: string; name: I18nString; categories: { id: string; name: I18nString; items: PublishedDish[] }[] }[];
  /** Menú del día: sale en vivo (no espera a «Publicar»). Sin menú activo, no viene. */
  dailyMenu?: PublishedDailyMenu;
}
/** Lo que una landing necesita para construirse: solo lo publicado. */
export interface PublishedSite {
  restaurant: Pick<Restaurant, RestaurantContentKey | 'slug' | 'defaultLocale' | 'activeLocales'> & {
    /** Los idiomas activos con su nombre; el principal primero. */
    locales: { code: LocaleCode; name: string }[];
    publishedAt: string | null;
  };
  /** Solo los espacios publicados, en su orden. */
  spaces: PublishedSpace[];
  legalPages: Pick<LegalPage, 'type' | 'title' | 'content' | 'lastUpdated'>[];
  /** Agenda: publicados y sin terminar, por fecha. Sale en vivo (no espera a «Publicar»). Falta en respuestas antiguas. */
  events?: PublishedEvent[];
  /** Por id de imagen. Un id que no esté aquí es una imagen que ya no existe. */
  media: Record<string, PublishedMedia>;
}
export type DailyMenuCourseKind = 'first' | 'second' | 'dessert' | 'drink' | 'custom';
export type DailyMenuWeekDay = 'Mo' | 'Tu' | 'We' | 'Th' | 'Fr' | 'Sa' | 'Su';
export interface DailyMenuItem { name: I18nString; note?: I18nText; allergens: string[] | null }
/** `name` solo en los de tipo `custom`; los demás llevan el nombre fijo de cada idioma. */
export interface DailyMenuCourse { kind: DailyMenuCourseKind; name?: I18nString; items: DailyMenuItem[] }
/** `price` null = el del menú. */
export interface DailyMenuDay { price: number | null; courses: DailyMenuCourse[] }
export interface DailyMenuContent {
  enabled: boolean;
  name: I18nString;
  price: number | null;
  includes: I18nText;
  note: I18nText;
  /** `HH:MM`; los dos vacíos = todo el día. */
  serveFrom: string | null;
  serveTo: string | null;
  /** Día sin platos (o null) = ese día no hay menú. */
  days: Partial<Record<DailyMenuWeekDay, DailyMenuDay | null>>;
}
export interface DailyMenu extends DailyMenuContent {
  spaceId: string;
  updatedAt: string | null;
}
export type PublishedDailyMenu = Omit<DailyMenuContent, 'enabled'>;

export interface PublishedEvent {
  id: string;
  spaceId: string | null;
  title: I18nString;
  description: I18nText;
  imageAssetId: string | null;
  startDate: string;
  startTime: string | null;
  endDate: string;
  endTime: string | null;
  allDay: boolean;
  /** `book` sin `url` = el enlace de reservas (o el teléfono) del restaurante. */
  button: { kind: SiteEventButtonKind; url: string | null } | null;
}

export interface UploadUrlResponse {
  mediaId: string;
  uploadUrl: string;
  publicUrl: string;
  r2Key: string;
  expiresIn: number;
  posterUploadUrl?: string;
}

export interface StorageUsage {
  usedBytes: number;
  quotaBytes: number;
}
