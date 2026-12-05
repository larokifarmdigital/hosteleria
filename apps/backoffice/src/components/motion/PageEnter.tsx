'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useLayoutEffect, useRef } from 'react';
import { enterView } from '@/lib/motion';

// La primera carga la anima CSS (html.first-load): GSAP tocaría el DOM antes de que React lo hidrate.
export function PageEnter({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  const pathname = usePathname();
  const section = useSearchParams().get('s');
  useLayoutEffect(() => {
    if (first.current) { first.current = false; return; }
    document.documentElement.classList.remove('first-load');
    const tl = enterView(ref.current);
    return () => { tl?.progress(1).kill(); };
  }, [pathname, section]);
  return <div ref={ref}>{children}</div>;
}
