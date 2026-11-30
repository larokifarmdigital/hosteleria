import { createId } from '@paralleldrive/cuid2';
import { MEDIA_LIMITS } from '@/core/shared/domain';
import type { MediaRepository } from '../domain/repositories/mediaRepository';
import type { MediaStorage } from '../domain/services/mediaStorage';
import { StorageQuotaExceededError, isVideoType, posterKeyOf } from '../domain/models/media';

export interface RequestMediaUploadInput {
  restaurantId: string;
  restaurantSlug: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  posterSizeBytes?: number;
  uploadedBy: string | null;
}

export interface RequestMediaUploadResult {
  mediaId: string;
  uploadUrl: string;
  publicUrl: string;
  r2Key: string;
  expiresIn: number;
  posterUploadUrl?: string;
}

export class RequestMediaUploadUseCase {
  constructor(
    private readonly media: MediaRepository,
    private readonly storage: MediaStorage
  ) {}

  async execute(input: RequestMediaUploadInput): Promise<RequestMediaUploadResult> {
    const sizeKb = Math.ceil(input.sizeBytes / 1024);
    const posterKb = Math.ceil((input.posterSizeBytes ?? 0) / 1024);
    const usedKb = await this.media.usedKb(input.restaurantId);
    const quotaKb = MEDIA_LIMITS.storagePerRestaurantMb * 1024;
    if (usedKb + sizeKb + posterKb > quotaKb) throw new StorageQuotaExceededError(usedKb / 1024, MEDIA_LIMITS.storagePerRestaurantMb);

    // Convención del bucket: `<restaurantSlug>/<YYYY>/<name>-<shortId>.<ext>`.
    const { name, extension } = this.storage.normalizeFilename(input.filename);
    const year = new Date().getFullYear();
    const shortId = createId().slice(0, 8);
    const r2Key = `${input.restaurantSlug}/${year}/${name}-${shortId}.${extension}`;

    // La carátula cuenta en el peso del vídeo: así el espacio usado sale exacto.
    const asset = await this.media.createPending({
      restaurantId: input.restaurantId,
      name: `${name}.${extension}`,
      sizeKb: sizeKb + posterKb,
      mimeType: input.mimeType,
      r2Key,
      uploadedBy: input.uploadedBy
    });

    const { uploadUrl, publicUrl, expiresIn } = await this.storage.createUploadUrl({
      key: r2Key,
      contentType: input.mimeType,
      sizeBytes: input.sizeBytes,
      expiresIn: isVideoType(input.mimeType) ? 1800 : 300
    });

    const posterKey = posterKeyOf(asset);
    const poster = posterKey && input.posterSizeBytes
      ? await this.storage.createUploadUrl({ key: posterKey, contentType: 'image/jpeg', sizeBytes: input.posterSizeBytes, expiresIn: 1800 })
      : null;

    return { mediaId: asset.id, uploadUrl, publicUrl, r2Key, expiresIn, ...(poster ? { posterUploadUrl: poster.uploadUrl } : {}) };
  }
}
