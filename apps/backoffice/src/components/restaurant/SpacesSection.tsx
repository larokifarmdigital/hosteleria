'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Pencil } from 'lucide-react';
import { Table, Td } from '@/components/shared/Table';
import { ROW_ICON_BUTTON, RowMenu } from '@/components/ui/Sortable';
import type { Restaurant, Space } from '@hosteleria/api-client';
import { AddButton, Button } from '@/components/shared/Button';
import { Modal } from '@/components/ui/Modal';
import { Field } from '@/components/ui/Field';
import { TextInput } from '@/components/ui/inputs';
import { EmptyState } from '@/components/shared/EmptyState';
import { Pill } from '@/components/shared/Pill';
import { StatePill, spacePublication } from '@/components/shared/StatePill';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { SWITCH_INPUT } from '@/components/ui/inputs';
import { showSuccessToast } from '@/lib/api';
import { useDeleteSpace, useUpdateSpace } from '@/lib/query/hooks';
import { spaceTypeLabel } from '@/lib/spaces';
import { AddSpaceDialog } from './AddSpaceDialog';
import { useCardHeading } from '@/components/shared/Section';

interface Props {
  restaurant: Restaurant;
  spaces: Space[];
  /** Ver `renameSpace` en SiteEditor. */
  onRename: (space: Space, name: string) => Promise<void>;
}

/** Los espacios del restaurante: entrar a editarlos, añadir, ordenar, elegir el principal y eliminar. */
const SPACE_COLUMNS = [{ label: 'Espacio' }, { label: 'Tipo' }, { label: 'En la web' }, { label: 'Estado' }, { label: 'Acciones', hidden: true }];

export function SpacesSection({ restaurant, spaces, onRename }: Props) {
  const CardHeading = useCardHeading();
  const slug = restaurant.slug;
  const ordered = [...spaces].sort((a, b) => a.order - b.order);
  const update = useUpdateSpace(slug);
  const remove = useDeleteSpace(slug);
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState<Space | null>(null);
  const [renaming, setRenaming] = useState<Space | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const busy = update.isPending || remove.isPending;

  const move = async (index: number, to: number) => {
    const next = [...ordered];
    next.splice(to, 0, next.splice(index, 1)[0]);
    const moved = ordered[index];
    try {
      // Solo se guardan los que cambian de posición.
      await Promise.all(next.map((s, order) => (s.order === order ? null : update.mutateAsync({ id: s.id, body: { order } }))));
      setAnnouncement(`${moved.name} pasa a la posición ${to + 1} de ${ordered.length}.`);
    } catch {
      // El hook ya muestra el error.
    }
  };

  const makeDefault = (space: Space) =>
    update.mutateAsync({ id: space.id, body: { isDefault: true } })
      .then(() => { showSuccessToast('Espacio principal cambiado', `Ahora es «${space.name}».`); setAnnouncement(`${space.name} es ahora el espacio principal.`); }, () => {});

  const setVisible = (space: Space, visible: boolean) =>
    update.mutateAsync({ id: space.id, body: { visible } })
      .then(() => setAnnouncement(visible
        ? `${space.name} se verá en la web al publicar.`
        : `${space.name} se ocultará de la web al publicar. Su contenido se conserva.`), () => {});

  // Ordenar, principal y eliminar solo con 2+ espacios.
  const rowActions = (space: Space, index: number) => [
    { label: 'Cambiar nombre', onSelect: () => setRenaming(space) },
    ...(ordered.length > 1 ? [
      ...(space.isDefault ? [] : [{ label: space.visible ? 'Hacer principal' : 'Hacer principal (muéstralo antes)', disabled: busy || !space.visible, separated: true, onSelect: () => void makeDefault(space) }]),
      { label: 'Subir', disabled: index === 0 || busy, separated: space.isDefault, onSelect: () => void move(index, index - 1) },
      { label: 'Bajar', disabled: index === ordered.length - 1 || busy, onSelect: () => void move(index, index + 1) },
      { label: 'Eliminar', danger: true, separated: true, disabled: busy, onSelect: () => setDeleting(space) }
    ] : [])
  ];

  return (
    <section aria-labelledby="espacios-titulo">
      <div className="mb-3.5 flex flex-wrap items-end justify-between gap-3">
        {/* Dentro del editor la sección ya se llama «Espacios» y lo explica: el título queda solo para lectores de pantalla. */}
        <div className={CardHeading === 'h3' ? 'sr-only' : undefined}>
          <CardHeading id="espacios-titulo" className="m-0 text-[15px] font-bold tracking-[-0.005em]">Espacios</CardHeading>
        </div>
        <AddButton label="Añadir espacio" className="ml-auto" onClick={() => setAdding(true)} />
      </div>

      {ordered.length === 0 ? (
        <EmptyState title="Este restaurante aún no tiene espacios">
          Añade el primero para poder poner su portada, su horario y su carta.
        </EmptyState>
      ) : (
        <>
        <ul aria-label="Lista de espacios" className="m-0 flex list-none flex-col gap-2.5 p-0 md:hidden">
          {ordered.map((space, index) => (
            <li key={space.id} className="surface-card relative flex items-center gap-2 rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] py-2.5 pl-4 pr-2">
              <div className="min-w-0 flex-1">
                <Link href={`/restaurants/${slug}?s=cover&e=${space.id}`} className="block truncate text-[15px] font-semibold text-[color:var(--color-ink)] after:absolute after:inset-0 after:rounded-[var(--radius-lg)]">
                  <span className="sr-only">Editar </span>{space.name}
                </Link>
                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[12.5px] text-[color:var(--color-muted)]">
                  {spaceTypeLabel(space.type)}
                  {space.isDefault && ordered.length > 1 && <Pill variant="accent">Principal</Pill>}
                  <StatePill publication={spacePublication(space)} />
                </div>
              </div>
              <input
                type="checkbox"
                role="switch"
                className={`${SWITCH_INPUT} relative z-[1]`}
                checked={space.visible}
                disabled={busy || space.isDefault}
                aria-label={`En la web: ${space.name}`}
                title={space.isDefault ? 'El espacio principal siempre se ve en la web' : undefined}
                onChange={e => void setVisible(space, e.target.checked)}
              />
              <div className="relative z-[1]">
                <RowMenu name={space.name} actions={rowActions(space, index)} />
              </div>
            </li>
          ))}
        </ul>
        <Table caption="Lista de espacios" columns={SPACE_COLUMNS} className="max-md:hidden">
          {ordered.map((space, index) => (
            <tr key={space.id}>
              <Td>
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  <Link
                    href={`/restaurants/${slug}?s=cover&e=${space.id}`}
                    className="inline-flex min-h-8 items-center text-[14.5px] font-semibold tracking-[-0.01em] text-[color:var(--color-ink)] underline-offset-2 hover:underline"
                  >
                    {space.name}
                  </Link>
                  {space.isDefault && ordered.length > 1 && <Pill variant="accent">Principal</Pill>}
                  {space.isDefault && ordered.length > 1 && <span className="sr-only">: es el que la web enseña primero</span>}
                  {!space.visible && <Pill variant="plain">Oculto</Pill>}
                </div>
              </Td>
              <Td className="text-[color:var(--color-muted)]">{spaceTypeLabel(space.type)}</Td>
              <Td>
                {/* El principal es la portada de la web: no se puede ocultar. */}
                <label className="flex min-h-11 items-center gap-2 text-[13px] text-[color:var(--color-ink-soft)]" title={space.isDefault ? 'El espacio principal siempre se ve en la web' : undefined}>
                  <input
                    type="checkbox"
                    role="switch"
                    className={SWITCH_INPUT}
                    checked={space.visible}
                    disabled={busy || space.isDefault}
                    aria-label={`En la web: ${space.name}`}
                    aria-describedby={space.isDefault ? `espacio-principal-${space.id}` : undefined}
                    onChange={e => void setVisible(space, e.target.checked)}
                  />
                  <span aria-hidden className="w-[52px]">{space.visible ? 'Visible' : 'Oculto'}</span>
                </label>
                {space.isDefault && <span id={`espacio-principal-${space.id}`} className="sr-only">El espacio principal no se puede ocultar.</span>}
              </Td>
              <Td><StatePill publication={spacePublication(space)} /></Td>
              <Td className="w-[1%] whitespace-nowrap">
                <div className="flex justify-end gap-1">
                  <Link href={`/restaurants/${slug}?s=cover&e=${space.id}`} aria-label={`Editar ${space.name}`} title="Editar" className={ROW_ICON_BUTTON}>
                    <Pencil aria-hidden className="h-[18px] w-[18px]" />
                  </Link>
                  {/* Lo ocasional (ordenar, cambiar el principal, eliminar), en el menú de la fila. */}
                  <RowMenu name={space.name} actions={rowActions(space, index)} />
                </div>
              </Td>
            </tr>
          ))}
        </Table>
        </>
      )}
      <p role="status" className="sr-only">{announcement}</p>

      {renaming && <RenameDialog space={renaming} onClose={() => setRenaming(null)} onSave={name => onRename(renaming, name)} />}
      {adding && <AddSpaceDialog restaurantSlug={slug} spaces={spaces} onClose={() => setAdding(false)} />}

      <ConfirmDialog
        open={!!deleting}
        onOpenChange={open => { if (!open) setDeleting(null); }}
        title={deleting ? `¿Eliminar el espacio «${deleting.name}»?` : ''}
        confirmLabel="Sí, eliminar"
        pendingLabel="Eliminando…"
        pending={remove.isPending}
        onConfirm={() => {
          if (!deleting) return;
          remove.mutateAsync(deleting.id).then(() => { showSuccessToast('Espacio eliminado'); setDeleting(null); }, () => {});
        }}
      >
        <p className="m-0">
          Se borran también su portada, su horario y toda su carta (platos, bebidas y vinos). Las fotos se conservan. No se puede deshacer.
        </p>
        {deleting?.isDefault && <p className="m-0 mt-2">Es el espacio principal: pasará a serlo el siguiente de la lista.</p>}
        {deleting?.state === 'published' && <p className="m-0 mt-2">Está publicado: seguirá en tu web hasta que pulses «Publicar cambios».</p>}
      </ConfirmDialog>
    </section>
  );
}

function RenameDialog({ space, onClose, onSave }: { space: Space; onClose: () => void; onSave: (name: string) => Promise<void> }) {
  const [name, setName] = useState(space.name);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const next = name.trim();
    if (!next) { setError('Escribe un nombre.'); return; }
    if (next === space.name) { onClose(); return; }
    setSaving(true);
    try { await onSave(next); showSuccessToast('Nombre cambiado', 'Sale en tu web al publicar.'); onClose(); } catch { /* el aviso ya sale */ } finally { setSaving(false); }
  };
  return (
    <Modal open onClose={onClose} title="Cambiar nombre">
      <form onSubmit={submit} noValidate>
        <Field id="rename-space" label="Nombre del espacio" error={error ?? undefined} required>
          {c => <TextInput {...c} autoFocus autoComplete="off" value={name} onChange={e => { setName(e.target.value); setError(null); }} />}
        </Field>
        <div className="mt-5 flex justify-end gap-2.5">
          <Button onClick={onClose}>Cancelar</Button>
          <Button type="submit" variant="primary" disabled={saving}>{saving ? 'Guardando…' : 'Guardar'}</Button>
        </div>
      </form>
    </Modal>
  );
}
