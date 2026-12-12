import { describe, expect, it, vi } from 'vitest';
import { stampedBySlug } from '../src/core/site/application/stampedCache';

const setup = (opts?: Parameters<typeof stampedBySlug>[2]) => {
  let stamp: string | null = 's1';
  let n = 0;
  const inner = { execute: vi.fn(async (slug: string) => ({ slug, n: ++n, list: [1, 2] })) };
  const cache = stampedBySlug(inner, async () => stamp, opts);
  return { cache, inner, setStamp: (s: string | null) => { stamp = s; } };
};

describe('caché por marca del restaurante', () => {
  it('con la misma marca no repite el cálculo', async () => {
    const { cache, inner } = setup();
    expect((await cache.execute('a')).n).toBe(1);
    expect((await cache.execute('a')).n).toBe(1);
    expect(inner.execute).toHaveBeenCalledTimes(1);
  });

  it('si la marca cambia, vuelve a calcular', async () => {
    const { cache, setStamp } = setup();
    await cache.execute('a');
    setStamp('s2');
    expect((await cache.execute('a')).n).toBe(2);
  });

  it('cada restaurante va por su lado', async () => {
    const { cache, inner } = setup();
    await cache.execute('a');
    await cache.execute('b');
    await cache.execute('a');
    expect(inner.execute).toHaveBeenCalledTimes(2);
  });

  it('devuelve copias: cambiar lo devuelto no toca lo guardado', async () => {
    const { cache } = setup();
    const first = await cache.execute('a');
    first.list.push(3);
    expect((await cache.execute('a')).list).toEqual([1, 2]);
  });

  it('caduca por tiempo si se le pide', async () => {
    vi.useFakeTimers();
    try {
      const { cache } = setup({ maxAgeMs: 60_000 });
      await cache.execute('a');
      vi.advanceTimersByTime(61_000);
      expect((await cache.execute('a')).n).toBe(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it('sin marca (no existe) no guarda nada y deja que el caso de uso responda', async () => {
    const { cache, inner, setStamp } = setup();
    setStamp(null);
    await cache.execute('a');
    await cache.execute('a');
    expect(inner.execute).toHaveBeenCalledTimes(2);
  });

  it('no guarda errores', async () => {
    const inner = { execute: vi.fn().mockRejectedValueOnce(new Error('caído')).mockResolvedValue({ ok: true }) };
    const cache = stampedBySlug(inner, async () => 's1');
    await expect(cache.execute('a')).rejects.toThrow('caído');
    expect(await cache.execute('a')).toEqual({ ok: true });
  });
});
