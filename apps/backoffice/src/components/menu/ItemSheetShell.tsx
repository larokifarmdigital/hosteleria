'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import { Button } from '@/components/shared/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Sheet, SheetBody, SheetFooter } from '@/components/ui/Sheet';

interface Props {
  title: string;
  dirty: boolean;
  saving: boolean;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
  onClose: () => void;
  /** Solo al editar: nombre de lo que se borraría y la acción. */
  deletion?: { label: string; name: string; pending: boolean; onConfirm: () => Promise<unknown> };
  children: React.ReactNode;
}

export const InlineSheetContext = createContext<{ onDirty: (dirty: boolean) => void; onCancel: () => void } | null>(null);

/** Marco común de los paneles de plato y vino: formulario, pie con Guardar y borrado con confirmación. */
export function ItemSheetShell({ title, dirty, saving, onSubmit, onClose, deletion, children }: Props) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const inline = useContext(InlineSheetContext);
  useEffect(() => { inline?.onDirty(dirty); }, [inline, dirty]);

  const requestClose = () => {
    if (saving) return;
    if (dirty && !window.confirm('Tienes cambios sin guardar. Si cierras ahora, se perderán. ¿Cerrar de todos modos?')) return;
    onClose();
  };

  const footer = (cancel: React.ReactNode) => (
    <>
          {deletion ? (
            <Button variant="ghost" className="text-[color:var(--color-danger)] hover:bg-[color:var(--color-danger-soft)] hover:text-[color:var(--color-danger)]" disabled={saving} onClick={() => setConfirmDelete(true)}>
              {deletion.label}
            </Button>
          ) : (
            <span />
          )}
          <div className="flex gap-2.5">
            {cancel}
            <Button type="submit" variant="primary" disabled={saving}>{saving ? 'Guardando…' : 'Guardar'}</Button>
          </div>
    </>
  );
  const confirm = deletion && (
        <ConfirmDialog
          open={confirmDelete}
          onOpenChange={setConfirmDelete}
          title={`¿Eliminar «${deletion.name}»?`}
          confirmLabel="Sí, eliminar"
          pendingLabel="Eliminando…"
          pending={deletion.pending}
          onConfirm={() => deletion.onConfirm().then(() => setConfirmDelete(false), () => {})}
        >
          <p className="m-0">Si sale en tu web, se quitará al publicar. Hasta entonces puedes recuperarlo.</p>
        </ConfirmDialog>
  );

  if (inline) {
    return (
      <div className="min-w-0">
        <h4 id="item-panel-title" className="m-0 mb-4 text-[18px] font-medium tracking-[-0.01em]">{title}</h4>
        <form onSubmit={onSubmit} noValidate>
          {children}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-2.5 border-t border-[color:var(--color-border)] pt-4">
            {footer((dirty || !deletion) && <Button variant="secondary" disabled={saving} onClick={inline.onCancel}>{deletion ? 'Deshacer cambios' : 'Cancelar'}</Button>)}
          </div>
        </form>
        {confirm}
      </div>
    );
  }

  return (
    <Sheet open onRequestClose={requestClose} title={title}>
      <form onSubmit={onSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
        <SheetBody>{children}</SheetBody>
        <SheetFooter>
          {footer(<Button variant="secondary" disabled={saving} onClick={requestClose}>Cancelar</Button>)}
        </SheetFooter>
      </form>
      {confirm}
    </Sheet>
  );
}
