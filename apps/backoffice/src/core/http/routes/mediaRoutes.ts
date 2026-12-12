import { Hono } from 'hono';
import { validate } from '../validate';
import { z } from 'zod';
import { HTTPException } from 'hono/http-exception';
import type { Context } from 'hono';
import { requireAuth } from '../middleware/authMiddleware';
import { mediaToDto } from '../dto/mediaDto';
import { MediaNotFoundError, type MediaAsset } from '@/core/media';
import { RestaurantNotFoundError } from '@/core/restaurants';
import type { AppBindings } from '../types';
import { MB, MEDIA_LIMITS } from '@/core/shared/domain';
import { rateLimit } from '../middleware/rate-limit';

// Cada propuesta llama a Gemini, que cuesta: un tope por usuario aparte del global.
const aiLimiter = rateLimit({
  bucket: 'ai-alt',
  limit: 60,
  windowSeconds: 3600,
  keyFn: (c) => `user:${c.get('user')?.id ?? 'anon'}`
});

const IMAGE_TYPES: readonly string[] = MEDIA_LIMITS.image.types;
const VIDEO_TYPES: readonly string[] = MEDIA_LIMITS.video.storedTypes;

// El browser sube directo a R2 con la presigned URL (5 min); `confirm` hace
// HEAD contra R2 y marca listo o hace rollback.
export function createMediaRoutes() {
  const app = new Hono<AppBindings>();
  app.use('*', requireAuth);

  app.post('/upload-url', validate('json', uploadUrlSchema), async (c) => {
    const user = c.get('user')!;
    const body = c.req.valid('json');
    const restaurantId = await assertRestaurantAccess(c, body.restaurantSlug);
    const result = await c.get('container').media.requestUpload.execute({
      restaurantId,
      restaurantSlug: body.restaurantSlug,
      filename: body.filename,
      mimeType: body.mimeType,
      sizeBytes: body.sizeBytes,
      posterSizeBytes: body.posterSizeBytes,
      uploadedBy: user.id
    });
    return c.json(result);
  });

  app.post('/:id/confirm', validate('json', confirmSchema), async (c) => {
    const id = c.req.param('id');
    const existing = await c.get('container').repos.mediaRepo.findById(id);
    if (!existing) throw new MediaNotFoundError(id);
    await assertMediaAccess(c, existing);
    const m = await c.get('container').media.confirmUpload.execute(id, c.req.valid('json'));
    return c.json({ media: await enrichMedia(c, m) });
  });

  // `dryRun`: solo informa de si el icono es transparente, sin crear nada.
  app.post('/:id/icon-with-background', validate('json', iconBackgroundSchema), async (c) => {
    const id = c.req.param('id');
    const existing = await c.get('container').repos.mediaRepo.findById(id);
    if (!existing || !existing.restaurantId) throw new MediaNotFoundError(id);
    await assertMediaAccess(c, existing);
    const restaurant = await c.get('container').repos.restaurantsRepo.findById(existing.restaurantId);
    if (!restaurant) throw new RestaurantNotFoundError(existing.restaurantId);
    const body = c.req.valid('json');
    const result = await c.get('container').media.iconWithBackground.execute({
      sourceId: id,
      background: body.background,
      restaurantSlug: restaurant.slug,
      uploadedBy: c.get('user')!.id,
      dryRun: body.dryRun
    });
    return c.json({ transparent: result.transparent, media: await enrichMedia(c, result.asset) }, result.asset.id === id ? 200 : 201);
  });

  app.get('/ai', (c) => c.json({ altText: c.get('container').media.suggestAlt.available }));

  app.use('/:id/suggest-alt', aiLimiter);
  app.post('/:id/suggest-alt', validate('json', suggestAltSchema), async (c) => {
    const id = c.req.param('id');
    const existing = await c.get('container').repos.mediaRepo.findById(id);
    if (!existing) throw new MediaNotFoundError(id);
    await assertMediaAccess(c, existing);
    const altText = await c.get('container').media.suggestAlt.execute(id, c.req.valid('json').locales);
    return c.json({ altText });
  });

  app.get('/usage', async (c) => {
    const slug = c.req.query('restaurantSlug');
    if (!slug) throw new HTTPException(400, { message: 'Falta restaurantSlug' });
    const restaurantId = await assertRestaurantAccess(c, slug);
    return c.json(await c.get('container').media.storageUsage.execute(restaurantId));
  });

  app.get('/', async (c) => {
    const allowed = await allowedRestaurantIds(c);
    const restaurantSlug = c.req.query('restaurantSlug') || undefined;
    const usage = c.req.query('usage') as MediaAsset['usage'] | undefined;
    const missingAlt = c.req.query('missingAlt') === 'true';

    if (restaurantSlug && allowed) {
      const r = await c.get('container').repos.restaurantsRepo.findBySlug(restaurantSlug);
      if (r && !allowed.has(r.id)) throw new HTTPException(403, { message: 'RESTAURANT_FORBIDDEN' });
    }

    const list = await c.get('container').media.list.execute({ restaurantSlug, usage, missingAlt });
    const filtered = allowed
      ? list.filter(m => !m.restaurantId || allowed.has(m.restaurantId))
      : list;
    const dtos = await Promise.all(filtered.map(m => enrichMedia(c, m)));
    return c.json({ media: dtos });
  });

  app.patch('/:id', validate('json', patchSchema), async (c) => {
    const id = c.req.param('id');
    const existing = await c.get('container').repos.mediaRepo.findById(id);
    if (!existing) throw new MediaNotFoundError(id);
    await assertMediaAccess(c, existing);
    const body = c.req.valid('json');
    const patch = { ...body } as any;
    if (body.altText !== undefined) {
      patch.hasAltText = Object.values(body.altText).some(v => typeof v === 'string' && v.trim().length > 0);
    }
    const m = await c.get('container').media.update.execute(id, patch);
    return c.json({ media: await enrichMedia(c, m) });
  });

  app.get('/:id/references', async (c) => {
    const id = c.req.param('id');
    const { mediaRepo, dishesRepo, spacesRepo } = c.get('container').repos;
    const existing = await mediaRepo.findById(id);
    if (!existing) throw new MediaNotFoundError(id);
    await assertMediaAccess(c, existing);

    const refs = await c.get('container').media.references.execute(id);
    // Con el nombre: el backoffice tiene que poder decir dónde se usa la foto.
    const spaceRefs = (kind: 'hero' | 'gallery') => Promise.all(refs.filter(r => r.kind === kind).map(async r => {
      const space = await spacesRepo.findById(r.refId);
      return { id: r.refId, name: space?.name ?? '' };
    }));
    const [dishes, spaces, galleries] = await Promise.all([
      Promise.all(refs.filter(r => r.kind === 'dish').map(async r => {
        const dish = await dishesRepo.findById(r.refId);
        return { id: r.refId, name: dish?.name ?? {} };
      })),
      spaceRefs('hero'),
      spaceRefs('gallery')
    ]);
    // `restaurant`: sitios de la ficha donde se usa (logo, sobre nosotros…).
    const restaurant = refs.filter(r => r.kind === 'restaurant').map(r => r.use!);
    const events = await Promise.all(refs.filter(r => r.kind === 'event').map(async r => {
      const event = await c.get('container').repos.eventsRepo.findById(r.refId);
      return { id: r.refId, title: event?.title ?? {} };
    }));
    // Sale en una web publicada: no se puede borrar hasta publicar sin ella.
    const published = (await c.get('container').repos.siteCopiesRepo.listMediaIds()).includes(id);
    return c.json({ dishes, spaces, galleries, restaurant, events, published });
  });

  app.delete('/:id', async (c) => {
    const id = c.req.param('id');
    const existing = await c.get('container').repos.mediaRepo.findById(id);
    if (!existing) throw new MediaNotFoundError(id);
    await assertMediaAccess(c, existing);
    await c.get('container').media.delete.execute(id);
    return c.json({ ok: true });
  });

  return app;
}

async function enrichMedia(c: Context<AppBindings>, m: MediaAsset) {
  const restaurant = m.restaurantId
    ? await c.get('container').repos.restaurantsRepo.findById(m.restaurantId)
    : null;
  return mediaToDto(m, c.get('container').config.mediaPublicUrl, restaurant);
}

/** `null` = admin sin restricción (análogo a `allowedSpaceIds`, pero por restaurant). */
async function allowedRestaurantIds(c: Context<AppBindings>): Promise<Set<string> | null> {
  const user = c.get('user')!;
  if (user.role === 'admin') return null;
  const ids = await c.get('container').repos.usersRepo.listRestaurantIds(user.id);
  return new Set(ids);
}

async function assertRestaurantAccess(c: Context<AppBindings>, slug: string): Promise<string> {
  const r = await c.get('container').repos.restaurantsRepo.findBySlug(slug);
  if (!r) throw new RestaurantNotFoundError(slug);
  const allowed = await allowedRestaurantIds(c);
  if (allowed && !allowed.has(r.id)) throw new HTTPException(403, { message: 'RESTAURANT_FORBIDDEN' });
  return r.id;
}

/** Para un asset ya persistido: si no tiene restaurant (huérfano por SET NULL), pasa libre. */
async function assertMediaAccess(c: Context<AppBindings>, m: MediaAsset): Promise<void> {
  if (!m.restaurantId) return;
  const allowed = await allowedRestaurantIds(c);
  if (allowed && !allowed.has(m.restaurantId)) {
    throw new HTTPException(403, { message: 'RESTAURANT_FORBIDDEN' });
  }
}

const iconBackgroundSchema = z.object({
  background: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Color en formato #rrggbb'),
  dryRun: z.boolean().optional()
});

const uploadUrlSchema = z.object({
  restaurantSlug: z.string().min(1),
  filename: z.string().min(1),
  mimeType: z.string().refine(m => IMAGE_TYPES.includes(m) || VIDEO_TYPES.includes(m), 'mimetype no permitido'),
  sizeBytes: z.number().int().positive(),
  posterSizeBytes: z.number().int().positive().max(5 * MB).optional()
}).superRefine((body, ctx) => {
  const video = VIDEO_TYPES.includes(body.mimeType);
  const maxMb = video ? MEDIA_LIMITS.video.maxStoredMb : MEDIA_LIMITS.image.maxStoredMb;
  if (body.sizeBytes > maxMb * MB) {
    ctx.addIssue({ code: 'custom', path: ['sizeBytes'], message: `Pesa más de ${maxMb} MB, el máximo para ${video ? 'un vídeo' : 'una foto'}.` });
  }
  if (video && !body.posterSizeBytes) ctx.addIssue({ code: 'custom', path: ['posterSizeBytes'], message: 'Falta la carátula del vídeo.' });
  if (!video && body.posterSizeBytes) ctx.addIssue({ code: 'custom', path: ['posterSizeBytes'], message: 'Solo los vídeos llevan carátula.' });
});

const suggestAltSchema = z.object({
  locales: z.array(z.string().regex(/^[a-z]{2}(-[a-z]{2})?$/)).min(1).max(10)
});

const confirmSchema = z.object({
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  altText: z.record(z.string()).optional()
});

const patchSchema = z.object({
  usage: z.enum(['hero', 'gallery', 'dish', 'unused']).optional(),
  hasAltText: z.boolean().optional(),
  altText: z.record(z.string()).optional()
}).partial();
