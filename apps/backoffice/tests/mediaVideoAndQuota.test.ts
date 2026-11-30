import { describe, expect, it } from 'vitest';
import { ConfirmMediaUploadUseCase, RequestMediaUploadUseCase, objectKeysOf, posterKeyOf } from '@/core/media';
import { MEDIA_LIMITS } from '@/core/shared/domain';

const video = { id: 'v1', sizeKb: 3000 + 100, mimeType: 'video/mp4', r2Key: 'pruebas/2026/terraza-abc12345.mp4', name: 'terraza.mp4' };

function confirmSetup(heads: Record<string, { sizeBytes: number; contentType?: string } | null>, asset: Record<string, unknown> = video) {
  const deleted: string[] = [];
  const replaced: unknown[] = [];
  const media = {
    findById: async () => asset,
    deleteById: async (id: string) => { deleted.push(`row:${id}`); },
    replaceObject: async (_id: string, patch: unknown) => { replaced.push(patch); },
    confirmUpload: async (_id: string, patch: unknown) => ({ ...asset, ...(patch as object), confirmedAt: new Date() })
  };
  const storage = {
    head: async (key: string) => heads[key] ?? null,
    get: async () => new Uint8Array(10),
    put: async () => undefined,
    delete: async (key: string) => { deleted.push(`obj:${key}`); }
  };
  return { deleted, replaced, media, storage };
}

describe('vídeos', () => {
  it('la carátula va junto al vídeo y se borra con él', () => {
    expect(posterKeyOf(video)).toBe('pruebas/2026/terraza-abc12345.poster.jpg');
    expect(objectKeysOf(video)).toEqual([video.r2Key, 'pruebas/2026/terraza-abc12345.poster.jpg']);
    expect(objectKeysOf({ r2Key: 'a/b.webp', mimeType: 'image/webp' })).toEqual(['a/b.webp']);
  });

  it('confirma un vídeo cuyo peso más el de la carátula es el pedido', async () => {
    const { media, storage, deleted } = confirmSetup({
      [video.r2Key]: { sizeBytes: 3000 * 1024, contentType: 'video/mp4' },
      'pruebas/2026/terraza-abc12345.poster.jpg': { sizeBytes: 100 * 1024 }
    });
    await expect(new ConfirmMediaUploadUseCase(media as never, storage as never).execute('v1', {})).resolves.toMatchObject({ id: 'v1' });
    expect(deleted).toEqual([]);
  });

  it('sin carátula no confirma y borra vídeo, carátula y fila', async () => {
    const { media, storage, deleted } = confirmSetup({ [video.r2Key]: { sizeBytes: 3000 * 1024, contentType: 'video/mp4' } });
    await expect(new ConfirmMediaUploadUseCase(media as never, storage as never).execute('v1', {})).rejects.toMatchObject({ code: 'UPLOAD_NOT_FOUND_IN_R2' });
    expect(deleted).toEqual(['row:v1', `obj:${video.r2Key}`, 'obj:pruebas/2026/terraza-abc12345.poster.jpg']);
  });
});

describe('recompresión en el servidor', () => {
  const photo = { id: 'p1', sizeKb: 4000, mimeType: 'image/jpeg', r2Key: 'pruebas/2026/sala-abc12345.jpg', name: 'sala.jpg' };

  it('cambia la foto por la versión reducida y borra la original', async () => {
    const { media, storage, deleted, replaced } = confirmSetup({ [photo.r2Key]: { sizeBytes: 4000 * 1024, contentType: 'image/jpeg' } }, photo);
    const optimizer = { optimize: async () => ({ bytes: new Uint8Array(2048), mimeType: 'image/webp', extension: 'webp', width: 2400, height: 1600 }) };
    const result = await new ConfirmMediaUploadUseCase(media as never, storage as never, optimizer).execute('p1', { width: 4000, height: 2667 });
    expect(replaced).toHaveLength(1);
    expect(replaced[0]).toMatchObject({ mimeType: 'image/webp', sizeKb: 2, name: 'sala.webp', width: 2400 });
    expect((replaced[0] as { r2Key: string }).r2Key).toMatch(/^pruebas\/2026\/sala-[a-z0-9]{8}\.webp$/);
    expect(result).toMatchObject({ width: 2400, height: 1600 });
    expect(deleted).toEqual([`obj:${photo.r2Key}`]);
  });

  it('si no gana peso, deja la foto como llegó', async () => {
    const { media, storage, deleted, replaced } = confirmSetup({ [photo.r2Key]: { sizeBytes: 4000 * 1024, contentType: 'image/jpeg' } }, photo);
    await new ConfirmMediaUploadUseCase(media as never, storage as never, { optimize: async () => null }).execute('p1', {});
    expect(replaced).toEqual([]);
    expect(deleted).toEqual([]);
  });
});

describe('espacio por restaurante', () => {
  const quotaKb = MEDIA_LIMITS.storagePerRestaurantMb * 1024;
  function requestSetup(usedKb: number) {
    const created: unknown[] = [];
    const media = {
      usedKb: async () => usedKb,
      createPending: async (input: { r2Key: string; mimeType: string }) => { created.push(input); return { id: 'n1', ...input }; }
    };
    const storage = {
      normalizeFilename: () => ({ name: 'terraza', extension: 'mp4' }),
      createUploadUrl: async ({ key }: { key: string }) => ({ uploadUrl: `put:${key}`, publicUrl: `pub:${key}`, key, expiresIn: 300 })
    };
    return { created, useCase: new RequestMediaUploadUseCase(media as never, storage as never) };
  }
  const input = { restaurantId: 'r1', restaurantSlug: 'pruebas', filename: 'terraza.mp4', mimeType: 'video/mp4', sizeBytes: 1024 * 1024, posterSizeBytes: 50 * 1024, uploadedBy: null };

  it('da URL para el vídeo y para su carátula, y cuenta las dos', async () => {
    const { useCase, created } = requestSetup(0);
    const result = await useCase.execute(input);
    expect(result.posterUploadUrl).toMatch(/\.poster\.jpg$/);
    expect(created[0]).toMatchObject({ sizeKb: 1024 + 50 });
  });

  it('no deja subir si se pasa del espacio del restaurante', async () => {
    const { useCase, created } = requestSetup(quotaKb - 1000);
    await expect(useCase.execute(input)).rejects.toMatchObject({ code: 'STORAGE_QUOTA_EXCEEDED' });
    expect(created).toEqual([]);
  });
});
