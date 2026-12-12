import { Hono } from 'hono';
import { z } from 'zod';
import type { Context } from 'hono';
import { validate } from '../validate';
import { requireAuth, requireRestaurant } from '../middleware/authMiddleware';
import { assertMediaInRestaurant } from '../accessControl';
import { assetIdSchema } from '../schemas';
import {
  EVENT_BUTTON_KINDS,
  EVENT_DESCRIPTION_MAX,
  EVENT_STATES,
  EVENT_TITLE_MAX,
  hasEnded,
  isEventDate,
  isEventTime,
  isOngoing,
  type SiteEvent
} from '@/core/events';
import { RestaurantNotFoundError } from '@/core/restaurants';
import type { AppBindings } from '../types';

function eventToDto(e: SiteEvent, now = new Date()) {
  return {
    id: e.id,
    spaceId: e.spaceId,
    title: e.title,
    description: e.description,
    imageAssetId: e.imageAssetId,
    startDate: e.startDate,
    startTime: e.startTime,
    endDate: e.endDate,
    endTime: e.endTime,
    allDay: e.allDay,
    buttonKind: e.buttonKind,
    buttonUrl: e.buttonUrl,
    state: e.state,
    // Calculados con la hora de Madrid del servidor: la pantalla no tiene que saber de zonas.
    ended: hasEnded(e, now),
    ongoing: isOngoing(e, now),
    publishedAt: e.publishedAt?.toISOString() ?? null,
    updatedAt: e.updatedAt.toISOString()
  };
}

const i18nMax = (max: number) => z.record(z.string().max(max, `Como mucho ${max} caracteres.`));
const date = z.string().refine(isEventDate, 'Fecha no válida.').nullable();
const time = z.string().refine(isEventTime, 'Hora no válida.').nullable();
// Solo https: el enlace sale en un botón de la web.
const url = z.string().trim().max(2000).url('Enlace no válido.').refine(u => /^https:\/\//i.test(u), 'El enlace tiene que empezar por https://').nullable();

const contentSchema = z.object({
  spaceId: z.string().max(64).nullable(),
  title: i18nMax(EVENT_TITLE_MAX),
  description: i18nMax(EVENT_DESCRIPTION_MAX),
  imageAssetId: assetIdSchema.nullable(),
  startDate: date,
  startTime: time,
  endDate: date,
  endTime: time,
  allDay: z.boolean(),
  buttonKind: z.enum(EVENT_BUTTON_KINDS).nullable(),
  buttonUrl: url,
  state: z.enum(EVENT_STATES)
}).partial().strict();

async function assertEventImage(c: Context<AppBindings>, slug: string, imageAssetId: string | null | undefined) {
  if (!imageAssetId) return;
  const r = await c.get('container').repos.restaurantsRepo.findBySlug(slug);
  if (!r) throw new RestaurantNotFoundError(slug);
  await assertMediaInRestaurant(c, imageAssetId, r.id);
}

/**
 * Agenda del restaurante. Montadas en `/restaurants/:slug/events`. No pasan por
 * «Publicar cambios»: publicar, cambiar o quitar un evento que la web enseña la regenera.
 */
export function createEventsRoutes() {
  const app = new Hono<AppBindings>();

  app.use('*', requireAuth);
  app.use('*', requireRestaurant('slug'));

  app.get('/', async (c) => {
    const events = await c.get('container').events.list.execute(c.req.param('slug')!);
    const now = new Date();
    return c.json({ events: events.map(e => eventToDto(e, now)) });
  });

  app.post('/', validate('json', contentSchema), async (c) => {
    const slug = c.req.param('slug')!;
    const body = c.req.valid('json');
    await assertEventImage(c, slug, body.imageAssetId);
    const { event, webChanged } = await c.get('container').events.create.execute(slug, body, c.get('user')!.id);
    if (webChanged) c.set('rebuild', { restaurantSlug: slug });
    return c.json({ event: eventToDto(event!) }, 201);
  });

  app.patch('/:id', validate('json', contentSchema), async (c) => {
    const slug = c.req.param('slug')!;
    const body = c.req.valid('json');
    await assertEventImage(c, slug, body.imageAssetId);
    const { event, webChanged } = await c.get('container').events.update.execute(slug, c.req.param('id'), body, c.get('user')!.id);
    if (webChanged) c.set('rebuild', { restaurantSlug: slug });
    return c.json({ event: eventToDto(event!) });
  });

  app.delete('/:id', async (c) => {
    const slug = c.req.param('slug')!;
    const { webChanged } = await c.get('container').events.delete.execute(slug, c.req.param('id'));
    if (webChanged) c.set('rebuild', { restaurantSlug: slug });
    return c.json({ ok: true });
  });

  return app;
}
