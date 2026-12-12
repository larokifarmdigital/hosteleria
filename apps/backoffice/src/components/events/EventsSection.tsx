'use client';

import { useMemo, useState } from 'react';
import { Pencil } from 'lucide-react';
import type { SiteEvent } from '@hosteleria/api-client';
import { AddButton } from '@/components/shared/Button';
import { EmptyState } from '@/components/shared/EmptyState';
import { Pill } from '@/components/shared/Pill';
import { QueryBoundary } from '@/components/shared/QueryBoundary';
import { useCardHeading } from '@/components/shared/Section';
import { Table, Td } from '@/components/shared/Table';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Segmented } from '@/components/ui/Segmented';
import { ROW_ICON_BUTTON, RowMenu, type RowAction } from '@/components/ui/Sortable';
import { showSuccessToast } from '@/lib/api';
import { useDeleteEvent, useEvents, useUpdateEvent } from '@/lib/query/hooks';
import { publishIssues } from '@/core/events/domain';
import { useEditor } from '@/components/site-editor/EditorContext';
import { EventDialog } from './EventDialog';
import { eventTitle, eventWhen } from './eventFormat';

type View = 'upcoming' | 'past';
const COLUMNS = [{ label: 'Evento' }, { label: 'Cuándo' }, { label: 'Estado' }, { label: 'Acciones', hidden: true }];

function EventState({ event }: { event: SiteEvent }) {
  if (event.state === 'draft') return event.ended ? <Pill variant="warn" dot>Fechas pasadas</Pill> : <Pill variant="plain">Borrador</Pill>;
  if (event.ended) return <Pill variant="plain">Terminado</Pill>;
  if (event.ongoing) return <Pill variant="ok" live>En curso</Pill>;
  return <Pill variant="ok" dot>En la web</Pill>;
}

/**
 * Agenda del restaurante. Un evento publicado sale en la web en el siguiente build
 * (uno o dos minutos) sin pasar por «Publicar cambios», y se quita solo al terminar.
 */
export function EventsSection() {
  const { restaurant, spaces, locales, localeNames, defaultLocale } = useEditor();
  const slug = restaurant.slug;
  const query = useEvents(slug);
  const update = useUpdateEvent(slug);
  const remove = useDeleteEvent(slug);
  const CardHeading = useCardHeading();
  const [view, setView] = useState<View>('upcoming');
  const [editing, setEditing] = useState<SiteEvent | 'new' | null>(null);
  const [copyOf, setCopyOf] = useState<SiteEvent | null>(null);
  const [deleting, setDeleting] = useState<SiteEvent | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const busy = update.isPending || remove.isPending;

  const events = useMemo(() => query.data ?? [], [query.data]);
  const upcoming = events.filter(e => !e.ended);
  const past = events.filter(e => e.ended).reverse();
  const list = view === 'upcoming' ? upcoming : past;
  const spaceName = (id: string | null) => (id && spaces.length > 1 ? spaces.find(s => s.id === id)?.name : undefined);
  const title = (e: SiteEvent) => eventTitle(e, defaultLocale);

  const setState = (e: SiteEvent, state: SiteEvent['state']) => {
    // Lo que falta se ve al abrirlo: sin eso, el error del api solo diría lo primero.
    if (state === 'published' && publishIssues(e, defaultLocale).length > 0) { setEditing(e); return; }
    update.mutateAsync({ id: e.id, body: { state } }).then(() => {
      const message = state === 'published' ? 'Sale en tu web en uno o dos minutos.' : 'Se quitará de tu web en uno o dos minutos.';
      showSuccessToast(state === 'published' ? 'Evento publicado' : 'Evento quitado de la web', message);
      setAnnouncement(`${title(e)}: ${message}`);
    }, () => {});
  };

  const actions = (e: SiteEvent): RowAction[] => [
    { label: 'Editar', onSelect: () => setEditing(e) },
    ...(e.ended ? [] : e.state === 'published'
      ? [{ label: 'Quitar de la web', disabled: busy, onSelect: () => setState(e, 'draft') }]
      : [{ label: 'Publicar en la web', disabled: busy, onSelect: () => setState(e, 'published') }]),
    { label: 'Duplicar', onSelect: () => { setCopyOf(e); setEditing('new'); } },
    { label: 'Eliminar', danger: true, separated: true, disabled: busy, onSelect: () => setDeleting(e) }
  ];

  const when = (e: SiteEvent) => eventWhen(e);

  return (
    <section aria-labelledby="agenda-titulo">
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className={CardHeading === 'h3' ? 'sr-only' : undefined}>
          <CardHeading id="agenda-titulo" className="m-0 text-[15px] font-bold tracking-[-0.005em]">Agenda</CardHeading>
        </div>
        {events.length > 0 && (
          <Segmented
            label="Qué eventos ver"
            value={view}
            onChange={setView}
            options={[
              { value: 'upcoming', label: `Próximos · ${upcoming.length}` },
              { value: 'past', label: `Pasados · ${past.length}` }
            ]}
          />
        )}
        <AddButton label="Añadir evento" className="ml-auto" onClick={() => { setCopyOf(null); setEditing('new'); }} />
      </div>

      <QueryBoundary queries={[query]} skeleton="table">
        {list.length === 0 ? (
          view === 'upcoming' ? (
            <EmptyState title="No hay eventos próximos">
              Conciertos, catas, menús de fechas especiales… Lo que publiques sale en tu web y se quita solo cuando termina.
            </EmptyState>
          ) : (
            <EmptyState title="Aún no hay eventos pasados">Aquí quedan los que ya terminaron, para duplicarlos otro año.</EmptyState>
          )
        ) : (
          <>
            <ul aria-label={view === 'upcoming' ? 'Próximos eventos' : 'Eventos pasados'} className="m-0 flex list-none flex-col gap-2.5 p-0 md:hidden">
              {list.map(e => (
                <li key={e.id} className="surface-card relative flex items-center gap-2 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] py-2.5 pl-4 pr-2">
                  <div className="min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => setEditing(e)}
                      className="block w-full cursor-pointer truncate border-0 bg-transparent p-0 text-left text-[15px] font-semibold text-[color:var(--color-ink)] after:absolute after:inset-0 after:rounded-[var(--radius-lg)]"
                    >
                      <span className="sr-only">Editar </span>{title(e)}
                    </button>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[12.5px] text-[color:var(--color-muted)]">
                      <span>{when(e)}</span>
                      {spaceName(e.spaceId) && <span>· {spaceName(e.spaceId)}</span>}
                      <EventState event={e} />
                    </div>
                  </div>
                  <div className="relative z-[1]">
                    <RowMenu name={title(e)} actions={actions(e)} />
                  </div>
                </li>
              ))}
            </ul>
            <Table caption={view === 'upcoming' ? 'Próximos eventos' : 'Eventos pasados'} columns={COLUMNS} className="max-md:hidden">
              {list.map(e => (
                <tr key={e.id}>
                  <Td>
                    <button
                      type="button"
                      onClick={() => setEditing(e)}
                      className="inline-flex min-h-8 cursor-pointer items-center border-0 bg-transparent p-0 text-left text-[14.5px] font-semibold tracking-[-0.01em] text-[color:var(--color-ink)] underline-offset-2 hover:underline"
                    >
                      {title(e)}
                    </button>
                    {spaceName(e.spaceId) && <div className="text-[12.5px] text-[color:var(--color-muted)]">{spaceName(e.spaceId)}</div>}
                  </Td>
                  <Td className="whitespace-nowrap text-[color:var(--color-ink-soft)]">{when(e)}</Td>
                  <Td><EventState event={e} /></Td>
                  <Td className="w-[1%] whitespace-nowrap">
                    <div className="flex justify-end gap-1">
                      <button type="button" aria-label={`Editar ${title(e)}`} title="Editar" className={ROW_ICON_BUTTON} onClick={() => setEditing(e)}>
                        <Pencil aria-hidden className="h-[18px] w-[18px]" />
                      </button>
                      <RowMenu name={title(e)} actions={actions(e)} />
                    </div>
                  </Td>
                </tr>
              ))}
            </Table>
          </>
        )}
      </QueryBoundary>
      <p role="status" className="sr-only">{announcement}</p>

      {editing && (
        <EventDialog
          restaurantSlug={slug}
          locales={locales}
          defaultLocale={defaultLocale}
          localeNames={localeNames}
          spaces={spaces}
          event={editing === 'new' ? null : editing}
          copyOf={editing === 'new' ? copyOf : null}
          onClose={() => { setEditing(null); setCopyOf(null); }}
        />
      )}

      <ConfirmDialog
        open={!!deleting}
        onOpenChange={open => { if (!open) setDeleting(null); }}
        title={deleting ? `¿Eliminar «${title(deleting)}»?` : ''}
        confirmLabel="Sí, eliminar"
        pendingLabel="Eliminando…"
        pending={remove.isPending}
        onConfirm={() => {
          if (!deleting) return;
          remove.mutateAsync(deleting.id).then(() => { showSuccessToast('Evento eliminado'); setDeleting(null); }, () => {});
        }}
      >
        <p className="m-0">
          {deleting?.state === 'published' && !deleting.ended
            ? 'Se quita también de tu web en uno o dos minutos. No se puede deshacer.'
            : 'No se puede deshacer.'}
        </p>
      </ConfirmDialog>
    </section>
  );
}
