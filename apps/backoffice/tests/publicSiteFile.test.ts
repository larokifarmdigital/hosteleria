import { afterEach, describe, expect, it, vi } from 'vitest';
import { ReadPublicSiteUseCase, RefreshPublicSiteFileUseCase, R2PublishedSiteFiles, type PublishedSite, type PublishedSiteFiles } from '@/core/site';
import type { Restaurant, RestaurantRepository } from '@/core/restaurants';
import type { SpaceRepository } from '@/core/spaces';

const site = (slug: string, n = 1) => ({ restaurant: { slug, n } }) as unknown as PublishedSite;

function memoryFiles(initial: Record<string, PublishedSite> = {}) {
  const store = new Map(Object.entries(initial));
  const files: PublishedSiteFiles & { store: typeof store } = {
    store,
    read: vi.fn(async (slug: string) => store.get(slug) ?? null),
    write: vi.fn(async (slug: string, s: PublishedSite) => { store.set(slug, s); }),
    remove: vi.fn(async (slug: string) => { store.delete(slug); })
  };
  return files;
}

describe('lectura pública desde el archivo de R2', () => {
  it('con archivo, no toca la BD', async () => {
    const files = memoryFiles({ roure: site('roure') });
    const compute = { execute: vi.fn() };
    expect(await new ReadPublicSiteUseCase(files, compute).execute('roure')).toEqual(site('roure'));
    expect(compute.execute).not.toHaveBeenCalled();
  });

  it('sin archivo, lo calcula de la BD y lo guarda para la próxima', async () => {
    const files = memoryFiles();
    const compute = { execute: vi.fn(async (slug: string) => site(slug)) };
    const read = new ReadPublicSiteUseCase(files, compute);
    await read.execute('roure');
    await read.execute('roure');
    expect(compute.execute).toHaveBeenCalledTimes(1);
    expect(files.store.get('roure')).toEqual(site('roure'));
  });

  it('si R2 falla al leer o al guardar, responde igual con la BD', async () => {
    const files: PublishedSiteFiles = {
      read: async () => { throw new Error('r2 caído'); },
      write: async () => { throw new Error('r2 caído'); },
      remove: async () => {}
    };
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(await new ReadPublicSiteUseCase(files, { execute: async s => site(s, 2) }).execute('roure')).toEqual(site('roure', 2));
    warn.mockRestore();
  });

  it('un restaurante que no existe da el error de siempre y no guarda nada', async () => {
    const files = memoryFiles();
    const read = new ReadPublicSiteUseCase(files, { execute: async () => { throw new Error('RESTAURANT_NOT_FOUND'); } });
    await expect(read.execute('nadie')).rejects.toThrow('RESTAURANT_NOT_FOUND');
    expect(files.write).not.toHaveBeenCalled();
  });
});

describe('reescribir el archivo al cambiar la web', () => {
  const restaurant = (slug: string, published: boolean) =>
    ({ id: `id-${slug}`, slug, publishedSnapshot: published ? {} : null }) as unknown as Restaurant;

  const setup = (list: Restaurant[]) => {
    const files = memoryFiles({ viejo: site('viejo') });
    const restaurants = {
      findBySlug: async (slug: string) => list.find(r => r.slug === slug) ?? null,
      findById: async (id: string) => list.find(r => r.id === id) ?? null,
      listAccessibleBy: async () => list
    } as unknown as RestaurantRepository;
    const spaces = { findById: async (id: string) => (id === 'sp1' ? { restaurantId: 'id-roure' } : null) } as unknown as SpaceRepository;
    let n = 0;
    const compute = { execute: vi.fn(async (slug: string) => site(slug, ++n)) };
    return { files, refresh: new RefreshPublicSiteFileUseCase(restaurants, spaces, compute, files), compute };
  };

  it('publicado: escribe lo calculado; también desde un espacio', async () => {
    const { files, refresh } = setup([restaurant('roure', true)]);
    await refresh.forRestaurant('roure');
    expect(files.store.get('roure')).toEqual(site('roure', 1));
    await refresh.forSpace('sp1');
    expect(files.store.get('roure')).toEqual(site('roure', 2));
  });

  it('sin publicar: se queda sin archivo', async () => {
    const { files, refresh, compute } = setup([restaurant('viejo', false)]);
    await refresh.forRestaurant('viejo');
    expect(files.store.has('viejo')).toBe(false);
    expect(compute.execute).not.toHaveBeenCalled();
  });

  it('el cron reescribe todos los publicados y un fallo no para a los demás', async () => {
    const { refresh, compute, files } = setup([restaurant('a', true), restaurant('b', true), restaurant('c', false)]);
    compute.execute.mockImplementationOnce(async () => { throw new Error('falla a'); });
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await refresh.all()).toEqual({ written: 1, failed: 1 });
    expect(files.store.has('b')).toBe(true);
    error.mockRestore();
  });
});

describe('R2PublishedSiteFiles', () => {
  afterEach(() => vi.unstubAllGlobals());
  const env = { R2_ACCOUNT_ID: 'acc', R2_ACCESS_KEY_ID: 'k', R2_SECRET_ACCESS_KEY: 's', R2_BUCKET: 'bucket' };

  it('lee `_sites/<slug>.json` y da null si no existe', async () => {
    const calls: string[] = [];
    const responses = [new Response(JSON.stringify(site('roure'))), new Response(null, { status: 404 })];
    vi.stubGlobal('fetch', vi.fn(async (input: Request) => { calls.push(input.url); return responses.shift()!; }));
    const files = new R2PublishedSiteFiles(env);
    expect(await files.read('roure')).toEqual(site('roure'));
    expect(await files.read('nadie')).toBeNull();
    expect(calls[0]).toBe('https://acc.r2.cloudflarestorage.com/bucket/_sites/roure.json');
  });
});
