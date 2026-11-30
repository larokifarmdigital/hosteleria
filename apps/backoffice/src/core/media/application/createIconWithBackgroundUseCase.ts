import { createId } from '@paralleldrive/cuid2';
import sharp from 'sharp';
import type { MediaRepository } from '../domain/repositories/mediaRepository';
import type { MediaStorage } from '../domain/services/mediaStorage';
import { MediaNotFoundError, type MediaAsset } from '../domain/models/media';

const SIZE = 512;
// 70 %: zona que Android no recorta (círculo, gota…); en el iPhone y la pestaña deja margen.
const DRAWING = 0.7;

export interface CreateIconWithBackgroundInput {
  sourceId: string;
  background: string;
  restaurantSlug: string;
  uploadedBy: string | null;
  dryRun?: boolean;
}

export interface CreateIconWithBackgroundResult {
  transparent: boolean;
  asset: MediaAsset;
}

export class CreateIconWithBackgroundUseCase {
  constructor(private readonly media: MediaRepository, private readonly storage: MediaStorage) {}

  async execute(input: CreateIconWithBackgroundInput): Promise<CreateIconWithBackgroundResult> {
    const source = await this.media.findById(input.sourceId);
    if (!source || !source.confirmedAt) throw new MediaNotFoundError(input.sourceId);

    const original = Buffer.from(await this.storage.get(source.r2Key));
    const transparent = await isTransparent(original);
    if (!transparent || input.dryRun) return { transparent, asset: source };

    const inner = Math.round(SIZE * DRAWING);
    const drawing = await sharp(original)
      .resize(inner, inner, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toBuffer();
    const png = await sharp({ create: { width: SIZE, height: SIZE, channels: 4, background: input.background } })
      .composite([{ input: drawing, gravity: 'center' }])
      .png({ compressionLevel: 9 })
      .toBuffer();

    const base = source.name.replace(/\.[^.]+$/, '');
    const r2Key = `${input.restaurantSlug}/${new Date().getFullYear()}/${base}-con-fondo-${createId().slice(0, 8)}.png`;
    const pending = await this.media.createPending({
      restaurantId: source.restaurantId!,
      name: `${base}-con-fondo.png`,
      sizeKb: Math.ceil(png.length / 1024),
      mimeType: 'image/png',
      r2Key,
      uploadedBy: input.uploadedBy
    });
    try {
      await this.storage.put(r2Key, new Uint8Array(png), 'image/png');
    } catch (err) {
      await this.media.deleteById(pending.id);
      throw err;
    }
    const asset = await this.media.confirmUpload(pending.id, { width: SIZE, height: SIZE, altText: source.altText });
    return { transparent, asset };
  }
}

/**
 * ¿Tiene fondo transparente? Sí si más del 10 % de la imagen lo es. Un icono cuadrado
 * con solo las esquinas redondeadas deja ~4 % transparente y cuenta como opaco.
 */
export async function isTransparent(image: Buffer): Promise<boolean> {
  const alpha = await sharp(image).resize(64, 64, { fit: 'fill' }).ensureAlpha().extractChannel(3).raw().toBuffer();
  let clear = 0;
  for (const a of alpha) if (a < 128) clear++;
  return clear / alpha.length > 0.1;
}
