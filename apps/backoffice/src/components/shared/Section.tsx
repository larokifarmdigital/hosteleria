'use client';

import { createContext, useContext, useId, useState } from 'react';
import { createPortal } from 'react-dom';
import { InfoTip } from '@/components/ui/InfoTip';
import { cn } from '@/lib/utils';

interface Props {
  title: string;
  description?: string;
  /** Aviso junto al título, p. ej. traducciones pendientes. */
  badge?: React.ReactNode;
  /** Una acción pequeña a la derecha del título. */
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

/** Nivel del título de las tarjetas: 2 en una página normal, 3 dentro de una sección del editor (que ya tiene su `h2`). */
const HeadingLevel = createContext<2 | 3>(2);
export const SectionHeadingLevel = HeadingLevel.Provider;
/** Etiqueta del título de una tarjeta suelta, según dónde se pinte. */
export const useCardHeading = () => (useContext(HeadingLevel) === 3 ? 'h3' : 'h2');

/** Hueco junto al título donde una lista de dentro pone su «+». */
const ActionSlot = createContext<HTMLElement | null>(null);

export function SectionAction({ children }: { children: React.ReactNode }) {
  const slot = useContext(ActionSlot);
  return slot ? createPortal(children, slot) : <>{children}</>;
}

/** Título de la sección del editor que se está viendo: un bloque que se llama igual no lo repite. */
const EditorSectionTitle = createContext<string | null>(null);
export const EditorSectionTitleProvider = EditorSectionTitle.Provider;

/**
 * Bloque de campos con su título. En una página normal es una tarjeta; dentro del
 * editor va sobre el fondo, sin caja, y los bloques se separan con una línea.
 */
export function Section({ title, description, badge, action, children, className }: Props) {
  const inEditor = useContext(HeadingLevel) === 3;
  const sectionTitle = useContext(EditorSectionTitle);
  const descId = useId();
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const slotEl = <div ref={setSlot} className="flex flex-shrink-0 items-center gap-2 empty:hidden" />;
  // La descripción va tras la «i» (a demanda).
  const tip = description ? <InfoTip label={`Qué es: ${title}`} id={descId} className="-my-1.5">{description}</InfoTip> : null;

  if (inEditor) {
    // La sección ya dice cómo se llama y qué es: un único bloque con el mismo nombre sobra.
    const repeated = title === sectionTitle;
    return (
      <section aria-label={repeated ? title : undefined} aria-describedby={description ? descId : undefined} className={cn('editor-block', className)}>
        {repeated && description && <span id={descId} className="sr-only">{description}</span>}
        {/* El hueco del «+» siempre existe: una lista de dentro puede usarlo aunque el título no se pinte. */}
        {(
          <div className={cn('flex items-center justify-between gap-3 sm:gap-6', (!repeated || action) ? 'mb-5' : 'mb-3 [&:has(>div>div:only-child:empty)]:hidden')}>
            {!repeated && (
              <div className="min-w-0 max-w-[62ch]">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                  <span className="flex items-center gap-0.5">
                    <h3 className="m-0 text-[15px] font-bold leading-[1.3] tracking-[-0.01em]">{title}</h3>
                    {tip}
                  </span>
                  {badge}
                </div>
              </div>
            )}
            <div className="ml-auto flex flex-shrink-0 items-center gap-2">
              {action}
              {slotEl}
            </div>
          </div>
        )}
        <ActionSlot.Provider value={slot}>{children}</ActionSlot.Provider>
      </section>
    );
  }

  return (
    <section data-enter="card" aria-describedby={description ? descId : undefined} className={cn('surface-card rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-5 sm:p-6', className)}>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <span className="flex items-center gap-0.5">
              <h2 className="m-0 text-[17px] font-medium tracking-[-0.01em]">{title}</h2>
              {tip}
            </span>
            {badge}
          </div>
        </div>
        <div className="ml-auto flex flex-shrink-0 items-center gap-2">
          {action}
          {slotEl}
        </div>
      </div>
      <ActionSlot.Provider value={slot}>{children}</ActionSlot.Provider>
    </section>
  );
}

/**
 * Lo que se toca poco, plegado: el título y, al lado, un resumen de lo que hay dentro.
 * Se usa para textos opcionales que acompañan a una lista o a un horario.
 */
/**
 * Bloque secundario de una sección, siempre a la vista. Antes era un desplegable y
 * marea: el cliente no encontraba lo que había dentro. `summary` va como descripción.
 */
export function Fold({ title, summary, badge, children }: { title: string; summary?: string; badge?: React.ReactNode; defaultOpen?: boolean; children: React.ReactNode }) {
  // Mismo nivel que las demás tarjetas de la sección (h3 dentro del editor).
  const Heading = useContext(HeadingLevel) === 3 ? 'h3' : 'h2';
  return (
    <section aria-label={title} className="editor-fold surface-card rounded-[var(--radius)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)]">
      <div className="flex items-start gap-3 border-b border-[color:var(--color-border)] px-4 py-3 sm:px-5">
        <div className="min-w-0 flex-1">
          <Heading className="m-0 text-[15px] font-bold text-[color:var(--color-ink)]">{title}</Heading>
          {summary && <p className="m-0 mt-0.5 text-[13.5px] text-[color:var(--color-muted)]">{summary}</p>}
        </div>
        {badge}
      </div>
      <div className="p-4 sm:p-5">{children}</div>
    </section>
  );
}
