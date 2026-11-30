import { createId } from '@paralleldrive/cuid2';
import type { MediaRepository } from '../domain/repositories/mediaRepository';
import type { MediaStorage } from '../domain/services/mediaStorage';
import type { ImageOptimizer } from '../domain/services/imageOptimizer';
import {
  MediaNotFoundError,
  MediaUploadMissingError,
  MediaUploadSizeMismatchError,
  objectKeysOf,
  posterKeyOf,
  type MediaAsset
} from '../domain/models/media';
import type { I18nValue } from '@/core/shared';

export interface ConfirmMediaUploadInput {
  width?: number;
  height?: number;
  altText?: I18nValue;
}

export class ConfirmMediaUploadUseCase {
  constructor(
    private readonly media: MediaRepository,
    private readonly storage: MediaStorage,
    private readonly images?: ImageOptimizer
  ) {}

  async execute(mediaId: string, input: ConfirmMediaUploadInput): Promise<MediaAsset> {
    const asset = await this.media.findById(mediaId);
    if (!asset) throw new MediaNotFoundError(mediaId);

    const posterKey = posterKeyOf(asset);
    const [head, posterHead] = await Promise.all([
      this.storage.head(asset.r2Key),
      posterKey ? this.storage.head(posterKey) : Promise.resolve(null)
    ]);
    if (!head || (posterKey && !posterHead)) {
      // Rollback: la fila se creó al pedir upload-url pero el PUT nunca llegó.
      await this.discard(asset);
      throw new MediaUploadMissingError();
    }

    // La URL firmada ya ata tipo y tamaño; se recomprueba por si el objeto llegó por otra vía.
    const expectedKb = Math.ceil(head.sizeBytes / 1024) + (posterHead ? Math.ceil(posterHead.sizeBytes / 1024) : 0);
    const sameType = head.contentType === undefined || head.contentType === asset.mimeType;
    if (expectedKb !== asset.sizeKb || !sameType) {
      await this.discard(asset);
      throw new MediaUploadSizeMismatchError();
    }

    const reduced = await this.optimize(asset);
    return this.media.confirmUpload(mediaId, {
      width: reduced?.width ?? input.width,
      height: reduced?.height ?? input.height,
      altText: input.altText
    });
  }

  // Safari no escribe WebP y un script puede subir sin reducir: aquí se garantiza. Si falla, se deja como llegó.
  private async optimize(asset: MediaAsset): Promise<{ width: number; height: number } | null> {
    if (!this.images) return null;
    try {
      const result = await this.images.optimize(await this.storage.get(asset.r2Key), asset.mimeType);
      if (!result) return null;
      const r2Key = asset.r2Key.replace(/-[^-/]+\.[^./]+$/, `-${createId().slice(0, 8)}.${result.extension}`);
      await this.storage.put(r2Key, result.bytes, result.mimeType);
      await this.media.replaceObject(asset.id, {
        r2Key,
        name: asset.name.replace(/\.[^.]+$/, `.${result.extension}`),
        mimeType: result.mimeType,
        sizeKb: Math.ceil(result.bytes.byteLength / 1024),
        width: result.width,
        height: result.height
      });
      await this.storage.delete(asset.r2Key).catch(() => undefined);
      return { width: result.width, height: result.height };
    } catch (err) {
      console.error('[media] optimize failed:', asset.id, err);
      return null;
    }
  }

  private async discard(asset: MediaAsset): Promise<void> {
    await this.media.deleteById(asset.id);
    for (const key of objectKeysOf(asset)) await this.storage.delete(key).catch(() => undefined);
  }
}
