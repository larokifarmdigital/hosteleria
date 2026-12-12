import type { EventContent, EventState, SiteEvent } from '../models/event';

export interface EventRepository {
  listByRestaurantId(restaurantId: string): Promise<SiteEvent[]>;
  findById(id: string): Promise<SiteEvent | null>;
  /** Publicados con fin desde `fromDate` (`YYYY-MM-DD`): lo que la web puede enseñar. */
  listPublished(restaurantId: string, fromDate: string): Promise<SiteEvent[]>;
  /** Restaurantes con algún evento publicado que terminó entre esas fechas (incluidas). */
  restaurantIdsWithEventsEndedBetween(fromDate: string, toDate: string): Promise<string[]>;
  create(restaurantId: string, data: EventContent & { state: EventState }, actorId: string): Promise<SiteEvent>;
  update(id: string, data: Partial<EventContent> & { state?: EventState }, actorId: string): Promise<SiteEvent>;
  delete(id: string): Promise<void>;
}
