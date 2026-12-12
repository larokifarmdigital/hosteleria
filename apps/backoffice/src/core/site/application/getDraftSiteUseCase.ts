import { type Restaurant, type RestaurantRepository, RESTAURANT_CONTENT_KEYS, RestaurantNotFoundError } from '@/core/restaurants';
import { SPACE_CONTENT_KEYS, type Space } from '@/core/spaces';
import { buildPublishedSite, type PublishedSite, type PublishedSiteSources } from '../domain/models/publishedSite';
import type { SiteSourcesLoader } from './siteSources';
import type { SiteEventsAttacher } from './siteEvents';

const pick = <T extends object>(obj: T, keys: readonly string[]) =>
  Object.fromEntries(keys.map(k => [k, (obj as Record<string, unknown>)[k]]));

function asIfPublished(src: PublishedSiteSources): PublishedSiteSources {
  const r = src.restaurant;
  const restaurant: Restaurant = {
    ...r,
    publishedSnapshot: {
      ...pick(r, RESTAURANT_CONTENT_KEYS),
      defaultLocaleCode: r.defaultLocaleCode,
      activeLocaleCodes: r.activeLocaleCodes
    } as Restaurant['publishedSnapshot']
  };
  const spaces: Space[] = src.spaces.map(s => ({
    ...s,
    publishedSnapshot: { ...pick(s, SPACE_CONTENT_KEYS), schedule: s.schedule } as Space['publishedSnapshot']
  }));
  return { ...src, restaurant, spaces };
}

/** Misma forma que `GET /public/restaurants/:slug`, pero con el borrador. */
export class GetDraftSiteUseCase {
  constructor(
    private readonly restaurants: RestaurantRepository,
    private readonly sources: SiteSourcesLoader,
    private readonly mediaBaseUrl: string,
    private readonly events?: SiteEventsAttacher
  ) {}

  async execute(slug: string): Promise<PublishedSite> {
    const restaurant = await this.restaurants.findBySlug(slug);
    if (!restaurant) throw new RestaurantNotFoundError(slug);
    const copy = await this.sources.toCopy(asIfPublished(await this.sources.load(restaurant)));
    const site = buildPublishedSite(copy, copy.media, this.mediaBaseUrl);
    if (!site) throw new RestaurantNotFoundError(slug);
    return this.events ? this.events.attach(site, restaurant, { includeDrafts: true }) : site;
  }
}
