'use client';

import { useEffect, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '@/components/shared/Button';
import { Pill } from '@/components/shared/Pill';
import { SWITCH_INPUT } from '@/components/ui/inputs';
import { DragHandle, RowMenu, SortableList, useSortableItem } from '@/components/ui/Sortable';
import { missingLocales } from '@/lib/forms/translations';
import { useClipIndicator } from '@/lib/motion';
import { cn } from '@/lib/utils';
import type { MenuRow, RemovedMenuRow } from './MenuList';
import { categoryLabel, type MenuCategory } from './types';

interface Props {
  plural: string;
  itemNoun: string;
  categories: MenuCategory[];
  selected: MenuCategory;
  onSelectCategory: (id: string) => void;
  rows: MenuRow[];
  totals: Record<string, number>;
  locales: string[];
  defaultLocale: string;
  unpublishedCategories: Set<string>;
  removed: RemovedMenuRow[];
  onRestore: (id: string) => void;
  onAddCategory: () => void;
  onRenameCategory: (category: MenuCategory) => void;
  onDeleteCategory: (category: MenuCategory) => void;
  onReorderCategories: (ids: string[]) => void;
  onReorderItems: (ids: string[]) => void;
  /** 'new' = elemento sin crear; null = detalle no visible al lado. */
  openId: string | null;
  onOpen: (id: string) => void;
  onAdd: () => void;
  onToggle: (id: string, active: boolean) => void;
  // Sin esta prop, abrir un elemento lleva a un diálogo.
  detail: React.ReactNode | null;
}

function moved<T>(list: T[], from: number, to: number): T[] {
  const next = [...list];
  next.splice(to, 0, next.splice(from, 1)[0]);
  return next;
}

export function MenuDesk(p: Props) {
  const { categories, selected, defaultLocale, rows, detail } = p;
  const notch = useRef<HTMLDivElement>(null);
  useClipIndicator(notch, '[aria-pressed="true"]', `${selected.id}:${categories.length}`, { round: 999 });
  const [announcement, setAnnouncement] = useState('');
  // Al abrir un elemento desde la lista, el foco pasa al formulario: va después de toda la lista.
  const panel = useRef<HTMLDivElement>(null);
  const focusPanel = useRef(false);
  const addButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (focusPanel.current && p.openId) panel.current?.focus();
    focusPanel.current = false;
  }, [p.openId]);
  const open = (id: string) => {
    if (id === p.openId) { panel.current?.focus(); return; }
    focusPanel.current = !!detail;
    p.onOpen(id);
  };
  const add = () => {
    if (p.openId === 'new') { panel.current?.focus(); return; }
    focusPanel.current = !!detail;
    p.onAdd();
  };
  const label = categoryLabel(selected, defaultLocale);
  const index = categories.findIndex(c => c.id === selected.id);
  const items = rows.filter(r => r.categoryId === selected.id);
  const hidden = items.filter(r => !r.active).length;
  const unpublished = items.filter(r => r.unpublished).length;
  const untranslated = missingLocales(selected.name, p.locales);
  const sortable = items.length > 1;

  const moveCategory = (to: number) => {
    p.onReorderCategories(moved(categories, index, to).map(c => c.id));
    setAnnouncement(`La categoría ${label} pasa a la posición ${to + 1} de ${categories.length}.`);
  };
  const moveItem = (from: number, to: number) => {
    p.onReorderItems(moved(items, from, to).map(r => r.id));
    setAnnouncement(`${items[from].name} pasa a la posición ${to + 1} de ${items.length}.`);
  };

  return (
    <div className="flex flex-col gap-4">
      <p role="status" className="sr-only">{announcement}</p>
      <div className="flex flex-wrap items-center gap-2">
        <div
          ref={notch}
          role="group"
          aria-label={`Categorías de ${p.plural}`}
          className="flex max-w-full gap-1 overflow-x-auto rounded-full bg-[color:var(--color-well)] p-1 [scrollbar-width:none]"
        >
          {categories.map(c => {
            const on = c.id === selected.id;
            const marks = [p.unpublishedCategories.has(c.id) && 'sin publicar', missingLocales(c.name, p.locales).length > 0 && 'falta traducir'].filter(Boolean).join(', ');
            return (
              <button
                key={c.id}
                type="button"
                aria-pressed={on}
                onClick={() => p.onSelectCategory(c.id)}
                className={cn(
                  'inline-flex min-h-10 flex-shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border-0 bg-transparent px-3.5 text-[14px] font-medium transition-colors',
                  on ? 'text-[color:var(--color-ink)]' : 'text-[color:var(--color-ink-soft)] hover:text-[color:var(--color-ink)]'
                )}
              >
                {categoryLabel(c, defaultLocale)}
                <span className="tabular text-[12.5px] opacity-75">{p.totals[c.id] ?? 0}</span>
                {marks && <><span aria-hidden className="h-1.5 w-1.5 rounded-full bg-[color:var(--color-warn)]" /><span className="sr-only">({marks})</span></>}
              </button>
            );
          })}
        </div>
        <Button size="sm" variant="ghost" aria-label={`Añadir categoría de ${p.plural}`} onClick={p.onAddCategory}>
          <Plus aria-hidden className="h-4 w-4" />Categoría
        </Button>
      </div>

      <div data-enter="card" className="surface-card rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2">
          <h3 className="m-0 text-[20px] font-medium tracking-[-0.015em]">{label}</h3>
          <span className="text-[13.5px] text-[color:var(--color-muted)]">
            {items.length === 1 ? `1 ${p.itemNoun}` : `${items.length} ${p.plural}`}
            {hidden > 0 && ` · ${hidden} ${hidden === 1 ? 'oculto' : 'ocultos'}`}
            {unpublished > 0 && ` · ${unpublished} sin publicar`}
          </span>
          {p.unpublishedCategories.has(selected.id) && <Pill variant="warn" dot>Sin publicar</Pill>}
          {untranslated.length > 0 && <Pill variant="warn">Falta traducir: {untranslated.map(c => c.toUpperCase()).join(', ')}</Pill>}
          <div className="ml-auto flex items-center gap-1.5">
            <Button ref={addButton} size="sm" variant="primary" onClick={add}>
              <Plus aria-hidden className="h-4 w-4" />Añadir {p.itemNoun}
            </Button>
            <RowMenu
              name={`categoría ${label}`}
              actions={[
                { label: 'Cambiar nombre', onSelect: () => p.onRenameCategory(selected) },
                ...(categories.length > 1 ? [
                  { label: 'Mover a la izquierda', disabled: index === 0, onSelect: () => moveCategory(index - 1) },
                  { label: 'Mover a la derecha', disabled: index === categories.length - 1, onSelect: () => moveCategory(index + 1) }
                ] : []),
                { label: 'Eliminar categoría', danger: true, separated: true, onSelect: () => p.onDeleteCategory(selected) }
              ]}
            />
          </div>
        </div>

        <div className={cn(detail && 'grid items-start gap-6 lg:grid-cols-[minmax(280px,400px)_minmax(0,1fr)]')}>
          <div className="min-w-0">
            {items.length === 0 ? (
              <button
                type="button"
                onClick={add}
                className="flex min-h-14 w-full cursor-pointer items-center justify-center gap-2 rounded-[var(--radius)] border border-dashed border-[color:var(--color-control)] bg-transparent px-4 text-[14px] font-medium text-[color:var(--color-ink-soft)] transition-colors hover:border-[color:var(--color-accent)] hover:bg-[color:var(--color-accent-soft)] hover:text-[color:var(--color-accent-fg)]"
              >
                <Plus aria-hidden className="h-4 w-4" />
                Añade {p.itemNoun === 'bebida' ? 'la primera' : 'el primer'} {p.itemNoun} de {label}
              </button>
            ) : (
              <SortableList ids={items.map(r => r.id)} nameOf={id => items.find(r => r.id === id)?.name ?? ''} disabled={!sortable} onReorder={ids => p.onReorderItems(ids)}>
                <ul aria-label={label} className="m-0 flex list-none flex-col gap-1 p-0">
                  {items.map((row, i) => (
                    <DeskRow
                      key={row.id}
                      row={row}
                      open={row.id === p.openId}
                      sortable={sortable}
                      onOpen={() => open(row.id)}
                      onToggle={next => p.onToggle(row.id, next)}
                      onUp={i > 0 ? () => moveItem(i, i - 1) : undefined}
                      onDown={i < items.length - 1 ? () => moveItem(i, i + 1) : undefined}
                    />
                  ))}
                </ul>
              </SortableList>
            )}
            <Removed rows={p.removed.filter(r => r.categoryId === selected.id || !categories.some(c => c.id === r.categoryId))} onRestore={p.onRestore} />
          </div>
          {detail && (
            <div
              key={p.openId ?? ''}
              ref={panel}
              tabIndex={-1}
              role="region"
              aria-labelledby="item-panel-title"
              onKeyDown={e => {
                if (e.key !== 'Escape' || e.defaultPrevented) return;
                const row = e.currentTarget.closest('.grid')?.querySelector<HTMLElement>('button[aria-current="true"]');
                (row ?? addButton.current)?.focus();
              }}
              className="min-w-0 focus:outline-none focus-visible:outline-2 focus-visible:outline-[color:var(--color-focus)] rounded-[var(--radius)] bg-[color:var(--color-surface-2)] p-4 sm:p-5 lg:sticky lg:top-[calc(var(--header-h)+16px)] lg:max-h-[calc(100dvh-var(--header-h)-32px)] lg:overflow-y-auto">
              {detail}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function DeskRow({ row, open, sortable, onOpen, onToggle, onUp, onDown }: { row: MenuRow; open: boolean; sortable: boolean; onOpen: () => void; onToggle: (next: boolean) => void; onUp?: () => void; onDown?: () => void }) {
  const { container, handle, isDragging } = useSortableItem(row.id);
  return (
    <li
      ref={container.ref}
      style={container.style}
      className={cn(
        'flex items-center gap-1 rounded-[var(--radius)] pr-1.5 transition-colors',
        open ? 'bg-[color:var(--color-accent-soft)]' : 'hover:bg-[color:var(--color-surface-2)]',
        isDragging && 'bg-[color:var(--color-surface)] shadow-[var(--shadow-md)]'
      )}
    >
      {sortable && <DragHandle handle={handle} name={row.name} className="cursor-pointer" />}
      <button
        type="button"
        aria-current={open ? 'true' : undefined}
        onClick={onOpen}
        className="flex min-h-14 min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-[var(--radius)] border-0 bg-transparent px-2 py-1.5 text-left"
      >
        {row.imageUrl ? (
          // Decorativa: el nombre va al lado.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={row.imageUrl} alt="" loading="lazy" decoding="async" className="h-11 w-11 flex-shrink-0 rounded-[10px] object-cover" />
        ) : (
          <span aria-hidden className="h-11 w-11 flex-shrink-0 rounded-[10px] bg-[color:var(--color-well)]" />
        )}
        <span className="min-w-0 flex-1">
          <span title={row.name} className={cn('block truncate text-[14.5px] font-semibold', row.active ? 'text-[color:var(--color-ink)]' : 'text-[color:var(--color-muted)]')}><span className="sr-only">Editar </span>{row.name}</span>
          <span className="flex flex-wrap items-center gap-x-2 text-[12.5px] text-[color:var(--color-muted)]">
            {!row.active && <span>Oculto</span>}
            {row.unpublished && <span className="font-medium text-[color:var(--color-warn-fg)]">Sin publicar</span>}
            {row.missing.length > 0 && <span className="font-medium text-[color:var(--color-warn-fg)]">Falta {row.missing.map(c => c.toUpperCase()).join(', ')}</span>}
          </span>
        </span>
        <span className="flex flex-col items-end">
          <span className={cn('tabular whitespace-nowrap text-[14px] font-semibold', !row.active && 'text-[color:var(--color-muted)]')}>{row.price}</span>
          {row.pricedBefore && <span className="tabular whitespace-nowrap text-[12px] text-[color:var(--color-muted)]">Antes: {row.pricedBefore}</span>}
        </span>
      </button>
      <input type="checkbox" role="switch" className={SWITCH_INPUT} checked={row.active} aria-label={`Visible en la carta: ${row.name}`} onChange={e => onToggle(e.target.checked)} />
      {sortable && (
        <RowMenu
          className="sm:hidden"
          name={row.name}
          actions={[
            { label: 'Subir', disabled: !onUp, onSelect: () => onUp?.() },
            { label: 'Bajar', disabled: !onDown, onSelect: () => onDown?.() }
          ]}
        />
      )}
    </li>
  );
}

function Removed({ rows, onRestore }: { rows: RemovedMenuRow[]; onRestore: (id: string) => void }) {
  if (rows.length === 0) return null;
  return (
    <div className="mt-3 rounded-[var(--radius)] border border-dashed border-[color:var(--color-border-strong)] px-3 py-2">
      <p className="m-0 mb-1 text-[13px] font-semibold text-[color:var(--color-warn-fg)]">Se quitará de tu web al publicar</p>
      <ul className="m-0 flex list-none flex-col p-0">
        {rows.map(row => (
          <li key={row.id} className="flex min-h-11 items-center gap-3 text-[14px]">
            <span className="min-w-0 flex-1 truncate text-[color:var(--color-muted)] line-through">{row.name}</span>
            <span className="tabular text-[color:var(--color-muted)] line-through">{row.price}</span>
            <Button size="sm" variant="secondary" aria-label={`Recuperar ${row.name}`} onClick={() => onRestore(row.id)}>Recuperar</Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
