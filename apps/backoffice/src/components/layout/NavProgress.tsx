'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';

export function NavProgress() {
  const pathname = usePathname();
  const [loading, setLoading] = useState(false);
  useEffect(() => { setLoading(false); }, [pathname]);
  // Si la navegación se cancela (aviso de cambios sin guardar), la barra no se queda puesta.
  useEffect(() => {
    if (!loading) return;
    const t = setTimeout(() => setLoading(false), 4_000);
    return () => clearTimeout(t);
  }, [loading]);
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!link || link.target === '_blank' || link.hasAttribute('download')) return;
      const url = new URL(link.href, window.location.href);
      if (url.origin === window.location.origin && url.pathname !== window.location.pathname) setLoading(true);
    };
    // En captura: el Link de Next hace preventDefault en su onClick, así que en burbuja no se distinguiría.
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);
  return (
    <>
      <div aria-hidden className={loading ? 'nav-progress is-loading' : 'nav-progress'} />
      <p role="status" className="sr-only">{loading ? 'Cargando la página…' : ''}</p>
    </>
  );
}
