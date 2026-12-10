'use client';

import { useState } from 'react';
import { Search } from 'lucide-react';
import { Kpi, KPI_GRID } from '@/components/shared/Kpi';
import { cn } from '@/lib/utils';
import { UnderlineTabs } from '@/components/ui/UnderlineTabs';
import { TextInput, Select } from '@/components/ui/inputs';
import { Pencil, Plus } from 'lucide-react';
import { ROW_ICON_BUTTON } from '@/components/ui/Sortable';
import type { User } from '@hosteleria/api-client';
import { UserDialog } from '@/components/settings/UserDialog';
import { UserRowActions } from '@/components/settings/UserRowActions';
import { Button } from '@/components/shared/Button';
import { QueryBoundary } from '@/components/shared/QueryBoundary';
import { PageHeader } from '@/components/shared/PageHeader';
import { Pill } from '@/components/shared/Pill';
import { Table, Td } from '@/components/shared/Table';
import { formatDate } from '@/lib/utils';
import { useRestaurants, useSession, useUsers } from '@/lib/query/hooks';

const USER_COLUMNS = [{ label: 'Usuario' }, { label: 'Rol' }, { label: 'Restaurantes' }, { label: 'Estado' }, { label: 'Último acceso' }, { label: 'Acciones', hidden: true }];

type Editing = { kind: 'user'; user: User | null } | null;

export function SettingsPageClient() {
  const { data: me } = useSession();
  const usersQuery = useUsers();
  const restaurantsQuery = useRestaurants();
  const users = usersQuery.data ?? [];
  const restaurants = restaurantsQuery.data ?? [];
  const [editing, setEditing] = useState<Editing>(null);
  const [view, setView] = useState<'all' | 'active' | 'waiting' | 'suspended'>('all');
  const [query, setQuery] = useState('');
  const stateOf = (u: User) => (u.suspended ? 'suspended' : u.lastAccessAt ? 'active' : 'waiting');
  const count = (state: string) => users.filter(u => stateOf(u) === state).length;
  const fold = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const views = [
    { id: 'all', label: 'Todas', count: users.length },
    { id: 'active', label: 'Activas', count: count('active') },
    { id: 'waiting', label: 'Aún no han entrado', count: count('waiting') },
    { id: 'suspended', label: 'Suspendidas', count: count('suspended') }
  ];
  const shown = users.filter(u => (view === 'all' || stateOf(u) === view) && (!query.trim() || fold(`${u.name} ${u.email}`).includes(fold(query.trim()))));

  return (
    <>
      <PageHeader
        title="Usuarios"
        action={
          <Button variant="primary" className="max-sm:w-11 max-sm:px-0" onClick={() => setEditing({ kind: 'user', user: null })}>
            <Plus aria-hidden className="h-4 w-4" />
            <span className="max-sm:sr-only">Añadir usuario</span>
          </Button>
        }
      >
        Quién entra al backoffice y qué restaurantes puede editar cada persona.
      </PageHeader>

      <QueryBoundary queries={[usersQuery, restaurantsQuery]} skeleton="table">
      {/* Oculto en móvil: los filtros ya llevan sus números. */}
      <div role="region" aria-label="Cifras" className={cn(KPI_GRID, 'max-sm:hidden')}>
        <Kpi label="Personas" value={users.length} hint={`${users.filter(u => u.role === 'admin').length} con administración`} />
        <Kpi label="Activas" value={count('active')} hint="Ya han entrado alguna vez" />
        <Kpi label="Aún no han entrado" value={count('waiting')} hint={count('waiting') ? 'Pásales su enlace de invitación' : 'Nadie pendiente'} />
        <Kpi label="Suspendidas" value={count('suspended')} hint="No pueden entrar" />
      </div>
      <div className="max-sm:hidden">
        <UnderlineTabs label="Ver usuarios" value={view} onSelect={id => setView(id as typeof view)} tabs={views} />
      </div>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        {/* Móvil: selector en vez de pestañas (no caben). */}
        <div className="w-full sm:hidden">
          <Select aria-label="Ver usuarios" value={view} onChange={e => setView(e.target.value as typeof view)}>
            {views.map(v => <option key={v.id} value={v.id}>{`${v.label} · ${v.count}`}</option>)}
          </Select>
        </div>
        <div className="relative min-w-[200px] flex-1 sm:max-w-[320px]">
          <Search aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[color:var(--color-muted)]" />
          <TextInput id="buscar-usuario" type="search" autoComplete="off" aria-label="Buscar por nombre o email" placeholder="Buscar por nombre o email" className="rounded-full pl-10" value={query} onChange={e => setQuery(e.target.value)} />
        </div>
        <p role="status" className="m-0 ml-auto text-[13.5px] text-[color:var(--color-muted)]">{shown.length === 1 ? '1 persona' : `${shown.length} personas`}</p>
      </div>
      {shown.length === 0 ? (
        <p className="m-0 rounded-[var(--radius-lg)] border border-dashed border-[color:var(--color-border-strong)] p-6 text-center text-[14px] text-[color:var(--color-muted)]">Nadie coincide con lo que buscas.</p>
      ) : (
      <>
      <ul aria-label="Usuarios" className="m-0 flex list-none flex-col gap-2.5 p-0 md:hidden">
        {shown.map(u => (
          <li key={u.id} data-enter="row" className="surface-card flex items-center gap-3 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-3.5">
            <div aria-hidden className="grid h-11 w-11 flex-shrink-0 place-items-center rounded-full text-[13px] font-bold text-white" style={{ background: u.avatarColor }}>{u.initials}</div>
            <div className="min-w-0 flex-1">
              <strong className="block truncate font-semibold">{u.name}</strong>
              <span className="slug block truncate">{u.email}</span>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                {u.role === 'admin' ? <Pill variant="accent">Administrador</Pill> : <Pill>Editor</Pill>}
                {u.suspended ? <Pill variant="danger" dot>Suspendida</Pill> : u.lastAccessAt ? <Pill variant="ok" dot>Activa</Pill> : <Pill variant="warn" dot>Aún no ha entrado</Pill>}
              </div>
              <p className="m-0 mt-1 truncate text-[12.5px] text-[color:var(--color-muted)]">
                {u.restaurants.includes('*') ? 'Todos los restaurantes' : u.restaurants.length === 0 ? 'Ningún restaurante' : u.restaurants.map(slug => restaurants.find(r => r.slug === slug)?.name ?? slug).join(', ')}
              </p>
            </div>
            <div className="flex flex-shrink-0 flex-col items-center gap-0.5">
              <button type="button" className={ROW_ICON_BUTTON} aria-label={`Editar a ${u.name}`} onClick={() => setEditing({ kind: 'user', user: u })}>
                <Pencil aria-hidden className="h-[18px] w-[18px]" />
              </button>
              <UserRowActions user={u} isSelf={u.id === me?.id} />
            </div>
          </li>
        ))}
      </ul>
      <Table caption="Usuarios" columns={USER_COLUMNS} className="max-md:hidden">
        {shown.map(u => (
          <tr key={u.id}>
            <Td>
              <div className="flex items-center gap-3">
                <div
                  aria-hidden
                  className="grid h-10 w-10 flex-shrink-0 place-items-center rounded-full text-[13px] font-bold text-white"
                  style={{ background: u.avatarColor }}
                >
                  {u.initials}
                </div>
                <div className="min-w-0">
                  <strong className="block font-semibold text-[color:var(--color-ink)]">{u.name}</strong>
                  <span className="slug">{u.email}</span>
                </div>
              </div>
            </Td>
            <Td>
              <div className="flex flex-wrap gap-1">
                {u.role === 'admin' ? <Pill variant="accent">Administrador</Pill> : <Pill>Editor</Pill>}
              </div>
            </Td>
            <Td>
              {u.restaurants.includes('*') ? (
                <span className="text-[13px] text-[color:var(--color-ink-soft)]">Todos</span>
              ) : u.restaurants.length === 0 ? (
                <span className="text-[13px] text-[color:var(--color-muted)]">Ninguno</span>
              ) : (
                <div className="flex flex-wrap gap-1">
                  {u.restaurants.map(slug => (
                    <Pill key={slug}>{restaurants.find(r => r.slug === slug)?.name ?? slug}</Pill>
                  ))}
                </div>
              )}
            </Td>
            <Td>
              {u.suspended ? <Pill variant="danger" dot>Suspendida</Pill> : u.lastAccessAt ? <Pill variant="ok" dot>Activa</Pill> : <Pill variant="warn" dot>Aún no ha entrado</Pill>}
            </Td>
            <Td className="slug whitespace-nowrap">{u.lastAccessAt ? formatDate(u.lastAccessAt) : '—'}</Td>
            <Td className="w-[1%] whitespace-nowrap">
              <div className="flex justify-end gap-1">
                <button type="button" className={ROW_ICON_BUTTON} aria-label={`Editar a ${u.name}`} title="Editar" onClick={() => setEditing({ kind: 'user', user: u })}>
                  <Pencil aria-hidden className="h-[18px] w-[18px]" />
                </button>
                <UserRowActions user={u} isSelf={u.id === me?.id} />
              </div>
            </Td>
          </tr>
        ))}
      </Table>
      </>
      )}
      </QueryBoundary>

      {editing?.kind === 'user' && (
        <UserDialog
          key={editing.user?.id ?? 'nuevo'}
          user={editing.user}
          restaurants={restaurants}
          currentUserId={me?.id ?? ''}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}
