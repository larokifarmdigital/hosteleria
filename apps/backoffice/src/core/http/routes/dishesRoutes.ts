import { Hono } from 'hono';
import { validate } from '../validate';
import { z } from 'zod';
import type { Context } from 'hono';
import { requireAuth } from '../middleware/authMiddleware';
import { allowedSpaceIds, assertMediaInRestaurant, assertSpaceAccess } from '../accessControl';
import { dishToDto } from '../dto/dishDto';
import {
  assertSameGroup,
  ALLERGENS,
  DISH_KINDS,
  DishCategoryNotFoundError,
  MenuPartNotFoundError,
  type Dish,
  normalizeAllergens,
  type DishKind
} from '@/core/menu';
import { SpaceNotFoundError } from '@/core/spaces';
import { RestaurantNotFoundError } from '@/core/restaurants';
import type { AppBindings } from '../types';

export function createDishesRoutes() {
  const app = new Hono<AppBindings>();
  app.use('*', requireAuth);

  const cats = new Hono<AppBindings>();

  cats.get('/', async (c) => {
    const spaceId = c.req.query('spaceId');
    const allowed = await allowedSpaceIds(c);
    if (spaceId && allowed && !allowed.has(spaceId)) return c.json({ categories: [] });
    const rows = await c.get('container').dishes.listCategories.execute(spaceId ?? undefined, kindOf(c));
    const filtered = allowed ? rows.filter(r => allowed.has(r.spaceId)) : rows;
    return c.json({ categories: filtered });
  });

  cats.post('/', validate('json', categoryCreateSchema), async (c) => {
    const body = c.req.valid('json');
    await assertSpaceAccess(c, body.spaceId);
    if (body.kind === 'custom') {
      const part = body.partId ? await c.get('container').repos.dishesRepo.findPartById(body.partId) : null;
      if (!part || part.spaceId !== body.spaceId) throw new MenuPartNotFoundError(body.partId ?? '');
    }
    const row = await c.get('container').dishes.createCategory.execute({ ...body, partId: body.kind === 'custom' ? body.partId : null });
    return c.json({ category: row }, 201);
  });

  // Orden de las categorías de una carta (platos o bebidas) de un espacio.
  cats.post('/reorder', validate('json', reorderSchema), async (c) => {
    const { ids } = c.req.valid('json');
    const repo = c.get('container').repos.dishesRepo;
    const found = await Promise.all(ids.map(id => repo.findCategoryById(id)));
    const group = assertSameGroup(ids, found, cat => `${cat.spaceId}|${cat.kind}|${cat.partId ?? ''}`);
    const spaceId = group.split('|')[0];
    await assertSpaceAccess(c, spaceId);
    await repo.reorderCategories(ids);
    return c.json({ ok: true });
  });

  cats.patch('/:id', validate('json', categoryPatchSchema), async (c) => {
    const id = c.req.param('id');
    const cat = await c.get('container').repos.dishesRepo.findCategoryById(id);
    if (!cat) throw new DishCategoryNotFoundError(id);
    await assertSpaceAccess(c, cat.spaceId);
    await c.get('container').dishes.updateCategory.execute(id, c.req.valid('json'));
    const updated = await c.get('container').repos.dishesRepo.findCategoryById(id);
    return c.json({ category: updated });
  });

  cats.delete('/:id', async (c) => {
    const id = c.req.param('id');
    const cat = await c.get('container').repos.dishesRepo.findCategoryById(id);
    if (!cat) throw new DishCategoryNotFoundError(id);
    await assertSpaceAccess(c, cat.spaceId);
    // `withItems`: borra también lo que tiene dentro (se confirma en la pantalla).
    if (c.req.query('withItems') === 'true') await c.get('container').repos.dishesRepo.deleteCategoryWithItems(id);
    else await c.get('container').dishes.deleteCategory.execute(id);
    return c.json({ ok: true });
  });

  app.route('/categories', cats);

  const parts = new Hono<AppBindings>();
  parts.get('/', async (c) => {
    const spaceId = c.req.query('spaceId');
    if (!spaceId) return c.json({ parts: [] });
    await assertSpaceAccess(c, spaceId);
    return c.json({ parts: await c.get('container').repos.dishesRepo.listParts(spaceId) });
  });
  parts.post('/', validate('json', partCreateSchema), async (c) => {
    const body = c.req.valid('json');
    await assertSpaceAccess(c, body.spaceId);
    const repo = c.get('container').repos.dishesRepo;
    const order = (await repo.listParts(body.spaceId)).length;
    return c.json({ part: await repo.createPart({ ...body, order }) }, 201);
  });
  parts.post('/reorder', validate('json', reorderSchema), async (c) => {
    const { ids } = c.req.valid('json');
    const repo = c.get('container').repos.dishesRepo;
    const found = await Promise.all(ids.map(id => repo.findPartById(id)));
    const spaceId = assertSameGroup(ids, found, p => p.spaceId);
    await assertSpaceAccess(c, spaceId);
    await repo.reorderParts(ids);
    return c.json({ ok: true });
  });
  parts.patch('/:id', validate('json', partPatchSchema), async (c) => {
    const repo = c.get('container').repos.dishesRepo;
    const part = await repo.findPartById(c.req.param('id'));
    if (!part) throw new MenuPartNotFoundError(c.req.param('id'));
    await assertSpaceAccess(c, part.spaceId);
    await repo.updatePart(part.id, c.req.valid('json'));
    return c.json({ part: await repo.findPartById(part.id) });
  });
  parts.delete('/:id', async (c) => {
    const repo = c.get('container').repos.dishesRepo;
    const part = await repo.findPartById(c.req.param('id'));
    if (!part) throw new MenuPartNotFoundError(c.req.param('id'));
    await assertSpaceAccess(c, part.spaceId);
    await repo.deletePart(part.id);
    return c.json({ ok: true });
  });
  app.route('/parts', parts);

  app.delete('/menus/:kind', async (c) => {
    const kind = c.req.param('kind');
    const spaceId = c.req.query('spaceId');
    if (!spaceId || !['dish', 'drink', 'wine'].includes(kind)) return c.json({ code: 'VALIDATION_ERROR', message: 'Falta el espacio o la carta no existe.' }, 400);
    await assertSpaceAccess(c, spaceId);
    const container = c.get('container');
    if (kind === 'wine') await container.repos.winesRepo.deleteAllInSpace(spaceId);
    else await container.repos.dishesRepo.deleteKind(spaceId, kind as 'dish' | 'drink');
    return c.json({ ok: true });
  });

  app.get('/', async (c) => {
    const container = c.get('container');
    const allowed = await allowedSpaceIds(c);
    const restaurantSlug = c.req.query('restaurantSlug') || undefined;
    const categoryId = c.req.query('categoryId') || undefined;
    const missingLocale = c.req.query('missingLocale') || undefined;

    // Con una categoría concreta ya está dicho de qué carta es.
    const list = await container.dishes.list.execute({ restaurantSlug, categoryId, missingLocale, kind: categoryId ? undefined : kindOf(c) });
    const filtered = allowed ? list.filter(d => allowed.has(d.spaceId)) : list;

    const dtos = await Promise.all(filtered.map(d => enrichDish(c, d)));
    return c.json({ dishes: dtos });
  });

  app.get('/:id', async (c) => {
    const d = await c.get('container').dishes.get.execute(c.req.param('id'));
    await assertSpaceAccess(c, d.spaceId);
    return c.json({ dish: await enrichDish(c, d) });
  });

  app.post('/', validate('json', dishCreateSchema), async (c) => {
    const body = c.req.valid('json');
    await assertSpaceAccess(c, body.spaceId);
    if (body.imageAssetId) await assertDishImage(c, body.spaceId, body.imageAssetId);
    const d = await c.get('container').dishes.create.execute({
      spaceId: body.spaceId,
      categoryId: body.categoryId,
      name: body.name,
      note: body.note,
      price: body.price ?? null,
      order: body.order,
      active: body.active,
      imageAssetId: body.imageAssetId ?? null,
      imageGradient: body.imageGradient ?? 'var(--gradient-copper)',
      allergens: normalizeAllergens(body.allergens)
    });
    return c.json({ dish: await enrichDish(c, d) }, 201);
  });

  // Orden de los platos dentro de una categoría.
  app.post('/reorder', validate('json', reorderSchema), async (c) => {
    const { ids } = c.req.valid('json');
    const repo = c.get('container').repos.dishesRepo;
    const found = await Promise.all(ids.map(id => repo.findById(id)));
    assertSameGroup(ids, found, dish => dish.categoryId);
    const spaceId = found[0]!.spaceId;
    await assertSpaceAccess(c, spaceId);
    await repo.reorder(ids);
    return c.json({ ok: true });
  });

  app.patch('/:id', validate('json', dishPatchSchema), async (c) => {
    const user = c.get('user')!;
    const id = c.req.param('id');
    const existing = await c.get('container').dishes.get.execute(id);
    await assertSpaceAccess(c, existing.spaceId);
    const body = c.req.valid('json');
    if (body.imageAssetId) await assertDishImage(c, existing.spaceId, body.imageAssetId);
    const { allergens, ...rest } = body;
    const patch = allergens === undefined ? rest : { ...rest, allergens: normalizeAllergens(allergens) };
    const d = await c.get('container').dishes.update.execute(id, patch, user.id);
    return c.json({ dish: await enrichDish(c, d) });
  });

  app.delete('/:id', async (c) => {
    const id = c.req.param('id');
    const existing = await c.get('container').dishes.get.execute(id);
    await assertSpaceAccess(c, existing.spaceId);
    await c.get('container').dishes.delete.execute(id);
    return c.json({ ok: true });
  });

  return app;
}

/** `?kind=drink` pide la carta de bebidas; sin él, la de platos. */
function kindOf(c: Context<AppBindings>): DishKind {
  const kind = c.req.query('kind');
  return kind === 'drink' || kind === 'custom' ? kind : 'dish';
}

async function assertDishImage(c: Context<AppBindings>, spaceId: string, mediaId: string) {
  const space = await c.get('container').repos.spacesRepo.findById(spaceId);
  if (!space) throw new SpaceNotFoundError(spaceId);
  await assertMediaInRestaurant(c, mediaId, space.restaurantId);
}

async function enrichDish(c: Context<AppBindings>, dish: Dish) {
  const { dishesRepo, spacesRepo, restaurantsRepo } = c.get('container').repos;
  const [cat, space] = await Promise.all([
    dishesRepo.findCategoryById(dish.categoryId),
    spacesRepo.findById(dish.spaceId)
  ]);
  if (!cat) throw new DishCategoryNotFoundError(dish.categoryId);
  if (!space) throw new SpaceNotFoundError(dish.spaceId);
  const restaurant = await restaurantsRepo.findById(space.restaurantId);
  if (!restaurant) throw new RestaurantNotFoundError(space.restaurantId);
  return dishToDto(dish, cat, space, restaurant);
}

const i18nSchema = z.record(z.string());
/** null = sin informar; [] = no contiene ninguno. */
const allergensSchema = z.array(z.enum(ALLERGENS)).max(ALLERGENS.length).nullable();


/** Los ids en el orden nuevo. */
const reorderSchema = z.object({ ids: z.array(z.string().min(1)).min(1).max(300) });

const categoryCreateSchema = z.object({
  spaceId: z.string().min(1),
  name: i18nSchema,
  order: z.number().int().min(0).default(0),
  kind: z.enum(DISH_KINDS).default('dish'),
  partId: z.string().min(1).optional()
});

const partCreateSchema = z.object({ spaceId: z.string().min(1), name: i18nSchema });
const partPatchSchema = z.object({ name: i18nSchema.optional() });

const categoryPatchSchema = z.object({
  name: i18nSchema.optional(),
  order: z.number().int().min(0).optional()
}).partial();

const dishCreateSchema = z.object({
  spaceId: z.string().min(1),
  categoryId: z.string().min(1),
  name: i18nSchema,
  note: i18nSchema.optional(),
  price: z.number().nonnegative().optional(),
  order: z.number().int().min(0).default(0),
  active: z.boolean().default(true),
  imageAssetId: z.string().optional(),
  imageGradient: z.string().optional(),
  allergens: allergensSchema.optional()
});

const dishPatchSchema = z.object({
  categoryId: z.string().min(1).optional(),
  name: i18nSchema.optional(),
  note: i18nSchema.optional(),
  price: z.number().nonnegative().nullable().optional(),
  order: z.number().int().min(0).optional(),
  active: z.boolean().optional(),
  imageAssetId: z.string().nullable().optional(),
  imageGradient: z.string().optional(),
  allergens: allergensSchema.optional()
}).partial();
