'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useScope } from './nav';

type PrefetchOptions = Parameters<ReturnType<typeof useRouter>['prefetch']>[1];

// Último restaurante abierto: se suele volver a él.
let lastSlug: string | undefined;

/** Precarga Inicio y el último restaurante con el navegador libre: al volver a ellos salen al momento. */
export function NavWarmup() {
  const router = useRouter();
  const { restaurant, home } = useScope();
  if (restaurant?.slug) lastSlug = restaurant.slug;
  const slug = restaurant?.slug ?? lastSlug;
  useEffect(() => {
    // Solo lo más visitado: cada página precargada son varias consultas a la base de datos. Lo demás se precarga al pasar por encima.
    const pages = [home, ...(slug ? [`/restaurants/${slug}`] : [])];
    const idle = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 1500));
    const id = idle(() => {
      for (const href of pages) router.prefetch(href, { kind: 'full' } as PrefetchOptions);
    });
    return () => (window.cancelIdleCallback ?? window.clearTimeout)(id);
  }, [router, home, slug]);
  return null;
}
