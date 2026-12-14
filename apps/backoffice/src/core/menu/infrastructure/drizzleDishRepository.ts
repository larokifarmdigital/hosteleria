import { eq, and, asc, inArray, count } from 'drizzle-orm';
import { getDb, type I18nValue, type Env } from '@/core/shared';
import { dishes, dishCategories, menuParts, spaces, restaurants } from '@/core/shared/infrastructure/drizzle/schema';
import type { Dish, DishCategory, DishKind, MenuPart } from '../domain/models/dish';
import { CategoryHasDishesError } from '../domain/models/dish';
import type { DishRepository } from '../domain/repositories/dishRepository';
import { rowToDish, rowToDishCategory, rowToMenuPart } from './dishMapper';

export class DrizzleDishRepository implements DishRepository {
  constructor(private env: Env) {}
  private get db() { return getDb(this.env.DATABASE_URL); }

  async findById(id: string): Promise<Dish | null> {
    const row = await this.db.query.dishes.findFirst({ where: eq(dishes.id, id) });
    return row ? rowToDish(row) : null;
  }

  async list(filters?: {
    restaurantSlug?: string;
    spaceIds?: string[];
    categoryId?: string;
    missingLocale?: string;
    kind?: DishKind;
  }): Promise<Dish[]> {
    // El filtro público es por slug, pero `dishes` solo guarda `spaceId` —
    // resolvemos slug → spaceIds primero (bail-out si el restaurant no existe).
    let spaceIdsFilter: string[] | null = filters?.spaceIds ?? null;
    if (spaceIdsFilter && spaceIdsFilter.length === 0) return [];
    if (!spaceIdsFilter && filters?.restaurantSlug) {
      // Solo el id: la fila entera lleva la copia publicada (jsonb grande).
      const [r] = await this.db.select({ id: restaurants.id }).from(restaurants)
        .where(eq(restaurants.slug, filters.restaurantSlug)).limit(1);
      if (!r) return [];
      const sRows = await this.db
        .select({ id: spaces.id })
        .from(spaces)
        .where(eq(spaces.restaurantId, r.id));
      spaceIdsFilter = sRows.map(s => s.id);
      if (spaceIdsFilter.length === 0) return [];
    }

    const conds = [];
    if (spaceIdsFilter) conds.push(inArray(dishes.spaceId, spaceIdsFilter));
    if (filters?.categoryId) conds.push(eq(dishes.categoryId, filters.categoryId));
    if (filters?.kind) {
      conds.push(inArray(
        dishes.categoryId,
        this.db.select({ id: dishCategories.id }).from(dishCategories).where(eq(dishCategories.kind, filters.kind))
      ));
    }

    const rows = await this.db.query.dishes.findMany({
      where: conds.length > 0 ? and(...conds) : undefined,
      orderBy: [asc(dishes.order)]
    });

    const result = rows.map(rowToDish);

    // `missingLocale` filtra en memoria: tocar jsonb en SQL es más caro
    // y los listados típicos (~100 platos) caben sin esfuerzo.
    if (filters?.missingLocale) {
      return result.filter(d => !d.name?.[filters.missingLocale!]);
    }
    return result;
  }

  async create(input: Omit<Dish, 'id'>): Promise<Dish> {
    const [row] = await this.db.insert(dishes).values({
      spaceId: input.spaceId,
      categoryId: input.categoryId,
      name: input.name,
      note: input.note,
      price: input.price !== null ? String(input.price) : null,
      order: input.order,
      active: input.active,
      imageAssetId: input.imageAssetId,
      imageGradient: input.imageGradient,
      allergens: input.allergens ?? null
    }).returning();
    return rowToDish(row);
  }

  async update(id: string, patch: Partial<Dish>, actorId: string): Promise<void> {
    const updates: Partial<typeof dishes.$inferInsert> = {
      updatedAt: new Date(),
      updatedBy: actorId
    };
    if (patch.categoryId !== undefined) updates.categoryId = patch.categoryId;
    if (patch.name !== undefined) updates.name = patch.name;
    if (patch.note !== undefined) updates.note = patch.note;
    if (patch.price !== undefined) updates.price = patch.price !== null ? String(patch.price) : null;
    if (patch.order !== undefined) updates.order = patch.order;
    if (patch.active !== undefined) updates.active = patch.active;
    if (patch.imageAssetId !== undefined) updates.imageAssetId = patch.imageAssetId;
    if (patch.imageGradient !== undefined) updates.imageGradient = patch.imageGradient;
    if (patch.allergens !== undefined) updates.allergens = patch.allergens;
    await this.db.update(dishes).set(updates).where(eq(dishes.id, id));
  }

  async reorder(ids: string[]): Promise<void> {
    await this.db.transaction(async (tx) => {
      for (const [order, id] of ids.entries()) await tx.update(dishes).set({ order }).where(eq(dishes.id, id));
    });
  }

  async reorderCategories(ids: string[]): Promise<void> {
    await this.db.transaction(async (tx) => {
      for (const [order, id] of ids.entries()) await tx.update(dishCategories).set({ order }).where(eq(dishCategories.id, id));
    });
  }

  async deleteById(id: string): Promise<void> {
    await this.db.delete(dishes).where(eq(dishes.id, id));
  }

  async listCategories(spaceId?: string, kind?: DishKind): Promise<DishCategory[]> {
    const conds = [];
    if (spaceId) conds.push(eq(dishCategories.spaceId, spaceId));
    if (kind) conds.push(eq(dishCategories.kind, kind));
    const rows = await this.db.select().from(dishCategories)
      .where(conds.length > 0 ? and(...conds) : undefined)
      .orderBy(asc(dishCategories.order));
    return rows.map(rowToDishCategory);
  }

  async listCategoriesForSpaces(spaceIds: string[]): Promise<DishCategory[]> {
    if (spaceIds.length === 0) return [];
    const rows = await this.db.select().from(dishCategories).where(inArray(dishCategories.spaceId, spaceIds));
    return bySpaceOrder(rows.map(rowToDishCategory), spaceIds);
  }

  async findCategoryById(id: string): Promise<DishCategory | null> {
    const [row] = await this.db.select().from(dishCategories).where(eq(dishCategories.id, id)).limit(1);
    return row ? rowToDishCategory(row) : null;
  }

  async createCategory(input: { spaceId: string; name: I18nValue; order: number; kind?: DishKind; partId?: string | null }): Promise<DishCategory> {
    const [row] = await this.db.insert(dishCategories).values(input).returning();
    return rowToDishCategory(row);
  }

  async updateCategory(id: string, patch: { name?: I18nValue; order?: number }): Promise<void> {
    if (Object.keys(patch).length === 0) return;
    await this.db.update(dishCategories).set(patch).where(eq(dishCategories.id, id));
  }

  async deleteCategory(id: string): Promise<void> {
    const [{ n }] = await this.db
      .select({ n: count() })
      .from(dishes)
      .where(eq(dishes.categoryId, id));
    if (Number(n) > 0) throw new CategoryHasDishesError();
    await this.db.delete(dishCategories).where(eq(dishCategories.id, id));
  }

  async deleteCategoryWithItems(id: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.delete(dishes).where(eq(dishes.categoryId, id));
      await tx.delete(dishCategories).where(eq(dishCategories.id, id));
    });
  }

  async deleteKind(spaceId: string, kind: 'dish' | 'drink'): Promise<void> {
    const where = and(eq(dishCategories.spaceId, spaceId), eq(dishCategories.kind, kind));
    await this.db.transaction(async (tx) => {
      await tx.delete(dishes).where(inArray(dishes.categoryId, tx.select({ id: dishCategories.id }).from(dishCategories).where(where)));
      await tx.delete(dishCategories).where(where);
    });
  }

  async listParts(spaceId?: string): Promise<MenuPart[]> {
    const rows = await this.db.select().from(menuParts)
      .where(spaceId ? eq(menuParts.spaceId, spaceId) : undefined)
      .orderBy(asc(menuParts.order));
    return rows.map(rowToMenuPart);
  }

  async listPartsForSpaces(spaceIds: string[]): Promise<MenuPart[]> {
    if (spaceIds.length === 0) return [];
    const rows = await this.db.select().from(menuParts).where(inArray(menuParts.spaceId, spaceIds));
    return bySpaceOrder(rows.map(rowToMenuPart), spaceIds);
  }

  async findPartById(id: string): Promise<MenuPart | null> {
    const [row] = await this.db.select().from(menuParts).where(eq(menuParts.id, id)).limit(1);
    return row ? rowToMenuPart(row) : null;
  }

  async createPart(input: { spaceId: string; name: I18nValue; order: number }): Promise<MenuPart> {
    const [row] = await this.db.insert(menuParts).values(input).returning();
    return rowToMenuPart(row);
  }

  async updatePart(id: string, patch: { name?: I18nValue }): Promise<void> {
    if (Object.keys(patch).length === 0) return;
    await this.db.update(menuParts).set(patch).where(eq(menuParts.id, id));
  }

  async reorderParts(ids: string[]): Promise<void> {
    await this.db.transaction(async (tx) => {
      for (const [order, id] of ids.entries()) await tx.update(menuParts).set({ order }).where(eq(menuParts.id, id));
    });
  }

  async deletePart(id: string): Promise<void> {
    // Los platos no caen en cascada (restrict hacia su categoría): primero ellos, luego la parte y sus categorías.
    await this.db.transaction(async (tx) => {
      await tx.delete(dishes).where(inArray(dishes.categoryId, tx.select({ id: dishCategories.id }).from(dishCategories).where(eq(dishCategories.partId, id))));
      await tx.delete(menuParts).where(eq(menuParts.id, id));
    });
  }

  async restore(categories: DishCategory[], items: Dish[], parts: MenuPart[] = []): Promise<void> {
    for (const p of parts) {
      const values = { spaceId: p.spaceId, name: p.name, order: p.order };
      await this.db.insert(menuParts).values({ id: p.id, ...values }).onConflictDoUpdate({ target: menuParts.id, set: values });
    }
    for (const c of categories) {
      const values = { spaceId: c.spaceId, name: c.name, order: c.order, kind: c.kind, partId: c.partId ?? null };
      await this.db.insert(dishCategories).values({ id: c.id, ...values }).onConflictDoUpdate({ target: dishCategories.id, set: values });
    }
    for (const d of items) {
      const values = {
        spaceId: d.spaceId, categoryId: d.categoryId, name: d.name, note: d.note ?? {},
        price: d.price !== null ? String(d.price) : null, order: d.order, active: d.active,
        imageAssetId: d.imageAssetId, imageGradient: d.imageGradient, allergens: d.allergens ?? null, updatedAt: new Date()
      };
      await this.db.insert(dishes).values({ id: d.id, ...values }).onConflictDoUpdate({ target: dishes.id, set: values });
    }
  }
}

/** Varias filas de varios espacios en una consulta, en el orden de `spaceIds`, luego por `order` y, en empate, por id. */
function bySpaceOrder<T extends { id: string; spaceId: string; order: number }>(rows: T[], spaceIds: string[]): T[] {
  const at = new Map(spaceIds.map((id, i) => [id, i]));
  return [...rows].sort((a, b) => (at.get(a.spaceId)! - at.get(b.spaceId)!) || (a.order - b.order) || a.id.localeCompare(b.id));
}
