import { describe, expect, it } from 'vitest';
import { publishRequirements, PublishRequirementsMissingError } from '@/core/site/domain';

const es = (t: string) => ({ es: t });

const restaurant = (over: Record<string, unknown> = {}) => ({
  defaultLocaleCode: 'es',
  acceptsBookings: false,
  contact: { phone: '930 000 000' },
  address: { street: 'Montserrat 15', postalCode: '08001', city: 'Barcelona', country: 'España' },
  mapUrl: 'https://maps.google.com/x',
  homeBlocks: [{ id: 'b', title: es('Terraza'), text: es('Al sol'), imageAssetId: 'm1', ctaText: es('Ver'), ctaHref: '/terraza' }],
  about: { eyebrow: es('Historia'), title: es('Desde 1990'), body: es('Texto'), imageAssetIds: ['m2'] },
  groups: { enabled: false },
  faq: { title: es('Dudas'), items: [{ id: 'q1', question: es('¿A?'), answer: es('Sí') }, { id: 'q2', question: es('¿B?'), answer: es('No') }] },
  seo: { title: es('Bar'), description: es('Un bar'), imageAssetId: 'm3' },
  branding: { logoAssetId: 'm4' },
  business: { paymentMethods: ['cash'], extraServices: ['terraza'] },
  uiTexts: {},
  ...over
}) as never;
const space = (over: Record<string, unknown> = {}) => ({
  id: 's1', name: 'Comedor', order: 0,
  hero: { title: es('Cocina'), subtitle: es('Casera'), cta: es('Llamar'), note: es('Abierto'), imageAssetId: 'h1' },
  manifesto: { text: es('Presentación') },
  gallery: ['g1', 'g2', 'g3'],
  ...over
}) as never;
const legal = ['legal-notice', 'privacy', 'cookies'].map(type => ({ type, title: es('T'), content: es('Texto') })) as never[];

const fields = (list: { field: string }[]) => list.map(r => r.field);
const check = (r = restaurant(), s = [space()], l = legal) => fields(publishRequirements(r, s, l));

describe('lo que hace falta para publicar', () => {
  it('una web completa no pide nada', () => {
    expect(check()).toEqual([]);
  });

  it('al menos un espacio, y cada uno con su portada, presentación y 3 fotos', () => {
    expect(check(restaurant(), [])).toEqual(['spaces']);
    const missing = publishRequirements(restaurant(), [space({ hero: { title: { en: 'Kitchen' } }, manifesto: {}, gallery: ['g1'] })], legal);
    expect(missing[0]).toEqual({ label: 'Comedor: foto de la portada', field: 'hero.imageAssetId', space: { id: 's1', name: 'Comedor' } });
    expect(fields(missing)).toEqual(['hero.imageAssetId', 'hero.title', 'hero.subtitle', 'hero.cta', 'manifesto.text', 'hero.note', 'gallery']);
  });

  it('un espacio oculto no pide nada; hace falta al menos uno visible', () => {
    const hidden = space({ id: 's2', name: 'Terraza', visible: false, hero: {}, manifesto: {}, gallery: [] });
    expect(check(restaurant(), [space(), hidden])).toEqual([]);
    expect(check(restaurant(), [hidden])).toEqual(['spaces']);
  });

  it('bloques destacados: al menos 1 completo, con uno o con varios espacios', () => {
    const two = [space(), space({ id: 's2', name: 'Terraza' })];
    expect(check(restaurant({ homeBlocks: [] }))).toEqual(['homeBlocks']);
    expect(check(restaurant({ homeBlocks: [] }), two)).toEqual(['homeBlocks']);
    expect(check(restaurant({ homeBlocks: [{ id: 'b', title: es('T') }] }))).toEqual(['homeBlocks.0.text', 'homeBlocks.0.imageAssetId', 'homeBlocks.0.ctaText', 'homeBlocks.0.ctaHref']);
    expect(check(restaurant({ homeBlocks: [{ id: 'b', title: es('T'), text: es('X'), imageAssetId: 'm', ctaText: es('Ver'), ctaHref: 'section:menu' }] }))).toEqual([]);
  });

  it('página de inicio: sobre nosotros con foto, y 2 preguntas con título', () => {
    expect(check(restaurant({ about: { eyebrow: es('a'), title: es('b'), body: es('c'), imageAssetIds: [] } }))).toEqual(['about.imageAssetIds']);
    expect(check(restaurant({ faq: { items: [{ id: 'q', question: es('¿A?'), answer: {} }] } }))).toEqual(['faq.title', 'faq.items', 'faq.items.0.answer']);
  });

  it('grupos: desactivada no pide nada; activada, todo menos el texto pequeño, con 1 ventaja y 1 punto', () => {
    expect(check(restaurant({ groups: { enabled: false, title: {} } }))).toEqual([]);
    expect(check(restaurant({ groups: { enabled: true } }))).toEqual(['groups.title', 'groups.cta', 'groups.imageAssetId', 'groups.features', 'groups.highlights']);
    const complete = { enabled: true, title: es('Eventos'), cta: es('Llamar'), imageAssetId: 'g', features: [{ id: 'f', icon: 'users', label: es('120'), text: {} }], highlights: [{ id: 'h', text: es('Terraza') }] };
    expect(check(restaurant({ groups: complete }))).toEqual(['groups.features.0.text']);
    expect(check(restaurant({ groups: { title: es('Eventos') } }))).toContain('groups.cta');
  });

  it('contacto: dirección, mapa, teléfono o WhatsApp; con reservas, destino y textos del formulario', () => {
    expect(check(restaurant({ contact: {}, address: {}, mapUrl: null }))).toEqual(['address.street', 'address.postalCode', 'address.city', 'address.country', 'mapUrl', 'contact.phone']);
    expect(check(restaurant({ contact: { whatsapp: '+34 600' } }))).toEqual([]);
    expect(check(restaurant({ acceptsBookings: true }))).toEqual(['contact.email', 'uiTexts.form.title', 'uiTexts.form.intro']);
    expect(check(restaurant({ acceptsBookings: true, contact: { phone: '1', bookingUrl: 'https://x.test' }, uiTexts: { form: { title: es('Reserva'), intro: es('Ven') } } }))).toEqual([]);
  });

  it('google y buscadores: todo menos el precio medio', () => {
    expect(check(restaurant({ seo: {}, branding: {}, business: {} }))).toEqual(['seo.title', 'seo.description', 'seo.imageAssetId', 'branding.logoAssetId', 'business.paymentMethods', 'business.extraServices']);
  });

  it('los tres textos legales', () => {
    expect(check(restaurant(), [space()], [])).toEqual(['legal.legal-notice', 'legal.privacy', 'legal.cookies']);
  });

  it('el error lleva la lista', () => {
    const err = new PublishRequirementsMissingError([{ label: 'Teléfono o WhatsApp', field: 'contact.phone' }]);
    expect(err).toMatchObject({ code: 'PUBLISH_REQUIREMENTS_MISSING', status: 400, details: [{ field: 'contact.phone' }] });
  });
});
