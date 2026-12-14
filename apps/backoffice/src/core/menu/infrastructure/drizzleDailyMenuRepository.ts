import { eq, inArray } from 'drizzle-orm';
import { getDb, type Env, type I18nValue } from '@/core/shared';
import { dailyMenus } from '@/core/shared/infrastructure/drizzle/schema';
import type { DailyMenu, DailyMenuContent } from '../domain/models/dailyMenu';
import type { DailyMenuRepository } from '../domain/repositories/dailyMenuRepository';

function rowToDailyMenu(row: typeof dailyMenus.$inferSelect): DailyMenu {
  return {
    spaceId: row.spaceId,
    restaurantId: row.restaurantId,
    enabled: row.enabled,
    name: (row.name as I18nValue) ?? {},
    price: row.price !== null ? Number(row.price) : null,
    includes: (row.includes as I18nValue) ?? {},
    note: (row.note as I18nValue) ?? {},
    serveFrom: row.serveFrom ?? null,
    serveTo: row.serveTo ?? null,
    days: (row.days as DailyMenuContent['days']) ?? {},
    updatedAt: row.updatedAt
  };
}

// Tabla nueva: siempre con `db.select().from(...)`; un `next dev` abierto antes de
// la migración no la tiene en `db.query`.
export class DrizzleDailyMenuRepository implements DailyMenuRepository {
  constructor(private env: Env) {}
  private get db() { return getDb(this.env.DATABASE_URL); }

  async findBySpaceId(spaceId: string): Promise<DailyMenu | null> {
    const [row] = await this.db.select().from(dailyMenus).where(eq(dailyMenus.spaceId, spaceId)).limit(1);
    return row ? rowToDailyMenu(row) : null;
  }

  async listBySpaceIds(spaceIds: string[]): Promise<DailyMenu[]> {
    if (spaceIds.length === 0) return [];
    const rows = await this.db.select().from(dailyMenus).where(inArray(dailyMenus.spaceId, spaceIds));
    return rows.map(rowToDailyMenu);
  }

  async save(restaurantId: string, spaceId: string, c: DailyMenuContent, actorId: string): Promise<DailyMenu> {
    const values = {
      restaurantId,
      enabled: c.enabled,
      name: c.name,
      price: c.price !== null ? String(c.price) : null,
      includes: c.includes,
      note: c.note,
      serveFrom: c.serveFrom,
      serveTo: c.serveTo,
      days: c.days,
      updatedBy: actorId,
      updatedAt: new Date()
    };
    const [row] = await this.db.insert(dailyMenus).values({ spaceId, ...values })
      .onConflictDoUpdate({ target: dailyMenus.spaceId, set: values })
      .returning();
    return rowToDailyMenu(row);
  }
}
