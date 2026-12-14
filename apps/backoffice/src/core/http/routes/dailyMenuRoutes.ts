import { Hono } from 'hono';
import { z } from 'zod';
import { validate } from '../validate';
import { requireAuth, requireRestaurant } from '../middleware/authMiddleware';
import { assertSpaceAccess } from '../accessControl';
import {
  ALLERGENS,
  DAILY_MENU_COURSE_KINDS,
  DAILY_MENU_DAYS,
  DAILY_MENU_LIMITS,
  type DailyMenu
} from '@/core/menu';
import type { AppBindings } from '../types';

function dailyMenuToDto(m: DailyMenu) {
  return {
    spaceId: m.spaceId,
    enabled: m.enabled,
    name: m.name,
    price: m.price,
    includes: m.includes,
    note: m.note,
    serveFrom: m.serveFrom,
    serveTo: m.serveTo,
    days: m.days,
    updatedAt: m.updatedAt?.toISOString() ?? null
  };
}

const text = (max: number) => z.record(z.string().max(max, `Como mucho ${max} caracteres.`));
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Hora no válida.').nullable();
const price = z.number().nonnegative().max(10000).nullable();

const itemSchema = z.object({
  name: text(120),
  note: text(240).optional(),
  allergens: z.array(z.enum(ALLERGENS)).max(ALLERGENS.length).nullable()
}).strict();
const courseSchema = z.object({
  kind: z.enum(DAILY_MENU_COURSE_KINDS),
  name: text(60).optional(),
  items: z.array(itemSchema).max(DAILY_MENU_LIMITS.items)
}).strict();
const daySchema = z.object({
  price,
  courses: z.array(courseSchema).max(DAILY_MENU_LIMITS.courses)
}).strict().nullable();

const contentSchema = z.object({
  enabled: z.boolean(),
  name: text(60),
  price,
  includes: text(160),
  note: text(240),
  serveFrom: time,
  serveTo: time,
  days: z.object(Object.fromEntries(DAILY_MENU_DAYS.map(d => [d, daySchema.optional()]))).strict()
}).strict();

/**
 * Menú del día de cada espacio. Montadas en `/restaurants/:slug/daily-menu`.
 * Guardar deja el borrador: sale en la web con «Publicar cambios».
 */
export function createDailyMenuRoutes() {
  const app = new Hono<AppBindings>();
  app.use('*', requireAuth);
  app.use('*', requireRestaurant('slug'));

  app.get('/:spaceId', async (c) => {
    const spaceId = c.req.param('spaceId');
    await assertSpaceAccess(c, spaceId);
    const menu = await c.get('container').dailyMenu.get.execute(c.req.param('slug')!, spaceId);
    return c.json({ dailyMenu: dailyMenuToDto(menu) });
  });

  app.put('/:spaceId', validate('json', contentSchema), async (c) => {
    const slug = c.req.param('slug')!;
    const spaceId = c.req.param('spaceId');
    await assertSpaceAccess(c, spaceId);
    const dailyMenu = await c.get('container').dailyMenu.save.execute(slug, spaceId, c.req.valid('json'), c.get('user')!.id);
    return c.json({ dailyMenu: dailyMenuToDto(dailyMenu) });
  });

  return app;
}
