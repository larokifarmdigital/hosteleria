'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ExternalLink, LayoutGrid, Search, PanelsTopLeft } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useClipIndicator } from '@/lib/motion';
import { AccountMenu } from './AccountMenu';
import { RestaurantSwitcher } from './RestaurantSwitcher';
import { AllPagesSheet } from './AllPagesSheet';
import { CommandPalette } from './CommandPalette';
import { PARTS, sectionHref, useScope } from './nav';

export const ICON_BUTTON = 'relative grid h-10 w-10 flex-shrink-0 cursor-pointer place-items-center rounded-full border border-[color:var(--color-border-strong)] bg-transparent text-[color:var(--color-ink-soft)] transition-[background-color,color,scale] duration-200 hover:bg-[color:var(--color-surface-2)] hover:text-[color:var(--color-ink)] active:scale-[0.93]';

function PillNav() {
  const pathname = usePathname();
  const { restaurant, admin, home, part, single } = useScope();
  const ref = useRef<HTMLElement>(null);
  const items = restaurant && (part || single)
    ? PARTS.map(p => ({ id: p.id, label: p.label, href: sectionHref(restaurant.slug, p.first), on: part === p.id }))
    : [
        { id: 'restaurants', label: 'Restaurantes', href: '/restaurants', on: pathname === '/restaurants' },
        ...(admin ? [{ id: 'users', label: 'Usuarios', href: '/settings', on: pathname.startsWith('/settings') }] : [])
      ];
  const homeHref = restaurant && (part || single) ? sectionHref(restaurant.slug, 'overview') : home;
  const homeOn = restaurant && (part || single) ? part === 'resumen' : pathname === home && !part;
  const activeKey = items.find(i => i.on)?.id ?? (homeOn ? 'home' : 'none');
  useClipIndicator(ref, '[aria-current="page"]:not(.pill-home)', `${activeKey}:${items.map(i => i.id).join()}`);

  return (
    <nav
      ref={ref}
      aria-label={restaurant && part ? `Partes de ${restaurant.name}` : 'Principal'}
      className="relative flex max-w-full items-center gap-0.5 overflow-x-auto rounded-full bg-[color:var(--color-secondary)] p-1 text-[color:var(--color-on-secondary)] [scrollbar-width:none]"
    >
      <Link
        href={homeHref}
        aria-label={restaurant && (part || single) ? `Resumen de ${restaurant.name}` : 'Inicio'}
        aria-current={homeOn ? 'page' : undefined}
        className="pill-home grid h-[34px] focus-visible:outline-[color:var(--color-on-secondary)] w-[34px] flex-shrink-0 place-items-center rounded-full bg-[color:var(--color-bg)] text-[color:var(--color-ink)]"
      >
        <PanelsTopLeft aria-hidden className="h-[17px] w-[17px]" />
      </Link>
      {items.map(item => (
        <Link
          key={item.id}
          href={item.href}
          aria-current={item.on ? 'page' : undefined}
          className="inline-flex h-[34px] flex-shrink-0 items-center whitespace-nowrap rounded-full px-4 focus-visible:outline-[color:var(--color-on-secondary)] text-[14.5px] font-medium text-[color:color-mix(in_srgb,var(--color-on-secondary)_80%,transparent)] transition-colors hover:text-[color:var(--color-on-secondary)]"
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}

export function AppHeader() {
  const { restaurant, home } = useScope();
  const [scrolled, setScrolled] = useState(false);
  const [allOpen, setAllOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearchOpen(true); }
    };
    const onOpen = () => setSearchOpen(true);
    window.addEventListener('keydown', onKey);
    window.addEventListener('open-search', onOpen);
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('keydown', onKey); window.removeEventListener('open-search', onOpen); };
  }, []);

  const webUrl = restaurant?.domain ? (/^https?:\/\//.test(restaurant.domain) ? restaurant.domain : `https://${restaurant.domain}`) : null;

  return (
    <header
      className={cn(
        'app-header sticky top-0 z-30 bg-[color:var(--color-bg)] transition-shadow [@media(max-height:500px)]:static',
        scrolled && 'shadow-[0_1px_0_var(--color-border)]'
      )}
    >
      <div className="mx-auto grid max-w-[1480px] grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2.5 px-4 py-3 md:px-6 lg:px-8 min-[1180px]:h-[84px] min-[1180px]:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] min-[1180px]:py-0">
        <div className="col-start-1 row-start-1 flex min-w-0 items-center gap-2.5">
          <Link href={home} className="flex flex-shrink-0 items-center gap-2 rounded-full py-1 pr-1 text-[18px] font-medium tracking-[-0.01em]">
            <span aria-hidden className="grid h-7 w-7 place-items-center rounded-full border-2 border-current text-[11px] font-bold">H</span>
            <span className="max-sm:sr-only">hostelería</span>
          </Link>
          <RestaurantSwitcher />
          <button type="button" aria-label="Todas las páginas" aria-haspopup="dialog" onClick={() => setAllOpen(true)} className={ICON_BUTTON}>
            <LayoutGrid aria-hidden className="h-[18px] w-[18px]" />
          </button>
        </div>

        <div className="col-span-2 col-start-1 row-start-2 min-w-0 justify-self-start min-[1180px]:col-span-1 min-[1180px]:col-start-2 min-[1180px]:row-start-1 min-[1180px]:justify-self-center">
          <PillNav />
        </div>

        <div className="col-start-2 row-start-1 flex items-center justify-end gap-2 min-[1180px]:col-start-3">
          {/* El editor pone aquí «Publicar» (portal): necesita su contexto, que vive dentro de la página. */}
          <div id="header-editor-slot" className="contents" />
          <button type="button" onClick={() => setSearchOpen(true)} aria-label="Buscar (⌘K)" aria-haspopup="dialog" className={ICON_BUTTON}>
            <Search aria-hidden className="h-[18px] w-[18px]" />
          </button>
          {webUrl && (
            <a href={webUrl} target="_blank" rel="noopener" aria-label={`Ver mi web (${restaurant!.domain}, se abre en otra pestaña)`} className={cn(ICON_BUTTON, 'max-sm:hidden')}>
              <ExternalLink aria-hidden className="h-[17px] w-[17px]" />
            </a>
          )}
          <AccountMenu />
        </div>
      </div>
      <AllPagesSheet open={allOpen} onClose={() => setAllOpen(false)} onSearch={() => setSearchOpen(true)} />
      <CommandPalette open={searchOpen} onClose={() => setSearchOpen(false)} />
    </header>
  );
}
