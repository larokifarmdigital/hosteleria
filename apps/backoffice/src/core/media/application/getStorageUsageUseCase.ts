import { MEDIA_LIMITS } from '@/core/shared/domain';
import type { MediaRepository } from '../domain/repositories/mediaRepository';

export interface StorageUsage {
  usedBytes: number;
  quotaBytes: number;
}

export class GetStorageUsageUseCase {
  constructor(private readonly media: MediaRepository) {}

  async execute(restaurantId: string): Promise<StorageUsage> {
    return {
      usedBytes: (await this.media.usedKb(restaurantId)) * 1024,
      quotaBytes: MEDIA_LIMITS.storagePerRestaurantMb * 1024 * 1024
    };
  }
}
