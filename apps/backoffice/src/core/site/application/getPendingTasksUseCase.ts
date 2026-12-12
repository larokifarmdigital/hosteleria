import { type RestaurantRepository, RestaurantNotFoundError } from '@/core/restaurants';
import type { SpaceRepository } from '@/core/spaces';
import type { DishRepository, WineRepository } from '@/core/menu';
import type { LegalPageRepository } from '@/core/legal';
import type { MediaRepository } from '@/core/media';
import { buildPendingTasks, type PendingTask } from '../domain/models/pendingTasks';

export class GetPendingTasksUseCase {
  constructor(
    private readonly restaurants: RestaurantRepository,
    private readonly spaces: SpaceRepository,
    private readonly dishes: DishRepository,
    private readonly wines: WineRepository,
    private readonly legalPages: LegalPageRepository,
    private readonly media: MediaRepository
  ) {}

  async execute(slug: string): Promise<PendingTask[]> {
    const restaurant = await this.restaurants.findBySlug(slug);
    if (!restaurant) throw new RestaurantNotFoundError(slug);

    const [spaces, legalPages, media] = await Promise.all([
      this.spaces.listByRestaurantId(restaurant.id),
      this.legalPages.listByRestaurantId(restaurant.id),
      this.media.list({ restaurantId: restaurant.id })
    ]);
    const spaceIds = spaces.map(s => s.id);
    const [dishes, wines, dishCategories, wineCategories, menuParts] = await Promise.all([
      this.dishes.list({ spaceIds }),
      this.wines.list({ spaceIds }),
      this.dishes.listCategoriesForSpaces(spaceIds),
      this.wines.listCategoriesForSpaces(spaceIds),
      this.dishes.listPartsForSpaces(spaceIds)
    ]);

    return buildPendingTasks({ restaurant, spaces, dishCategories, dishes, wineCategories, wines, menuParts, legalPages, media });
  }
}
