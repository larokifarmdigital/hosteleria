'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { Button } from '@/components/shared/Button';
import { useReturnFocus } from './useReturnFocus';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  children: React.ReactNode;
  confirmLabel: string;
  pendingLabel: string;
  pending: boolean;
  onConfirm: () => void;
  /** A dónde va el foco al cerrar si quien abrió el diálogo ya no existe. */
  returnFocusTo?: () => HTMLElement | null;
}

/** Radix aporta el foco atrapado y Escape; la devolución del foco la pone `useReturnFocus`. */
export function ConfirmDialog({ open, onOpenChange, title, children, confirmLabel, pendingLabel, pending, onConfirm, returnFocusTo }: Props) {
  const returnFocus = useReturnFocus(returnFocusTo);
  return (
    <Dialog.Root open={open} onOpenChange={next => { if (!pending) onOpenChange(next); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay fixed inset-0 z-50 bg-[rgb(0_0_0/0.45)]" />
        <Dialog.Content {...returnFocus} className="dialog-pop fixed inset-x-0 bottom-0 z-50 max-h-[92dvh] overflow-y-auto rounded-t-[24px] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-[var(--shadow-lg)] focus:outline-none sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:max-h-[calc(100dvh-2rem)] sm:w-[calc(100vw-2rem)] sm:max-w-[440px] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-[var(--radius-lg)] sm:pb-5">
          <Dialog.Title className="m-0 text-[17px] font-bold tracking-[-0.015em] text-[color:var(--color-ink)]">
            {title}
          </Dialog.Title>
          <Dialog.Description asChild>
            <div className="mt-3 text-[14px] leading-[1.55] text-[color:var(--color-ink-soft)]">{children}</div>
          </Dialog.Description>
          <div className="mt-6 flex flex-wrap justify-end gap-2.5">
            <Dialog.Close asChild>
              <Button variant="secondary" disabled={pending}>Cancelar</Button>
            </Dialog.Close>
            <Button variant="primary" disabled={pending} onClick={onConfirm}>
              {pending ? pendingLabel : confirmLabel}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
