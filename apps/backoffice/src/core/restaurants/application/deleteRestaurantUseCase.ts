import type { RestaurantRepository } from '../domain/repositories/restaurantRepository';
import { RestaurantNotFoundError } from '../domain/models/restaurant';

export interface RestaurantMediaCleanup {
  /** Pedirlas antes de borrar: después quedan sin restaurante. */
  list(slug: string): Promise<Array<{ id: string; r2Key: string; mimeType: string }>>;
  remove(media: { id: string; r2Key: string; mimeType: string }): Promise<void>;
}

export class DeleteRestaurantUseCase {
  constructor(
    private readonly restaurants: RestaurantRepository,
    private readonly media?: RestaurantMediaCleanup
  ) {}

  async execute(slug: string): Promise<void> {
    const r = await this.restaurants.findBySlug(slug);
    if (!r) throw new RestaurantNotFoundError(slug);
    const photos = (await this.media?.list(slug)) ?? [];
    await this.restaurants.deleteBySlug(slug);
    // Las fotos, después: si algo fallara antes, el restaurante seguiría entero con sus fotos.
    for (const photo of photos) {
      try {
        await this.media!.remove(photo);
      } catch (err) {
        console.error('[restaurants] no se pudo borrar la foto', photo.id, err);
      }
    }
  }
}
