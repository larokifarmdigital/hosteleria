import { and, asc, eq, gte, lte } from 'drizzle-orm';
import { getDb, type Env, type I18nValue } from '@/core/shared';
import { events } from '@/core/shared/infrastructure/drizzle/schema';
import {
  EVENT_BUTTON_KINDS,
  SiteEventNotFoundError,
  type EventButtonKind,
  type EventContent,
  type EventState,
  type SiteEvent
} from '../domain/models/event';
import type { EventRepository } from '../domain/repositories/eventRepository';

function rowToEvent(row: typeof events.$inferSelect): SiteEvent {
  const kind = row.buttonKind as EventButtonKind | null;
  return {
    id: row.id,
    restaurantId: row.restaurantId,
    spaceId: row.spaceId ?? null,
    title: (row.title as I18nValue) ?? {},
    description: (row.description as I18nValue) ?? {},
    imageAssetId: row.imageAssetId ?? null,
    startDate: row.startDate ?? null,
    startTime: row.startTime ?? null,
    endDate: row.endDate ?? null,
    endTime: row.endTime ?? null,
    allDay: row.allDay,
    buttonKind: kind && (EVENT_BUTTON_KINDS as readonly string[]).includes(kind) ? kind : null,
    buttonUrl: row.buttonUrl ?? null,
    state: row.state === 'published' ? 'published' : 'draft',
    publishedAt: row.publishedAt ?? null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt
  };
}

// Tabla nueva: siempre con `db.select().from(...)`; un `next dev` abierto antes de
// la migración no la tiene en `db.query`.
export class DrizzleEventRepository implements EventRepository {
  constructor(private env: Env) {}
  private get db() { return getDb(this.env.DATABASE_URL); }

  async listByRestaurantId(restaurantId: string): Promise<SiteEvent[]> {
    const rows = await this.db.select().from(events)
      .where(eq(events.restaurantId, restaurantId))
      .orderBy(asc(events.startDate), asc(events.startTime), asc(events.id));
    return rows.map(rowToEvent);
  }

  async findById(id: string): Promise<SiteEvent | null> {
    const [row] = await this.db.select().from(events).where(eq(events.id, id)).limit(1);
    return row ? rowToEvent(row) : null;
  }

  async listPublished(restaurantId: string, fromDate: string): Promise<SiteEvent[]> {
    const rows = await this.db.select().from(events)
      .where(and(eq(events.restaurantId, restaurantId), eq(events.state, 'published'), gte(events.endDate, fromDate)))
      .orderBy(asc(events.startDate), asc(events.startTime), asc(events.id));
    return rows.map(rowToEvent);
  }

  async restaurantIdsWithEventsEndedBetween(fromDate: string, toDate: string): Promise<string[]> {
    const rows = await this.db.selectDistinct({ id: events.restaurantId }).from(events)
      .where(and(eq(events.state, 'published'), gte(events.endDate, fromDate), lte(events.endDate, toDate)));
    return rows.map(r => r.id);
  }

  async create(restaurantId: string, data: EventContent & { state: EventState }, actorId: string): Promise<SiteEvent> {
    const now = new Date();
    const [row] = await this.db.insert(events).values({
      restaurantId, ...data,
      publishedAt: data.state === 'published' ? now : null,
      createdBy: actorId, updatedBy: actorId, createdAt: now, updatedAt: now
    }).returning();
    return rowToEvent(row);
  }

  async update(id: string, data: Partial<EventContent> & { state?: EventState }, actorId: string): Promise<SiteEvent> {
    const now = new Date();
    const [row] = await this.db.update(events).set({
      ...data,
      ...(data.state === 'published' ? { publishedAt: now } : data.state === 'draft' ? { publishedAt: null } : {}),
      updatedBy: actorId, updatedAt: now
    }).where(eq(events.id, id)).returning();
    if (!row) throw new SiteEventNotFoundError(id);
    return rowToEvent(row);
  }

  async delete(id: string): Promise<void> {
    await this.db.delete(events).where(eq(events.id, id));
  }
}
