'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Plus, Search } from 'lucide-react';
import { AddRestaurantDialog } from '@/components/restaurant/AddRestaurantDialog';
import { Button } from '@/components/shared/Button';
import { EmptyState } from '@/components/shared/EmptyState';
import { LocaleChips } from '@/components/shared/LocaleChip';
import { QueryBoundary } from '@/components/shared/QueryBoundary';
import { PageHeader } from '@/components/shared/PageHeader';
import { StatePill, restaurantPublication } from '@/components/shared/StatePill';
import { Table, Td } from '@/components/shared/Table';
import { formatDate } from '@/lib/utils';
import { Kpi } from '@/components/shared/Kpi';
import { Segmented } from '@/components/ui/Segmented';
import { UnderlineTabs } from '@/components/ui/UnderlineTabs';
import { TextInput } from '@/components/ui/inputs';
import { usePendingTasksOf, useRestaurants, useSession } from '@/lib/query/hooks';
import { useIntentPrefetch } from '@/lib/navigation/useIntentPrefetch';
import { RestaurantAvatar } from '@/components/shared/RestaurantAvatar';
import { DeleteRestaurantDialog } from '@/components/restaurant/DeleteRestaurantDialog';
import { SvgIcon } from '@/components/ui/SvgIcon';
import { ROW_ICON_BUTTON } from '@/components/ui/Sortable';
import trashIcon from '@/assets/icons/trash-2.svg';
import pencilIcon from '@/assets/icons/pencil.svg';
import type { Restaurant } from '@hosteleria/api-client';

const COLUMNS = [
  { label: 'Restaurante' },
  { label: 'Estado' },
  { label: 'Pendiente' },
  { label: 'Idiomas' },
  { label: 'Carta' },
  { label: 'Publicado' },
  { label: 'Acciones', hidden: true }
];

export function RestaurantsPageClient() {
  const restaurantsQuery = useRestaurants();
  const restaurants = restaurantsQuery.data ?? [];
  const { data: user } = useSession();
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState<Restaurant | null>(null);
  const isAdmin = user?.role === 'admin';
  const intent = useIntentPrefetch();
  const [view, setView] = useState<'all' | 'changes'>('all');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<'name' | 'pending' | 'published'>('name');
  const taskQueries = usePendingTasksOf(restaurants.map(r => r.slug));
  const pendingOf = Object.fromEntries(restaurants.map((r, i) => [r.slug, taskQueries[i]?.data?.filter(t => t.type !== 'unpublished').length]));
  const withChanges = restaurants.filter(r => restaurantPublication(r) !== 'published');
  const published = restaurants.filter(r => restaurantPublication(r) !== 'never').length;
  const spaces = restaurants.reduce((n, r) => n + r.spacesCount, 0);
  const dishes = restaurants.reduce((n, r) => n + r.dishesCount, 0);
  const fold = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const rows = useMemo(() => {
    const q = fold(query.trim());
    const list = (view === 'changes' ? withChanges : restaurants).filter(r => !q || fold(`${r.name} ${r.domain ?? ''}`).includes(q));
    const time = (r: Restaurant) => (r.lastPublishedAt ? Date.parse(r.lastPublishedAt) : 0);
    return [...list].sort((a, b) =>
      sort === 'pending' ? (pendingOf[b.slug] ?? 0) - (pendingOf[a.slug] ?? 0) || a.name.localeCompare(b.name)
        : sort === 'published' ? time(b) - time(a)
          : a.name.localeCompare(b.name, 'es'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restaurants, view, query, sort, JSON.stringify(pendingOf)]);

  return (
    <>
      <PageHeader
        title="Restaurantes"
        action={isAdmin && (
          <Button variant="primary" data-add-restaurant className="max-sm:w-11 max-sm:px-0" onClick={() => setAdding(true)}>
            <Plus aria-hidden className="h-4 w-4" />
            <span className="max-sm:sr-only">Añadir restaurante</span>
          </Button>
        )}
      >
        Cada restaurante tiene su propia web: lo que les falta y cuándo se publicaron.
      </PageHeader>
      {adding && <AddRestaurantDialog takenSlugs={restaurants.map(r => r.slug)} onClose={() => setAdding(false)} />}
      {deleting && (
        <DeleteRestaurantDialog
          restaurant={deleting}
          onClose={() => setDeleting(null)}
          returnFocusTo={() => document.querySelector<HTMLElement>('[data-add-restaurant]') ?? document.querySelector<HTMLElement>('h1')}
        />
      )}

      <QueryBoundary queries={[restaurantsQuery]} skeleton="table">
      {restaurants.length === 0 ? (
        <EmptyState title="Todavía no tienes ningún restaurante asignado">
          Pide a un administrador que te dé acceso al tuyo.
        </EmptyState>
      ) : (
        <>
        <UnderlineTabs
          label="Ver restaurantes"
          value={view}
          onSelect={id => setView(id as 'all' | 'changes')}
          tabs={[{ id: 'all', label: 'Todos', count: restaurants.length }, { id: 'changes', label: 'Con cambios', count: withChanges.length }]}
        />
        <div role="region" aria-label="Cifras" tabIndex={0} className="-mx-4 mb-[18px] flex snap-x gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-[18px] sm:overflow-visible sm:px-0 sm:pb-0 xl:grid-cols-4">
          <Kpi label="Restaurantes" value={restaurants.length} hint={`${published} con la web publicada`} />
          <Kpi label="Cambios sin publicar" value={withChanges.length} hint={withChanges.length ? withChanges.map(r => r.name).join(', ') : 'Todas las webs al día'} />
          <Kpi label="Espacios" value={spaces} hint={`${restaurants.filter(r => r.spacesCount > 1).length} con varios espacios`} />
          <Kpi label="Platos en las cartas" value={dishes} hint={`${restaurants.reduce((n, r) => n + r.winesCount, 0)} vinos`} />
        </div>
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <div className="relative min-w-[200px] flex-1 sm:max-w-[320px]">
            <Search aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[color:var(--color-muted)]" />
            <TextInput id="buscar-restaurante" type="search" autoComplete="off" aria-label="Buscar restaurante" placeholder="Buscar restaurante" className="rounded-full pl-10" value={query} onChange={e => setQuery(e.target.value)} />
          </div>
          <div className="max-sm:hidden">
          <Segmented
            label="Ordenar por"
            value={sort}
            onChange={v => setSort(v as typeof sort)}
            options={[{ value: 'name', label: 'Nombre' }, { value: 'pending', label: 'Pendiente' }, { value: 'published', label: 'Publicado' }]}
          />
          </div>
          <p role="status" className="m-0 ml-auto text-[13.5px] text-[color:var(--color-muted)]">{rows.length === 1 ? '1 restaurante' : `${rows.length} restaurantes`}</p>
        </div>
        {rows.length === 0 ? (
          <p className="m-0 rounded-[var(--radius-lg)] border border-dashed border-[color:var(--color-border-strong)] p-6 text-center text-[14px] text-[color:var(--color-muted)]">
            {view === 'changes' && !query ? 'Todas las webs están al día.' : `Ningún restaurante con «${query}».`}
          </p>
        ) : (
        <>
        <ul aria-label="Restaurantes" className="m-0 flex list-none flex-col gap-2.5 p-0 md:hidden">
          {rows.map(r => (
            <li key={r.id} data-enter="row" className="surface-card relative flex items-center gap-3 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-3.5">
              <RestaurantAvatar restaurant={r} size={44} />
              <div className="min-w-0 flex-1">
                <Link href={`/restaurants/${r.slug}`} {...intent(`/restaurants/${r.slug}`)} className="block truncate font-semibold text-[color:var(--color-ink)] after:absolute after:inset-0 after:rounded-[var(--radius-lg)]">{r.name}</Link>
                <span className="slug block truncate">{r.domain}</span>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px]">
                  <StatePill publication={restaurantPublication(r)} />
                  {!!pendingOf[r.slug] && <span className="font-medium text-[color:var(--color-warn-fg)]">{pendingOf[r.slug] === 1 ? '1 cosa pendiente' : `${pendingOf[r.slug]} pendientes`}</span>}
                </div>
              </div>
              {isAdmin && (
                <button
                  type="button"
                  aria-label={`Eliminar ${r.name}`}
                  onClick={() => setDeleting(r)}
                  className={`${ROW_ICON_BUTTON} relative z-[1] hover:bg-[color:var(--color-danger-soft)] hover:text-[color:var(--color-danger)]`}
                >
                  <SvgIcon src={trashIcon} size={16} tint />
                </button>
              )}
            </li>
          ))}
        </ul>
        <Table caption="Restaurantes" columns={COLUMNS} className="max-md:hidden">
          {rows.map(r => (
            <tr key={r.id}>
              <Td>
                <div className="flex items-center gap-3">
                  <RestaurantAvatar restaurant={r} size={40} />
                  <div className="min-w-0">
                    <strong className="block whitespace-nowrap font-semibold text-[color:var(--color-ink)]">{r.name}</strong>
                    <span className="slug block whitespace-nowrap">{r.domain}</span>
                  </div>
                </div>
              </Td>
              <Td><StatePill publication={restaurantPublication(r)} className="whitespace-nowrap" /></Td>
              <Td className="whitespace-nowrap">
                {pendingOf[r.slug] === undefined ? <span className="text-[color:var(--color-muted)]">…</span>
                  : pendingOf[r.slug] ? <span className="font-medium text-[color:var(--color-warn-fg)]">{pendingOf[r.slug] === 1 ? '1 cosa' : `${pendingOf[r.slug]} cosas`}</span>
                    : <span className="text-[color:var(--color-ok-fg)]">Nada</span>}
              </Td>
              <Td><LocaleChips codes={r.activeLocales} nowrap /></Td>
              <Td className="whitespace-nowrap text-[color:var(--color-ink-soft)]">
                {r.spacesCount > 1 ? `${r.spacesCount} espacios · ` : ''}{r.dishesCount} platos{r.winesCount > 0 ? ` · ${r.winesCount} vinos` : ''}
              </Td>
              <Td className="slug whitespace-nowrap">{r.lastPublishedAt ? formatDate(r.lastPublishedAt) : 'Nunca'}</Td>
              <Td>
                <div className="flex items-center justify-end gap-1">
                <Link href={`/restaurants/${r.slug}`} {...intent(`/restaurants/${r.slug}`)} aria-label={`Editar ${r.name}`} title="Editar" className={ROW_ICON_BUTTON}>
                  <SvgIcon src={pencilIcon} size={18} tint />
                </Link>
                {isAdmin && (
                  <button
                    type="button"
                    aria-label={`Eliminar ${r.name}`}
                    onClick={() => setDeleting(r)}
                    title="Eliminar"
                    className={`${ROW_ICON_BUTTON} hover:bg-[color:var(--color-danger-soft)] hover:text-[color:var(--color-danger)]`}
                  >
                    <SvgIcon src={trashIcon} size={16} tint />
                  </button>
                )}
                </div>
              </Td>
            </tr>
          ))}
        </Table>
        </>
        )}
        </>
      )}
      </QueryBoundary>
    </>
  );
}
