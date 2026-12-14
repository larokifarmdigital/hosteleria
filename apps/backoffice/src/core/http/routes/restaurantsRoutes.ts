import { HTTPException } from 'hono/http-exception';
import { Hono } from 'hono';
import { validate } from '../validate';
import { z } from 'zod';
import { requireAuth, requireAdmin, requireRestaurant } from '../middleware/authMiddleware';
import { requestSiteRebuild } from '../middleware/rebuildSite';
import { cacheHeaders, noCache } from '../middleware/cache';
import { PREVIEW_TOKEN_HOURS, signPreviewToken } from '@/core/site';
import { restaurantToDto } from '../dto/restaurantDto';
import {
  RestaurantNotFoundError,
  restaurantMediaUses,
  GROUP_FEATURE_ICONS,
  SOCIAL_NETWORKS,
  type SocialNetwork,
  PAYMENT_METHODS,
  EXTRA_SERVICES,
  UI_TEXT_KEYS,
  type Restaurant,
  type RestaurantContent,
  type PatchRestaurantInput
} from '@/core/restaurants';
import { assertMediaInRestaurant } from '../accessControl';
import { addressSchema, i18nSchema, assetIdSchema } from '../schemas';
import type { AppBindings } from '../types';
import { CONTENT_LIMITS } from '@/core/shared/domain';

export function createRestaurantsRoutes() {
  const app = new Hono<AppBindings>();

  app.get('/', requireAuth, cacheHeaders({ maxAge: 30, swr: 120 }), async (c) => {
    const user = c.get('user')!;
    const list = await c.get('container').restaurants.list.execute(user);
    const urls = await c.get('container').media.urls.execute(list.map(r => r.branding?.logoAssetId ?? ''));
    return c.json({ restaurants: list.map(r => restaurantToDto(r, user, { logoUrl: urls[r.branding?.logoAssetId ?? ''] })) });
  });

  app.get('/:slug', requireAuth, requireRestaurant('slug'), cacheHeaders({ maxAge: 30, swr: 120 }), async (c) => {
    const r = await c.get('container').restaurants.get.execute(c.req.param('slug'));
    return c.json({ restaurant: await toDtoWithLogo(c.get('container').media.urls, r, c.get('user')!) });
  });

  // Lo que le falta al contenido: traducciones, horarios, descripciones de fotos y publicación.
  app.get('/:slug/pending', requireAuth, requireRestaurant('slug'), async (c) => {
    const tasks = await c.get('container').restaurants.pendingTasks.execute(c.req.param('slug'));
    return c.json({ tasks });
  });

  // Enlace de vista previa a /preview/ de la web real (24 h, sin sesión, se puede pasar al cliente).
  app.post('/:slug/preview-link', requireAuth, requireRestaurant('slug'), noCache, async (c) => {
    const slug = c.req.param('slug');
    const container = c.get('container');
    const r = await container.restaurants.get.execute(slug);
    const base = container.config.previewWebUrl ?? (r.domain ? (/^https?:\/\//.test(r.domain) ? r.domain : `https://${r.domain}`) : null);
    if (!base) throw new HTTPException(409, { message: 'PREVIEW_NO_DOMAIN' });
    // 401 = enlace caducado; 404 = esa web aún no tiene desplegada la vista previa.
    const probe = await fetch(`${base.replace(/\/$/, '')}/preview/`, { redirect: 'manual', signal: AbortSignal.timeout(5000) }).catch(() => null);
    if (!probe) throw new HTTPException(502, { message: 'PREVIEW_UNREACHABLE' });
    if (probe.status === 404) throw new HTTPException(409, { message: 'PREVIEW_NOT_DEPLOYED' });
    const expiresAt = new Date(Date.now() + PREVIEW_TOKEN_HOURS * 3600_000);
    const token = signPreviewToken(slug, expiresAt, container.config.previewSecret);
    return c.json({ url: `${base.replace(/\/$/, '')}/preview/?token=${encodeURIComponent(token)}`, expiresAt: expiresAt.toISOString() });
  });

  // ¿Enseña la web lo último publicado?
  app.get('/:slug/site-status', requireAuth, requireRestaurant('slug'), async (c) => {
    return c.json({ site: await c.get('container').public.siteStatus.execute(c.req.param('slug')) });
  });

  // Pide regenerar la web a mano, por si un build falló o se quedó a medias.
  app.post('/:slug/rebuild', requireAuth, requireRestaurant('slug'), async (c) => {
    const slug = c.req.param('slug');
    await requestSiteRebuild(c, { restaurantSlug: slug });
    return c.json({ site: await c.get('container').public.siteStatus.execute(slug) });
  });

  // Publica a la vez la ficha y todos los espacios con cambios: un solo botón para toda la web.
  app.post('/:slug/publish', requireAuth, requireRestaurant('slug'), async (c) => {
    const user = c.get('user')!;
    const slug = c.req.param('slug');
    const published = await c.get('container').restaurants.publishAll.execute(slug, user.id);
    // La web pasa a ser lo que hay ahora en el backoffice: también la carta, los legales y los espacios.
    const { changed } = await c.get('container').public.saveCopy.execute(slug, user.id);
    if (changed || published.restaurant || published.spaces.length > 0) c.set('rebuild', { restaurantSlug: slug });
    const r = await c.get('container').restaurants.get.execute(slug);
    return c.json({ published, restaurant: await toDtoWithLogo(c.get('container').media.urls, r, user) });
  });

  // Qué ha cambiado desde el último «Publicar» en carta, vinos, legales y espacios (marcas «Sin publicar»).
  app.get('/:slug/changes', requireAuth, requireRestaurant('slug'), noCache, async (c) => {
    return c.json({ changes: await c.get('container').restaurants.changes.execute(c.req.param('slug')) });
  });

  // «Recuperar» un plato, bebida o vino borrado que sigue en la web publicada.
  app.post('/:slug/restore', requireAuth, requireRestaurant('slug'),
    validate('json', z.object({ kind: z.enum(['dish', 'wine']), id: z.string().min(1) })),
    async (c) => {
      const { kind, id } = c.req.valid('json');
      await c.get('container').restaurants.restoreRow.execute(c.req.param('slug'), kind, id);
      return c.json({ ok: true });
    }
  );

  // Descartar todo: el backoffice vuelve a ser la web publicada.
  app.post('/:slug/discard-all', requireAuth, requireRestaurant('slug'), async (c) => {
    const user = c.get('user')!;
    const slug = c.req.param('slug');
    await c.get('container').restaurants.discardAll.execute(slug, user.id);
    const r = await c.get('container').restaurants.get.execute(slug);
    return c.json({ restaurant: await toDtoWithLogo(c.get('container').media.urls, r, user) });
  });

  app.post('/', requireAdmin, validate('json', createSchema), async (c) => {
    const r = await c.get('container').restaurants.create.execute(c.req.valid('json'));
    return c.json({ restaurant: await toDtoWithLogo(c.get('container').media.urls, r, c.get('user')!) }, 201);
  });

  app.patch('/:slug', requireAuth, requireRestaurant('slug'), validate('json', patchSchema), async (c) => {
    const user = c.get('user')!;
    const slug = c.req.param('slug');
    const body = c.req.valid('json');
    // El hook es una URL a la que el api llama por su cuenta: solo la fija un administrador.
    if (body.rebuildHookUrl !== undefined && user.role !== 'admin') throw new HTTPException(403, { message: 'ADMIN_REQUIRED' });
    const current = await c.get('container').restaurants.get.execute(slug);
    // De la dirección dependen la URL canónica de la web y a dónde llama el api al comprobarla.
    // El formulario la reenvía sin cambios en cada guardado: solo se rechaza si cambia.
    if (body.domain !== undefined && body.domain !== current.domain && user.role !== 'admin') {
      throw new HTTPException(403, { message: 'ADMIN_REQUIRED' });
    }
    if (body.state === 'published') c.set('rebuild', { restaurantSlug: slug });
    const mediaIds = [...new Set(restaurantMediaUses(body as Partial<RestaurantContent>).map(u => u.assetId))];
    for (const id of mediaIds) await assertMediaInRestaurant(c, id, current.id);
    await c.get('container').restaurants.patch.execute(slug, body as PatchRestaurantInput, user.id);
    if (body.state === 'published') await c.get('container').public.saveCopy.execute(slug, user.id);
    const r = await c.get('container').restaurants.get.execute(slug);
    return c.json({ restaurant: await toDtoWithLogo(c.get('container').media.urls, r, user) });
  });

  app.post('/:slug/discard', requireAuth, requireRestaurant('slug'), async (c) => {
    const user = c.get('user')!;
    const slug = c.req.param('slug');
    await c.get('container').restaurants.discard.execute(slug, user.id);
    const r = await c.get('container').restaurants.get.execute(slug);
    if (!r) throw new RestaurantNotFoundError(slug);
    return c.json({ restaurant: await toDtoWithLogo(c.get('container').media.urls, r, user) });
  });

  app.delete('/:slug', requireAdmin, async (c) => {
    const slug = c.req.param('slug');
    await c.get('container').restaurants.delete.execute(slug);
    await c.get('container').public.refreshSiteFile.remove(slug)
      .catch(err => console.error('[restaurants] no se pudo borrar lo publicado de', slug, err instanceof Error ? err.message : err));
    return c.json({ ok: true });
  });

  return app;
}

async function toDtoWithLogo(
  mediaUrls: { execute(ids: string[]): Promise<Record<string, string>> },
  r: Restaurant,
  user: Parameters<typeof restaurantToDto>[1]
) {
  const logoId = r.branding?.logoAssetId ?? '';
  const urls = logoId ? await mediaUrls.execute([logoId]) : {};
  return restaurantToDto(r, user, { logoUrl: urls[logoId] });
}

const contactSchema = z.object({
  phone: z.string().optional(),
  whatsapp: z.string().optional(),
  email: z.string().email().optional().or(z.literal('')),
  web: z.string().url().optional().or(z.literal('')),
  bookingUrl: z.string().url().max(500).optional().or(z.literal(''))
}).partial();

const socialUrl = z.string().url().max(500).optional().or(z.literal(''));
const socialsSchema = z.object(
  Object.fromEntries(SOCIAL_NETWORKS.map(n => [n, socialUrl])) as Record<SocialNetwork, typeof socialUrl>
).partial();

const createSchema = z.object({
  slug: z.string().min(2).max(64).regex(/^[a-z0-9-]+$/, 'slug: minúsculas, dígitos y guiones'),
  name: z.string().min(1).max(120),
  domain: z.string().min(1).max(255),
  logoInitial: z.string().max(3).default(''),
  defaultLocaleCode: z.string().min(2).max(5),
  activeLocaleCodes: z.array(z.string().min(2).max(5)).min(1)
});

/** Identificador de un elemento de lista; lo pone el cliente para poder reordenar. */
const itemIdSchema = z.string().min(1).max(40);

function uiTextGroupSchema<G extends keyof typeof UI_TEXT_KEYS>(group: G) {
  const shape = Object.fromEntries(UI_TEXT_KEYS[group].map(key => [key, i18nSchema.optional()]));
  return z.object(shape).strict();
}

const patchSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  domain: z.string().min(1).max(255).optional(),
  logoInitial: z.string().max(3).optional(),
  coverGradient: z.string().optional(),
  state: z.enum(['published', 'draft', 'warnings', 'new']).optional(),
  acceptsBookings: z.boolean().optional(),
  showSocials: z.boolean().optional(),
  address: addressSchema.optional(),
  contact: contactSchema.optional(),
  socials: socialsSchema.optional(),
  defaultLocaleCode: z.string().min(2).max(5).optional(),
  activeLocaleCodes: z.array(z.string().min(2).max(5)).min(1).optional(),
  timezone: z.string().min(1).max(64).optional(),
  rebuildHookUrl: z.string().url().nullable().optional(),
  seo: z.object({
    title: i18nSchema.optional(),
    description: i18nSchema.optional(),
    imageAssetId: assetIdSchema.optional()
  }).optional(),
  foundedYear: z.number().int().min(1500).max(2100).nullable().optional(),
  branding: z.object({
    logoAssetId: assetIdSchema.optional(),
    faviconAssetId: assetIdSchema.optional(),
    appIconAssetId: assetIdSchema.optional(),
    iconBackground: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional().or(z.literal(''))
  }).optional(),
  homeBlocks: z.array(z.object({
    id: itemIdSchema,
    title: i18nSchema.optional(),
    text: i18nSchema.optional(),
    imageAssetId: assetIdSchema.optional(),
    ctaText: i18nSchema.optional(),
    ctaHref: z.string().max(500).optional()
  })).max(CONTENT_LIMITS.homeBlocks).optional(),
  about: z.object({
    eyebrow: i18nSchema.optional(),
    title: i18nSchema.optional(),
    body: i18nSchema.optional(),
    imageAssetIds: z.array(assetIdSchema).max(CONTENT_LIMITS.aboutPhotos).optional()
  }).optional(),
  groups: z.object({
    enabled: z.boolean().optional(),
    eyebrow: i18nSchema.optional(),
    title: i18nSchema.optional(),
    cta: i18nSchema.optional(),
    imageAssetId: assetIdSchema.optional(),
    highlights: z.array(z.object({ id: itemIdSchema, text: i18nSchema.optional() })).max(CONTENT_LIMITS.groupHighlights).optional(),
    features: z.array(z.object({
      id: itemIdSchema,
      icon: z.enum(GROUP_FEATURE_ICONS),
      label: i18nSchema.optional(),
      text: i18nSchema.optional()
    })).max(CONTENT_LIMITS.groupFeatures).optional()
  }).optional(),
  mapUrl: z.string().max(2000).nullable().optional(),
  showReviews: z.boolean().optional(),
  uiTexts: z.object({
    nav: uiTextGroupSchema('nav').optional(),
    sections: uiTextGroupSchema('sections').optional(),
    form: uiTextGroupSchema('form').optional(),
    footer: uiTextGroupSchema('footer').optional()
  }).optional(),
  faq: z.object({
    eyebrow: i18nSchema.optional(),
    title: i18nSchema.optional(),
    titleAccent: i18nSchema.optional(),
    items: z.array(z.object({
      id: itemIdSchema,
      question: i18nSchema.optional(),
      answer: i18nSchema.optional()
    })).max(CONTENT_LIMITS.faqItems).optional()
  }).optional(),
  aiSummary: i18nSchema.optional(),
  analyticsToken: z.string().max(200).nullable().optional(),
  business: z.object({
    averagePrice: z.number().min(0).max(10000).optional(),
    paymentMethods: z.array(z.enum(PAYMENT_METHODS)).optional(),
    extraServices: z.array(z.enum(EXTRA_SERVICES)).optional()
  }).optional()
}).partial();
