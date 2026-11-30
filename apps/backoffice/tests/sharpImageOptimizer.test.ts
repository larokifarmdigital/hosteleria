import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { SharpImageOptimizer } from '@/core/media';

// Ruido: una foto lisa comprime demasiado bien y no se parece a una real.
async function photo(width: number, height: number, format: 'jpeg' | 'png') {
  const raw = Buffer.alloc(width * height * 3);
  for (let i = 0; i < raw.length; i++) raw[i] = (i * 2654435761) >>> 24;
  const img = sharp(raw, { raw: { width, height, channels: 3 } });
  return new Uint8Array(format === 'jpeg' ? await img.jpeg({ quality: 98 }).toBuffer() : await img.png().toBuffer());
}

describe('SharpImageOptimizer', () => {
  const optimizer = new SharpImageOptimizer();

  it('reduce una foto grande a 2400 px de lado largo y WebP', async () => {
    const result = await optimizer.optimize(await photo(3200, 2000, 'jpeg'), 'image/jpeg');
    expect(result).toMatchObject({ mimeType: 'image/webp', extension: 'webp', width: 2400, height: 1500 });
  });

  it('con keepFormat recomprime en el mismo formato', async () => {
    const result = await optimizer.optimize(await photo(3200, 2000, 'jpeg'), 'image/jpeg', { keepFormat: true });
    expect(result).toMatchObject({ mimeType: 'image/jpeg', extension: 'jpg', width: 2400 });
  });

  it('deja como están una foto pequeña y los GIF', async () => {
    expect(await optimizer.optimize(await photo(200, 100, 'jpeg'), 'image/jpeg')).toBeNull();
    expect(await optimizer.optimize(new Uint8Array(10), 'image/gif')).toBeNull();
  });
});
