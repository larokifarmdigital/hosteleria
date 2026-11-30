import sharp from 'sharp';
import { MEDIA_LIMITS } from '@/core/shared/domain';
import type { ImageOptimizer, OptimizedImage } from '../domain/services/imageOptimizer';

const { maxSidePx, quality, skipBelowKb } = MEDIA_LIMITS.image;
// GIF y AVIF se dejan como están: uno puede ser animado y el otro ya es eficiente.
const REDUCIBLE = ['image/jpeg', 'image/png', 'image/webp'];
// Por debajo del 10 % de ahorro no se reescribe.
const MIN_SAVING = 0.1;

export class SharpImageOptimizer implements ImageOptimizer {
  async optimize(input: Uint8Array, mimeType: string, options: { keepFormat?: boolean } = {}): Promise<OptimizedImage | null> {
    if (!REDUCIBLE.includes(mimeType)) return null;
    try {
      const source = sharp(input, { failOn: 'none' }).rotate();
      const meta = await source.metadata();
      if (!meta.width || !meta.height) return null;
      const longSide = Math.max(meta.width, meta.height);
      const alreadyWebp = mimeType === 'image/webp' && !options.keepFormat;
      if (longSide <= maxSidePx && (alreadyWebp || input.byteLength <= skipBelowKb * 1024)) return null;

      const resized = source.resize({ width: maxSidePx, height: maxSidePx, fit: 'inside', withoutEnlargement: true });
      const q = Math.round(quality * 100);
      const target = options.keepFormat ? mimeType : 'image/webp';
      const encoded = target === 'image/jpeg'
        ? resized.jpeg({ quality: q, mozjpeg: true })
        : target === 'image/png'
          ? resized.png({ compressionLevel: 9, palette: true, quality: q })
          : resized.webp({ quality: q, alphaQuality: 100, effort: 5 });
      const { data, info } = await encoded.toBuffer({ resolveWithObject: true });
      if (data.byteLength > input.byteLength * (1 - MIN_SAVING)) return null;

      return {
        bytes: new Uint8Array(data),
        mimeType: target,
        extension: target === 'image/jpeg' ? 'jpg' : target.split('/')[1],
        width: info.width,
        height: info.height
      };
    } catch {
      return null;
    }
  }
}
