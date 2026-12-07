'use client';

import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';

const DWELL_MS = 250;

/** Con retraso y una vez por enlace: cada página cuesta varias peticiones. */
export function useIntentPrefetch() {
  const router = useRouter();
  const done = useRef(new Set<string>());
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (href: string) => {
    const start = () => {
      if (done.current.has(href)) return;
      clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        done.current.add(href);
        // `kind: 'full'` (PrefetchKind.FULL): sin él, una página dinámica solo trae su esqueleto de carga.
        router.prefetch(href, { kind: 'full' } as Parameters<typeof router.prefetch>[1]);
      }, DWELL_MS);
    };
    const cancel = () => clearTimeout(timer.current);
    return { onMouseEnter: start, onFocus: start, onMouseLeave: cancel, onBlur: cancel };
  };
}
