'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ExternalLink, Home, Images, LayoutGrid, LayoutList, PanelTop, Search, Store, Users, UtensilsCrossed, type LucideIcon } from 'lucide-react';
import { BrandLogo } from '@/components/shared/BrandLogo';
import { cn } from '@/lib/utils';
import { useClipIndicator } from '@/lib/motion';
import { AccountMenu } from './AccountMenu';
import { RestaurantSwitcher } from './RestaurantSwitcher';
import { AllPagesSheet } from './AllPagesSheet';
import { CommandPalette } from './CommandPalette';
import { PARTS, sectionHref, useScope, type PartId } from './nav';
import { useIntentPrefetch } from '@/lib/navigation/useIntentPrefetch';

export const ICON_BUTTON = 'relative grid h-10 w-10 flex-shrink-0 cursor-pointer place-items-center rounded-full border border-[color:var(--color-border-strong)] bg-transparent text-[color:var(--color-ink-soft)] transition-[background-color,color,scale] duration-200 hover:bg-[color:var(--color-surface-2)] hover:text-[color:var(--color-ink)] active:scale-[0.93]';

const PART_ICONS: Record<PartId, LucideIcon> = { carta: UtensilsCrossed, web: PanelTop, negocio: Store, fotos: Images };

function useMainNav() {
  const pathname = usePathname();
  const { restaurant, admin, home, part, single } = useScope();
  const main = [
    ...(single ? [] : [{ id: 'restaurants', label: 'Restaurantes', href: '/restaurants', on: pathname.startsWith('/restaurants'), Icon: LayoutList }]),
    ...(admin ? [{ id: 'users', label: 'Usuarios', href: '/settings', on: pathname.startsWith('/settings'), Icon: Users }] : [])
  ];
  const homeOn = !single && pathname === home;
  return { pathname, restaurant, single, part, main, home, homeOn };
}

export function BottomNav() {
  const { restaurant, single, part, main, home, homeOn } = useMainNav();
  // Con un solo restaurante no queda navegación principal: abajo van las partes del restaurante.
  const parts = single && restaurant
    ? PARTS.map(p => ({ id: p.id as string, label: p.label, href: sectionHref(restaurant.slug, p.first), on: part === p.id, Icon: PART_ICONS[p.id] }))
    : [];
  const all = single ? parts : [{ id: 'home', label: 'Inicio', href: home, on: homeOn, Icon: Home }, ...main];
  return (
    <nav aria-label={single && restaurant ? `Partes de ${restaurant.name}` : 'Principal'} className="bottom-nav fixed inset-x-0 bottom-0 z-30 border-t border-[color:var(--color-border)] bg-[color:var(--color-surface)] pb-[env(safe-area-inset-bottom)] sm:hidden">
      <ul className="m-0 flex list-none p-0">
        {all.map(({ id, label, href, on, Icon }) => (
          <li key={id} className="flex-1">
            <Link
              href={href}
              aria-current={on ? 'page' : undefined}
              className={cn('flex h-[60px] flex-col items-center justify-center gap-1 text-[11.5px] font-medium', on ? 'text-[color:var(--color-accent-fg)]' : 'text-[color:var(--color-muted)]')}
            >
              <span aria-hidden className={cn('grid h-7 w-12 place-items-center rounded-full transition-colors', on && 'bg-[color:var(--color-accent-soft)]')}><Icon className="h-[19px] w-[19px]" /></span>
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function PillNav() {
  const ref = useRef<HTMLElement>(null);
  const { pathname, main, home, homeOn } = useMainNav();
  const intent = useIntentPrefetch();
  const activeKey = main.find(i => i.on)?.id ?? (homeOn ? 'home' : 'none');
  useClipIndicator(ref, '[aria-current]:not(.pill-home)', `${activeKey}:${main.map(i => i.id).join()}`, { className: 'clip-brand' });

  return (
    <nav
      ref={ref}
      aria-label="Principal"
      className="relative flex max-w-full items-center gap-0.5 overflow-x-auto rounded-full bg-[color:var(--color-secondary)] p-1 text-[color:var(--color-on-secondary)] [scrollbar-width:none]"
    >
      <Link
        href={home}
        {...intent(home)}
        aria-label="Inicio"
        aria-current={homeOn ? 'page' : undefined}
        className="pill-home grid h-[34px] focus-visible:outline-[color:var(--color-on-secondary)] w-[34px] flex-shrink-0 place-items-center rounded-full bg-[color:var(--color-bg)] text-[color:var(--color-ink)]"
      >
        <Home aria-hidden className="h-[17px] w-[17px]" />
      </Link>
      {main.map(item => (
        <Link
          key={item.id}
          href={item.href}
          {...intent(item.href)}
          // Dentro de un restaurante «Restaurantes» sigue marcado sin ser la página actual.
          aria-current={item.on ? (item.href === pathname ? 'page' : 'true') : undefined}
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
      <div className="mx-auto grid max-w-[1480px] grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-2.5 px-4 py-2.5 sm:gap-x-4 sm:py-3 md:px-6 lg:px-8 min-[1180px]:h-[84px] min-[1180px]:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] min-[1180px]:py-0">
        <div className="col-start-1 row-start-1 flex min-w-0 items-center gap-2.5">
          <Link href={home} aria-label="Hostely, inicio" className="flex flex-shrink-0 items-center rounded-[10px] py-1 pr-1">
            <BrandLogo variant="symbol" height={30} className="sm:hidden" />
            <BrandLogo height={30} className="max-sm:hidden" />
          </Link>
          <RestaurantSwitcher />
          <button type="button" aria-label="Todas las páginas" aria-haspopup="dialog" onClick={() => setAllOpen(true)} className={cn(ICON_BUTTON, 'max-sm:hidden')}>
            <LayoutGrid aria-hidden className="h-[18px] w-[18px]" />
          </button>
        </div>

        <div className="col-span-2 col-start-1 row-start-2 min-w-0 justify-self-start max-sm:hidden min-[1180px]:col-span-1 min-[1180px]:col-start-2 min-[1180px]:row-start-1 min-[1180px]:justify-self-center">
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
