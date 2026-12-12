import { eq, and, ne, asc, count, inArray } from 'drizzle-orm';
import { getDb, type Env } from '@/core/shared';
import { spaces, spaceSchedule, restaurants } from '@/core/shared/infrastructure/drizzle/schema';
import { SPACE_CONTENT_KEYS, type Space, type SpaceSnapshot, type ScheduleDay } from '../domain/models/space';
import type { SpaceRepository } from '../domain/repositories/spaceRepository';
import { rowToSpace } from './spaceMapper';

export class DrizzleSpaceRepository implements SpaceRepository {
  constructor(private env: Env) {}

  private get db() { return getDb(this.env.DATABASE_URL); }

  /** `space_schedule` guarda una fila por turno — las agrupamos por día aquí. */
  private async loadSchedule(spaceId: string): Promise<ScheduleDay[]> {
    return (await this.loadSchedules([spaceId])).get(spaceId) ?? [];
  }

  /** Los horarios de varios espacios en una sola consulta. */
  private async loadSchedules(spaceIds: string[]): Promise<Map<string, ScheduleDay[]>> {
    const out = new Map<string, ScheduleDay[]>();
    if (spaceIds.length === 0) return out;
    const rows = await this.db
      .select()
      .from(spaceSchedule)
      .where(inArray(spaceSchedule.spaceId, spaceIds))
      .orderBy(asc(spaceSchedule.day), asc(spaceSchedule.order));
    const byDay = new Map<string, Map<string, ScheduleDay>>();
    for (const r of rows) {
      const days = byDay.get(r.spaceId) ?? new Map<string, ScheduleDay>();
      byDay.set(r.spaceId, days);
      if (!days.has(r.day)) days.set(r.day, { day: r.day, shifts: [] });
      days.get(r.day)!.shifts.push({ open: r.open, close: r.close });
    }
    for (const [id, days] of byDay) out.set(id, [...days.values()]);
    return out;
  }

  async findById(id: string): Promise<Space | null> {
    const row = await this.db.query.spaces.findFirst({ where: eq(spaces.id, id) });
    if (!row) return null;
    return rowToSpace({ ...row, schedule: await this.loadSchedule(id) });
  }

  async findByRestaurantAndSlug(restaurantId: string, slug: string): Promise<Space | null> {
    const row = await this.db.query.spaces.findFirst({
      where: and(eq(spaces.restaurantId, restaurantId), eq(spaces.slug, slug))
    });
    if (!row) return null;
    return rowToSpace({ ...row, schedule: await this.loadSchedule(row.id) });
  }

  async listByRestaurantSlug(slug: string): Promise<Space[]> {
    // Solo el id: la fila entera lleva la copia publicada (jsonb grande).
    const [r] = await this.db.select({ id: restaurants.id }).from(restaurants).where(eq(restaurants.slug, slug)).limit(1);
    if (!r) return [];
    return this.listByRestaurantId(r.id);
  }

  async listByRestaurantId(restaurantId: string): Promise<Space[]> {
    const rows = await this.db.query.spaces.findMany({
      where: eq(spaces.restaurantId, restaurantId),
      orderBy: [asc(spaces.order)]
    });
    const schedules = await this.loadSchedules(rows.map(r => r.id));
    return rows.map(row => rowToSpace({ ...row, schedule: schedules.get(row.id) ?? [] }));
  }

  async listIdsByRestaurantIds(restaurantIds: string[]): Promise<string[]> {
    if (restaurantIds.length === 0) return [];
    const rows = await this.db.select({ id: spaces.id }).from(spaces).where(inArray(spaces.restaurantId, restaurantIds));
    return rows.map(r => r.id);
  }

  async countByRestaurant(restaurantId: string): Promise<number> {
    const [row] = await this.db.select({ n: count() }).from(spaces).where(eq(spaces.restaurantId, restaurantId));
    return Number(row?.n ?? 0);
  }

  async create(input: {
    restaurantId: string;
    slug: string;
    name: string;
    type: Space['type'];
    descriptor: string;
    isDefault: boolean;
    order: number;
  }): Promise<Space> {
    const [row] = await this.db.insert(spaces).values({
      ...input,
      state: 'draft'
    }).returning();
    return rowToSpace({ ...row, schedule: [] });
  }

  async clearDefaultsExcept(restaurantId: string, keepId: string | null): Promise<void> {
    const where = keepId
      ? and(eq(spaces.restaurantId, restaurantId), ne(spaces.id, keepId))
      : eq(spaces.restaurantId, restaurantId);
    await this.db.update(spaces).set({ isDefault: false }).where(where);
  }

  async update(id: string, patch: Partial<Space>, actorId: string): Promise<void> {
    const updates: Partial<typeof spaces.$inferInsert> = {
      updatedAt: new Date(),
      updatedBy: actorId
    };
    // Las columnas de contenido se llaman igual que en el dominio.
    for (const key of SPACE_CONTENT_KEYS) {
      if (patch[key] !== undefined) (updates as Record<string, unknown>)[key] = patch[key];
    }
    if (patch.type !== undefined) updates.type = patch.type;
    if (patch.isDefault !== undefined) updates.isDefault = patch.isDefault;
    if (patch.order !== undefined) updates.order = patch.order;
    if (patch.visible !== undefined) updates.visible = patch.visible;
    if (patch.state !== undefined) updates.state = patch.state;

    await this.db.update(spaces).set(updates).where(eq(spaces.id, id));
  }

  async replaceSchedule(spaceId: string, schedule: ScheduleDay[]): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.delete(spaceSchedule).where(eq(spaceSchedule.spaceId, spaceId));
      const rows = schedule.flatMap(day =>
        day.shifts.map((s, i) => ({ spaceId, day: day.day, open: s.open, close: s.close, order: i }))
      );
      if (rows.length > 0) await tx.insert(spaceSchedule).values(rows);
    });
  }

  async saveSnapshot(id: string, snapshot: SpaceSnapshot): Promise<void> {
    await this.db.update(spaces).set({ publishedSnapshot: snapshot }).where(eq(spaces.id, id));
  }

  async deleteById(id: string): Promise<void> {
    await this.db.delete(spaces).where(eq(spaces.id, id));
  }
}
