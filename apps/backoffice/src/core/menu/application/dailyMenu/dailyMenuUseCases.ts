import { type RestaurantRepository, RestaurantNotFoundError } from '@/core/restaurants';
import { type SpaceRepository, SpaceNotFoundError } from '@/core/spaces';
import { ValidationError } from '@/core/shared/domain';
import {
  EMPTY_DAILY_MENU,
  normalizeDailyMenu,
  type DailyMenu,
  type DailyMenuContent
} from '../../domain/models/dailyMenu';
import type { DailyMenuRepository } from '../../domain/repositories/dailyMenuRepository';

async function spaceOf(restaurants: RestaurantRepository, spaces: SpaceRepository, slug: string, spaceId: string) {
  const restaurantId = await restaurants.findIdBySlug(slug);
  if (!restaurantId) throw new RestaurantNotFoundError(slug);
  const space = await spaces.findById(spaceId);
  if (!space || space.restaurantId !== restaurantId) throw new SpaceNotFoundError(spaceId);
  return { restaurantId, space };
}

export class GetDailyMenuUseCase {
  constructor(
    private readonly menus: DailyMenuRepository,
    private readonly restaurants: RestaurantRepository,
    private readonly spaces: SpaceRepository
  ) {}

  async execute(slug: string, spaceId: string): Promise<DailyMenu> {
    const { restaurantId } = await spaceOf(this.restaurants, this.spaces, slug, spaceId);
    return (await this.menus.findBySpaceId(spaceId)) ?? { ...EMPTY_DAILY_MENU, spaceId, restaurantId, updatedAt: null };
  }
}

export class SaveDailyMenuUseCase {
  constructor(
    private readonly menus: DailyMenuRepository,
    private readonly restaurants: RestaurantRepository,
    private readonly spaces: SpaceRepository
  ) {}

  async execute(slug: string, spaceId: string, content: DailyMenuContent, actorId: string): Promise<DailyMenu> {
    const { restaurantId } = await spaceOf(this.restaurants, this.spaces, slug, spaceId);
    if ((content.serveFrom === null) !== (content.serveTo === null)) {
      throw new ValidationError([{ path: 'serveTo', message: 'Pon la hora de inicio y la de fin, o deja las dos vacías.' }]);
    }
    return this.menus.save(restaurantId, spaceId, normalizeDailyMenu(content), actorId);
  }
}
