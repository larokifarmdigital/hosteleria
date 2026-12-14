import type { Restaurant } from '@/core/restaurants';
import type { MediaRepository } from '@/core/media';
import type { SiteEventsLoader } from '@/core/events';
import { withEvents, type PublishedSite } from '../domain/models/publishedSite';

/**
 * Pone en la web construida lo que va en vivo (no espera a «Publicar»): la agenda
 * (lo publicado, o también los borradores en la vista previa).
 */
export class SiteEventsAttacher {
  constructor(
    private readonly events: SiteEventsLoader,
    private readonly media: MediaRepository,
    private readonly mediaBaseUrl: string
  ) {}

  async attach(site: PublishedSite, restaurant: Restaurant, { includeDrafts = false } = {}): Promise<PublishedSite> {
    const events = await this.events.load(restaurant, { includeDrafts });
    const ids = [...new Set(events.flatMap(e => (e.imageAssetId ? [e.imageAssetId] : [])))];
    const media = ids.length > 0 ? await this.media.findByIds(ids) : [];
    return withEvents(site, events, media, restaurant.id, this.mediaBaseUrl);
  }
}
