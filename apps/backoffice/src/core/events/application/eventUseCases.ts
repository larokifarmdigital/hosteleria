import { type RestaurantRepository, type Restaurant, RestaurantNotFoundError } from '@/core/restaurants';
import type { SpaceRepository } from '@/core/spaces';
import { ValidationError } from '@/core/shared/domain';
import {
  EMPTY_EVENT_CONTENT,
  EVENT_CONTENT_KEYS,
  EventNotPublishableError,
  SiteEventNotFoundError,
  hasEnded,
  publishIssues,
  wallClock,
  type EventContent,
  type EventState,
  type SiteEvent
} from '../domain/models/event';
import type { EventRepository } from '../domain/repositories/eventRepository';

async function restaurantOf(restaurants: RestaurantRepository, slug: string): Promise<Restaurant> {
  const r = await restaurants.findBySlug(slug);
  if (!r) throw new RestaurantNotFoundError(slug);
  return r;
}

/** El espacio tiene que ser de este restaurante. */
async function assertSpace(spaces: SpaceRepository, restaurantId: string, spaceId: string | null | undefined) {
  if (!spaceId) return;
  const space = await spaces.findById(spaceId);
  if (!space || space.restaurantId !== restaurantId) throw new ValidationError([{ path: 'spaceId', message: 'Ese espacio no es de este restaurante.' }]);
}

/** Resultado de una escritura: si la web enseña (o enseñaba) el evento, hay que regenerarla. */
export interface EventWrite { event: SiteEvent | null; webChanged: boolean }

export class ListEventsUseCase {
  constructor(private readonly events: EventRepository, private readonly restaurants: RestaurantRepository) {}

  async execute(slug: string): Promise<SiteEvent[]> {
    return this.events.listByRestaurantId((await restaurantOf(this.restaurants, slug)).id);
  }
}

export class CreateEventUseCase {
  constructor(
    private readonly events: EventRepository,
    private readonly restaurants: RestaurantRepository,
    private readonly spaces: SpaceRepository
  ) {}

  async execute(slug: string, data: Partial<EventContent> & { state?: EventState }, actorId: string, now = new Date()): Promise<EventWrite> {
    const r = await restaurantOf(this.restaurants, slug);
    await assertSpace(this.spaces, r.id, data.spaceId);
    const state = data.state ?? 'draft';
    const content = { ...EMPTY_EVENT_CONTENT, ...pickContent(data) };
    if (state === 'published') assertPublishable(content, r.defaultLocaleCode, now);
    const event = await this.events.create(r.id, { ...content, state }, actorId);
    return { event, webChanged: state === 'published' };
  }
}

export class UpdateEventUseCase {
  constructor(
    private readonly events: EventRepository,
    private readonly restaurants: RestaurantRepository,
    private readonly spaces: SpaceRepository
  ) {}

  async execute(slug: string, id: string, patch: Partial<EventContent> & { state?: EventState }, actorId: string, now = new Date()): Promise<EventWrite> {
    const r = await restaurantOf(this.restaurants, slug);
    const current = await this.events.findById(id);
    if (!current || current.restaurantId !== r.id) throw new SiteEventNotFoundError(id);
    if (patch.spaceId !== undefined) await assertSpace(this.spaces, r.id, patch.spaceId);

    const content = pickContent(patch);
    const next = { ...current, ...content };
    const state = patch.state ?? current.state;
    if (state === 'published') {
      // Uno que ya estaba en la web y ya terminó se puede corregir: solo se exige que no haya pasado al publicarlo.
      const issues = publishIssues(next, r.defaultLocaleCode, now)
        .filter(i => current.state === 'draft' || i.field !== 'ended');
      if (issues.length > 0) throw new EventNotPublishableError(issues);
    }
    const event = await this.events.update(id, { ...content, ...(state !== current.state ? { state } : {}) }, actorId);
    return { event, webChanged: current.state === 'published' || state === 'published' };
  }
}

export class DeleteEventUseCase {
  constructor(private readonly events: EventRepository, private readonly restaurants: RestaurantRepository) {}

  async execute(slug: string, id: string): Promise<EventWrite> {
    const r = await restaurantOf(this.restaurants, slug);
    const current = await this.events.findById(id);
    if (!current || current.restaurantId !== r.id) throw new SiteEventNotFoundError(id);
    await this.events.delete(id);
    return { event: null, webChanged: current.state === 'published' && !hasEnded(current) };
  }
}

/**
 * Lo que la web enseña de la agenda: publicados y sin terminar, por fecha.
 * Con `includeDrafts` (vista previa), también los borradores con título y día.
 */
export class SiteEventsLoader {
  constructor(private readonly events: EventRepository) {}

  async load(restaurant: Pick<Restaurant, 'id' | 'defaultLocaleCode'>, { includeDrafts = false, now = new Date() } = {}): Promise<SiteEvent[]> {
    // Un día de margen: lo que terminó ayer de madrugada aún puede no haber terminado en la hora de pared.
    const from = wallClock(now).date;
    const rows = includeDrafts
      ? (await this.events.listByRestaurantId(restaurant.id)).filter(e => e.state === 'published' || e.title[restaurant.defaultLocaleCode]?.trim())
      : await this.events.listPublished(restaurant.id, from);
    return rows.filter(e => e.startDate && !hasEnded(e, now)).slice(0, MAX_EVENTS_ON_WEB);
  }
}

/** Una agenda larga no cabe en una portada: las webs enseñan los próximos. */
export const MAX_EVENTS_ON_WEB = 20;

function pickContent(data: Partial<EventContent>): Partial<EventContent> {
  const out: Partial<EventContent> = {};
  for (const key of EVENT_CONTENT_KEYS) {
    if (data[key] !== undefined) (out as Record<string, unknown>)[key] = data[key];
  }
  // Sin horas, «todo el día» no las guarda; un botón sin enlace propio tampoco guarda uno viejo.
  if (out.allDay) { out.startTime = null; out.endTime = null; }
  if (out.buttonKind === null || out.buttonKind === 'call') out.buttonUrl = null;
  return out;
}

function assertPublishable(content: EventContent, defaultLocale: string, now: Date) {
  const issues = publishIssues(content, defaultLocale, now);
  if (issues.length > 0) throw new EventNotPublishableError(issues);
}
