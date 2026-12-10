'use client';

import { useRef, useState } from 'react';
import * as Popover from '@radix-ui/react-popover';
import { Info } from 'lucide-react';
import { cn } from '@/lib/utils';

interface Props {
  label: string;
  children: React.ReactNode;
  /** Id del texto sr-only (aria-describedby). */
  id?: string;
  className?: string;
  icon?: React.ReactNode;
  onImage?: boolean;
  tone?: 'default' | 'warn';
}

/** «i» que abre una burbuja (toque en móvil, hover en escritorio); el texto también va sr-only. Sin portal: dentro de la región (axe `region`). */
export function InfoTip({ label, children, id, className, icon, onImage = false, tone = 'default' }: Props) {
  const [open, setOpen] = useState(false);
  const hover = useRef<ReturnType<typeof setTimeout>>(undefined);
  const fine = () => typeof window !== 'undefined' && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const enter = () => { if (!fine()) return; clearTimeout(hover.current); hover.current = setTimeout(() => setOpen(true), 180); };
  const leave = () => { if (!fine()) return; clearTimeout(hover.current); hover.current = setTimeout(() => setOpen(false), 120); };

  return (
    <>
      {id && <span id={id} className="sr-only">{children}</span>}
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger
          type="button"
          aria-label={label}
          onPointerEnter={enter}
          onPointerLeave={leave}
          className={cn(
            // Zona táctil de 40 px con un icono pequeño.
            'relative inline-grid h-8 w-8 flex-shrink-0 cursor-pointer place-items-center rounded-full border-0 align-middle transition-colors before:absolute before:-inset-1 before:content-[""]',
            onImage
              ? 'bg-[color:var(--color-surface)] text-[color:var(--color-ink)] shadow-[var(--shadow-md)] hover:bg-[color:var(--color-surface-2)]'
              : 'bg-transparent text-[color:var(--color-muted)] hover:bg-[color:var(--color-surface-2)] hover:text-[color:var(--color-ink)] data-[state=open]:bg-[color:var(--color-surface-2)] data-[state=open]:text-[color:var(--color-ink)]',
            tone === 'warn' && !onImage && 'text-[color:var(--color-warn-fg)]',
            className
          )}
        >
          {icon ?? <Info aria-hidden className="h-[17px] w-[17px]" />}
          {tone === 'warn' && <span aria-hidden className="absolute right-0.5 top-0.5 h-2 w-2 rounded-full bg-[color:var(--color-warn)] ring-2 ring-[color:var(--color-surface)]" />}
        </Popover.Trigger>
        <Popover.Content
          side="top"
          align="start"
          sideOffset={6}
          collisionPadding={12}
          onPointerEnter={enter}
          onPointerLeave={leave}
          onOpenAutoFocus={e => e.preventDefault()}
          className="z-[70] max-w-[min(300px,calc(100vw-24px))] rounded-[12px] bg-[color:var(--color-secondary)] px-3.5 py-2.5 text-[13px] leading-[1.5] text-[color:var(--color-on-secondary)] shadow-[var(--shadow-lg)]"
        >
          {children}
          <Popover.Arrow className="fill-[color:var(--color-secondary)]" />
        </Popover.Content>
      </Popover.Root>
    </>
  );
}
