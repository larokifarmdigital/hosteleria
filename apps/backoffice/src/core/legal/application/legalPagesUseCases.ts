import type { LegalPageRepository } from '../domain/repositories/legalPageRepository';
import { type RestaurantRepository, RestaurantNotFoundError } from '@/core/restaurants';
import type { LegalPage, LegalPageType } from '../domain/models/legalPage';

async function restaurantIdOf(restaurants: RestaurantRepository, slug: string): Promise<string> {
  const r = await restaurants.findBySlug(slug);
  if (!r) throw new RestaurantNotFoundError(slug);
  return r.id;
}

export class ListLegalPagesUseCase {
  constructor(private readonly pages: LegalPageRepository, private readonly restaurants: RestaurantRepository) {}

  async execute(slug: string): Promise<LegalPage[]> {
    return this.pages.listByRestaurantId(await restaurantIdOf(this.restaurants, slug));
  }
}

export class SaveLegalPageUseCase {
  constructor(private readonly pages: LegalPageRepository, private readonly restaurants: RestaurantRepository) {}

  /** La fecha de «última actualización» la pone el api: hoy, si el texto cambia. */
  async execute(
    slug: string,
    type: LegalPageType,
    data: Pick<LegalPage, 'title' | 'content'>,
    actorId: string,
    today: string = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Madrid' })
  ): Promise<LegalPage> {
    const restaurantId = await restaurantIdOf(this.restaurants, slug);
    const current = (await this.pages.listByRestaurantId(restaurantId)).find(p => p.type === type);
    const changed = !current || !sameI18n(current.title, data.title) || !sameI18n(current.content, data.content);
    const lastUpdated = changed ? today : current.lastUpdated;
    return this.pages.upsert(restaurantId, type, { ...data, lastUpdated }, actorId);
  }
}

export class DeleteLegalPageUseCase {
  constructor(private readonly pages: LegalPageRepository, private readonly restaurants: RestaurantRepository) {}

  async execute(slug: string, type: LegalPageType): Promise<void> {
    await this.pages.delete(await restaurantIdOf(this.restaurants, slug), type);
  }
}

function sameI18n(a: Record<string, string | undefined> | undefined, b: Record<string, string | undefined> | undefined): boolean {
  const norm = (v: Record<string, string | undefined> | undefined) =>
    JSON.stringify(Object.entries(v ?? {}).filter(([, t]) => t?.trim()).sort(([x], [y]) => x.localeCompare(y)));
  return norm(a) === norm(b);
}
