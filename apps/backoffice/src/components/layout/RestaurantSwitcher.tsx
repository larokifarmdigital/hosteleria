'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { Check, ChevronDown, LayoutList } from 'lucide-react';
import { RestaurantAvatar } from '@/components/shared/RestaurantAvatar';
import { restaurantPublication } from '@/components/shared/StatePill';
import { Pill } from '@/components/shared/Pill';
import { useScope } from './nav';
import { useIntentPrefetch } from '@/lib/navigation/useIntentPrefetch';

const ITEM = 'flex min-h-11 cursor-pointer items-center gap-2.5 rounded-[10px] px-2.5 text-[14.5px] text-[color:var(--color-ink)] no-underline outline-none data-[highlighted]:bg-[color:var(--color-surface-2)]';

/** Al cambiar de restaurante se conserva la parte abierta (de la carta de uno a la del otro). */
export function RestaurantSwitcher() {
  const { restaurant, restaurants, admin, single } = useScope();
  const section = useSearchParams().get('s');
  const label = restaurant ? restaurant.name : 'Todos los restaurantes';
  const intent = useIntentPrefetch();

  if (single && restaurant) {
    return (
      <span className="inline-flex min-h-10 min-w-0 items-center gap-2 rounded-full border border-[color:var(--color-border-strong)] py-1 pl-1 pr-3.5 font-semibold">
        <RestaurantAvatar restaurant={restaurant} size={28} className="!rounded-full !p-0.5" />
        <span className="truncate">{restaurant.name}</span>
      </span>
    );
  }

  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger
        aria-label={`Restaurante: ${label}. Cambiar`}
        className="inline-flex min-h-10 min-w-0 cursor-pointer items-center gap-2 rounded-full border border-[color:var(--color-border-strong)] bg-[color:var(--color-surface)] py-1 pl-1 pr-3 font-semibold max-sm:pl-3 transition-colors hover:bg-[color:var(--color-surface-2)] data-[state=open]:bg-[color:var(--color-surface-2)]"
      >
        <span className="contents max-sm:hidden">
          {restaurant
            ? <RestaurantAvatar restaurant={restaurant} size={28} className="!rounded-full !p-0.5" />
            : <span aria-hidden className="grid h-7 w-7 place-items-center rounded-full bg-[color:var(--color-surface-2)]"><LayoutList className="h-4 w-4" /></span>}
        </span>
        <span className="min-w-0 max-w-[160px] truncate max-md:max-w-none">{label}</span>
        <ChevronDown aria-hidden className="h-4 w-4 flex-shrink-0 text-[color:var(--color-muted)]" />
      </DropdownMenu.Trigger>
      {/* Sin portal: el menú queda dentro de la cabecera (un landmark), no suelto en <body>. */}
        <DropdownMenu.Content align="start" sideOffset={8} className="z-[60] w-[min(300px,calc(100vw-24px))] rounded-[18px] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-2 shadow-[var(--shadow-lg)]">
          <DropdownMenu.Label className="px-2.5 pb-1.5 pt-1 text-[12px] font-semibold uppercase tracking-[0.06em] text-[color:var(--color-muted)]">Editando</DropdownMenu.Label>
          {restaurants.map(r => {
            const pub = restaurantPublication(r);
            return (
              <DropdownMenu.Item key={r.id} asChild>
                <Link href={`/restaurants/${r.slug}${section ? `?s=${section}` : ''}`} {...intent(`/restaurants/${r.slug}${section ? `?s=${section}` : ''}`)} aria-current={r.slug === restaurant?.slug ? 'page' : undefined} className={ITEM}>
                  <RestaurantAvatar restaurant={r} size={28} className="!rounded-full !p-0.5" />
                  <span className="min-w-0 flex-1 truncate">{r.name}</span>
                  {r.slug === restaurant?.slug
                    ? <Check aria-label="Abierto ahora" className="h-4 w-4 text-[color:var(--color-accent-fg)]" />
                    : pub !== 'published' && <Pill variant="warn">{pub === 'never' ? 'Sin publicar' : 'Cambios'}</Pill>}
                </Link>
              </DropdownMenu.Item>
            );
          })}
          {admin && (
            <>
              <DropdownMenu.Separator className="my-1.5 h-px bg-[color:var(--color-border)]" />
              <DropdownMenu.Item asChild>
                <Link href="/restaurants" className={ITEM}><LayoutList aria-hidden className="h-[18px] w-[18px] text-[color:var(--color-muted)]" />Todos los restaurantes</Link>
              </DropdownMenu.Item>
            </>
          )}
        </DropdownMenu.Content>
    </DropdownMenu.Root>
  );
}
