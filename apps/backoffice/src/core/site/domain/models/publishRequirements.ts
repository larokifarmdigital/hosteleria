import { DomainError, type I18nValue } from '@/core/shared/domain';
import { groupsEnabled, type Restaurant } from '@/core/restaurants/domain';
import type { Space } from '@/core/spaces/domain';
import { LEGAL_PAGE_TYPES, type LegalPage } from '@/core/legal/domain';

/** Mínimos para no publicar con huecos. Solo mira el idioma principal; el resto lo cubren las traducciones. */
export interface PublishRequirement {
  label: string;
  /** Ruta del campo en el editor («Ir al campo»), o `spaces` / `legal.<tipo>` para secciones enteras. */
  field: string;
  space?: { id: string; name: string };
}

export const MIN_FAQ_ITEMS = 2;
export const MIN_GALLERY_ITEMS = 3;

const LEGAL_NAMES: Record<string, string> = { 'legal-notice': 'Aviso legal', privacy: 'Política de privacidad', cookies: 'Política de cookies' };

const has = (v: I18nValue | undefined | null, locale: string) => Boolean(v?.[locale]?.trim());
const filled = (v: string | null | undefined) => Boolean(v?.trim());

export function publishRequirements(r: Restaurant, allSpaces: Space[], legalPages: LegalPage[] = []): PublishRequirement[] {
  const spaces = allSpaces.filter(s => s.visible !== false);
  const lang = r.defaultLocaleCode;
  const out: PublishRequirement[] = [];
  const need = (ok: boolean, label: string, field: string, space?: Space) => {
    if (!ok) out.push({ label, field, ...(space ? { space: { id: space.id, name: space.name } } : {}) });
  };

  const blocks = r.homeBlocks ?? [];
  need(blocks.length > 0, 'Bloques destacados: al menos 1', 'homeBlocks');
  blocks.forEach((b, i) => {
    const n = `Bloque ${i + 1}`;
    need(has(b.title, lang), `${n}: título`, `homeBlocks.${i}.title`);
    need(has(b.text, lang), `${n}: texto`, `homeBlocks.${i}.text`);
    need(filled(b.imageAssetId), `${n}: foto`, `homeBlocks.${i}.imageAssetId`);
    need(has(b.ctaText, lang), `${n}: texto del botón`, `homeBlocks.${i}.ctaText`);
    need(filled(b.ctaHref), `${n}: a dónde lleva el botón`, `homeBlocks.${i}.ctaHref`);
  });

  const about = r.about ?? {};
  need(has(about.eyebrow, lang), 'Sobre nosotros: texto pequeño', 'about.eyebrow');
  need(has(about.title, lang), 'Sobre nosotros: título', 'about.title');
  need(has(about.body, lang), 'Sobre nosotros: texto', 'about.body');
  need((about.imageAssetIds?.length ?? 0) > 0, 'Sobre nosotros: al menos 1 foto', 'about.imageAssetIds');

  const g = r.groups ?? {};
  if (groupsEnabled(g)) {
    need(has(g.title, lang), 'Grupos: título', 'groups.title');
    need(has(g.cta, lang), 'Grupos: texto del botón', 'groups.cta');
    need(filled(g.imageAssetId), 'Grupos: foto', 'groups.imageAssetId');
    need((g.features?.length ?? 0) > 0, 'Grupos: al menos 1 ventaja con icono', 'groups.features');
    g.features?.forEach((f, i) => {
      need(has(f.label, lang), `Grupos: título de la ventaja ${i + 1}`, `groups.features.${i}.label`);
      need(has(f.text, lang), `Grupos: texto de la ventaja ${i + 1}`, `groups.features.${i}.text`);
    });
    need((g.highlights?.length ?? 0) > 0, 'Grupos: al menos 1 punto destacado', 'groups.highlights');
    g.highlights?.forEach((h, i) => need(has(h.text, lang), `Grupos: punto destacado ${i + 1}`, `groups.highlights.${i}.text`));
  }

  const faq = r.faq ?? {};
  need(has(faq.title, lang), 'Preguntas frecuentes: título', 'faq.title');
  need((faq.items?.length ?? 0) >= MIN_FAQ_ITEMS, `Preguntas frecuentes: al menos ${MIN_FAQ_ITEMS} preguntas`, 'faq.items');
  faq.items?.forEach((q, i) => {
    need(has(q.question, lang), `Preguntas frecuentes: pregunta ${i + 1}`, `faq.items.${i}.question`);
    need(has(q.answer, lang), `Preguntas frecuentes: respuesta ${i + 1}`, `faq.items.${i}.answer`);
  });

  need(spaces.length > 0, 'Al menos 1 espacio visible en la web', 'spaces');
  for (const s of [...spaces].sort((a, b) => a.order - b.order)) {
    const n = s.name;
    need(filled(s.hero?.imageAssetId), `${n}: foto de la portada`, 'hero.imageAssetId', s);
    need(has(s.hero?.title, lang), `${n}: título de la portada`, 'hero.title', s);
    need(has(s.hero?.subtitle, lang), `${n}: subtítulo de la portada`, 'hero.subtitle', s);
    need(has(s.hero?.cta, lang), `${n}: texto del botón de la portada`, 'hero.cta', s);
    need(has(s.manifesto?.text, lang), `${n}: texto de presentación`, 'manifesto.text', s);
    need(has(s.hero?.note, lang), `${n}: texto breve de la presentación`, 'hero.note', s);
    need((s.gallery?.length ?? 0) >= MIN_GALLERY_ITEMS, `${n}: al menos ${MIN_GALLERY_ITEMS} fotos en la galería`, 'gallery', s);
  }

  const a = r.address ?? {};
  need(filled(a.street), 'Dirección: calle y número', 'address.street');
  need(filled(a.postalCode), 'Dirección: código postal', 'address.postalCode');
  need(filled(a.city), 'Dirección: ciudad', 'address.city');
  need(filled(a.country), 'Dirección: país', 'address.country');
  need(filled(r.mapUrl), 'Mapa de Google', 'mapUrl');
  need(filled(r.contact?.phone) || filled(r.contact?.whatsapp), 'Teléfono o WhatsApp', 'contact.phone');
  if (r.acceptsBookings) {
    need(filled(r.contact?.email) || filled(r.contact?.bookingUrl), 'Reservas: email (llegan ahí) o enlace para reservar', 'contact.email');
    need(has(r.uiTexts?.form?.title, lang), 'Reservas: título del formulario', 'uiTexts.form.title');
    need(has(r.uiTexts?.form?.intro, lang), 'Reservas: texto de entrada del formulario', 'uiTexts.form.intro');
  }

  need(has(r.seo?.title, lang), 'Google: título', 'seo.title');
  need(has(r.seo?.description, lang), 'Google: descripción', 'seo.description');
  need(filled(r.seo?.imageAssetId), 'Google: imagen al compartir', 'seo.imageAssetId');
  need(filled(r.branding?.logoAssetId), 'Icono de la web', 'branding.logoAssetId');
  need((r.business?.paymentMethods?.length ?? 0) > 0, 'Formas de pago: al menos 1', 'business.paymentMethods');
  need((r.business?.extraServices?.length ?? 0) > 0, 'Servicios: al menos 1', 'business.extraServices');

  for (const type of LEGAL_PAGE_TYPES) {
    const page = legalPages.find(p => p.type === type);
    need(Boolean(page && has(page.title, lang) && has(page.content, lang)), `${LEGAL_NAMES[type]}: texto`, `legal.${type}`);
  }

  return out;
}

export class PublishRequirementsMissingError extends DomainError {
  readonly code = 'PUBLISH_REQUIREMENTS_MISSING';
  readonly status = 400;
  readonly details: PublishRequirement[];
  constructor(missing: PublishRequirement[]) {
    super(`No se puede publicar: ${missing.length === 1 ? 'falta 1 dato' : `faltan ${missing.length} datos`} (${missing.map(m => m.label).join(', ')}).`);
    this.name = 'PublishRequirementsMissingError';
    this.details = missing;
  }
}
