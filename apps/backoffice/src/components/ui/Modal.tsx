'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useReturnFocus } from './useReturnFocus';

interface Props {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  /** `xl`: formulario con algo al lado (p. ej. la vista previa de un evento). */
  size?: 'md' | 'lg' | 'xl';
  /** Pie fijo con las acciones, a la derecha. */
  footer?: React.ReactNode;
  headerActions?: React.ReactNode;
  /** A dónde va el foco al cerrar si quien abrió el diálogo ya no existe. */
  returnFocusTo?: () => HTMLElement | null;
  children: React.ReactNode;
}

/** Diálogo con cabecera fija y cuerpo con scroll. En móvil ocupa casi toda la pantalla. */
export function Modal({ open, onClose, title, description, size = 'md', footer, headerActions, returnFocusTo, children }: Props) {
  const returnFocus = useReturnFocus(returnFocusTo);

  return (
    <Dialog.Root open={open} onOpenChange={next => { if (!next) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay fixed inset-0 z-50 bg-[rgb(0_0_0/0.45)]" />
        <Dialog.Content
          {...returnFocus}
          className={cn(
            'dialog-pop fixed inset-x-0 bottom-0 z-50 flex max-h-[92dvh] flex-col overflow-hidden rounded-t-[24px] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] pb-[env(safe-area-inset-bottom)] shadow-[var(--shadow-lg)] focus:outline-none sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:max-h-[calc(100dvh-2rem)] sm:w-[calc(100vw-2rem)] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-[var(--radius-lg)] sm:pb-0',
            size === 'xl' ? 'sm:max-w-[1180px]' : size === 'lg' ? 'sm:max-w-[760px]' : 'sm:max-w-[560px]'
          )}
        >
          <div className="flex items-start justify-between gap-3 px-6 pb-2 pt-5">
            <div className="min-w-0">
              <Dialog.Title className="m-0 text-[20px] font-medium tracking-[-0.015em] text-[color:var(--color-ink)]">{title}</Dialog.Title>
              {description ? (
                <Dialog.Description className="m-0 mt-1 text-[13px] leading-[1.5] text-[color:var(--color-muted)]">{description}</Dialog.Description>
              ) : (
                <Dialog.Description className="sr-only">{title}</Dialog.Description>
              )}
            </div>
            <div className="-mr-2 -mt-1.5 flex flex-shrink-0 items-center gap-1">
            {headerActions}
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Cerrar"
                className="grid h-11 w-11 flex-shrink-0 cursor-pointer place-items-center rounded-full border border-[color:var(--color-border-strong)] bg-transparent text-[color:var(--color-muted)] transition-colors hover:bg-[color:var(--color-surface-2)] hover:text-[color:var(--color-ink)]"
              >
                <X aria-hidden className="h-4 w-4" />
              </button>
            </Dialog.Close>
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">{children}</div>
          {footer && (
            <div className="flex flex-shrink-0 flex-wrap items-center justify-end gap-2.5 px-6 pb-5 pt-3">{footer}</div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
