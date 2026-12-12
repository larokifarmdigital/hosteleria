/**
 * Caché en memoria para casos de uso caros que dependen de un restaurante (tareas pendientes,
 * cambios sin publicar, la web publicada). Cada lectura pregunta antes la marca
 * `restaurants.content_changed_at` (una consulta mínima, la mueven triggers de Postgres en cualquier
 * cambio de contenido): si coincide con la de lo guardado, se devuelve lo guardado. Así vale aunque
 * haya varias instancias: nunca se sirve algo de antes de un cambio.
 *
 * Solo se guardan respuestas buenas. Se devuelve una copia (`structuredClone`) para que nadie
 * modifique lo guardado.
 */
export interface SlugUseCase<T> {
  execute(slug: string): Promise<T>;
}

export interface StampedCacheOptions {
  /** Además de la marca, lo guardado caduca a este tiempo (para lo que depende de la hora). */
  maxAgeMs?: number;
  /** Entradas como mucho (las más antiguas salen primero). */
  max?: number;
}

type Entry<T> = { stamp: string; at: number; value: T };

export function stampedBySlug<T>(
  inner: SlugUseCase<T>,
  stampOf: (slug: string) => Promise<string | null>,
  { maxAgeMs = Infinity, max = 100 }: StampedCacheOptions = {}
): SlugUseCase<T> & { clear(): void } {
  const entries = new Map<string, Entry<T>>();
  return {
    async execute(slug) {
      const stamp = await stampOf(slug);
      // Sin marca (no existe): que el caso de uso dé su error de siempre.
      if (stamp === null) return inner.execute(slug);
      const hit = entries.get(slug);
      if (hit && hit.stamp === stamp && Date.now() - hit.at < maxAgeMs) return structuredClone(hit.value);
      const value = await inner.execute(slug);
      entries.delete(slug);
      if (entries.size >= max) entries.delete(entries.keys().next().value!);
      entries.set(slug, { stamp, at: Date.now(), value });
      return structuredClone(value);
    },
    clear() {
      entries.clear();
    }
  };
}
