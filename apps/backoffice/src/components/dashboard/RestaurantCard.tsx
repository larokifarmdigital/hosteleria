'use client';

import Link from 'next/link';
import { useIntentPrefetch } from '@/lib/navigation/useIntentPrefetch';
import type { Restaurant } from '@/lib/types';
import { StatePill, restaurantPublication } from '@/components/shared/StatePill';
import { LocaleChips } from '@/components/shared/LocaleChip';
import { formatDate } from '@/lib/utils';
import { RestaurantAvatar } from '@/components/shared/RestaurantAvatar';

interface Props {
  restaurant: Restaurant;
  href: string;
  /** Nº de cosas por resolver; `undefined` mientras se comprueba. */
  pending?: number;
}

export function RestaurantCard({ restaurant, href, pending }: Props) {
  const intent = useIntentPrefetch();
  return (
    <Link
      href={href}
      {...intent(href)}
      data-enter="card"
      className="surface-card flex h-full flex-col gap-3 rounded-[var(--radius-lg)] max-sm:gap-2 max-sm:p-3.5 border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-5 text-left transition-[border-color,box-shadow] hover:border-[color:var(--color-border-strong)] hover:shadow-[var(--shadow-lg)]"
    >
      <div className="flex items-start gap-3">
        <RestaurantAvatar restaurant={restaurant} size={44} />
        <div className="min-w-0 flex-1">
          <strong className="block text-[17px] font-semibold tracking-[-0.01em] text-[color:var(--color-ink)]">
            {restaurant.name}
          </strong>
          <span className="slug mt-0.5 block truncate">{restaurant.domain}</span>
        </div>
        <StatePill publication={restaurantPublication(restaurant)} />
      </div>

      {/* Móvil: solo nombre, estado y pendientes. */}
      <p className="m-0 text-[13px] text-[color:var(--color-muted)] max-sm:hidden">
        {restaurant.spacesCount} {restaurant.spacesCount === 1 ? 'espacio' : 'espacios'} · {restaurant.dishesCount} platos ·{' '}
        {restaurant.winesCount} vinos{restaurant.drinksCount > 0 ? ` · ${restaurant.drinksCount} bebidas` : ''}
      </p>

      {!!pending && (
        <p className="m-0 inline-flex items-center gap-2 self-start rounded-full bg-[color:var(--color-warn-soft)] px-2.5 py-1 text-[12.5px] font-semibold text-[color:var(--color-warn-fg)]">
          <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-current" />
          {pending === 1 ? '1 cosa pendiente' : `${pending} cosas pendientes`}
        </p>
      )}

      <div className="mt-auto flex items-center justify-between gap-2 border-t border-[color:var(--color-border)] pt-3 max-sm:hidden">
        <LocaleChips codes={restaurant.activeLocales} />
        <span className="slug">
          {restaurant.lastPublishedAt ? `Publicado el ${formatDate(restaurant.lastPublishedAt)}` : 'Sin publicar'}
        </span>
      </div>
    </Link>
  );
}
