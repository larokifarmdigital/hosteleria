'use client';

import { useEffect, useRef, useState } from 'react';
import { EyeOff, Plus } from 'lucide-react';
import { Button, AddButton } from '@/components/shared/Button';
import { Pill } from '@/components/shared/Pill';
import { Select } from '@/components/ui/inputs';
import { DragHandle, ROW_ICON_BUTTON, RowMenu, SortableList, useSortableItem } from '@/components/ui/Sortable';
import { missingLocales } from '@/lib/forms/translations';
import { formatPrice, priceFromForm, priceText, priceToForm } from '@/lib/forms/price';
import { cn } from '@/lib/utils';
import { categoryLabel, type MenuCategory, type MenuRow, type RemovedMenuRow } from './types';

interface Props {
  /** Evita ids repetidos con varias partes en la página. */
  anchor: string;
  plural: string;
  itemNoun: string;
  categories: MenuCategory[];
  rows: MenuRow[];
  totals: Record<string, number>;
  locales: string[];
  defaultLocale: string;
  unpublishedCategories: Set<string>;
  removed: RemovedMenuRow[];
  /** Buscando: solo resultados, sin índice ni reordenar. */
  filtering: boolean;
  onRestore: (id: string) => void;
  onAddCategory: () => void;
  onRenameCategory: (category: MenuCategory) => void;
  onDeleteCategory: (category: MenuCategory) => void;
  onReorderCategories: (ids: string[]) => void;
  onReorderItems: (ids: string[]) => void;
  onEdit: (id: string) => void;
  onAdd: (categoryId: string) => void;
  onToggle: (id: string, active: boolean) => void;
  onPrice?: (id: string, price: number | null) => Promise<void>;
}

function moved<T>(list: T[], from: number, to: number): T[] {
  const next = [...list];
  next.splice(to, 0, next.splice(from, 1)[0]);
  return next;
}

export function MenuDesk(p: Props) {
  const { categories, rows, defaultLocale, filtering } = p;
  const shown = filtering ? categories.filter(c => rows.some(r => r.categoryId === c.id)) : categories;
  const [current, setCurrent] = useState(shown[0]?.id);
  const [announcement, setAnnouncement] = useState('');
  const idOf = (c: MenuCategory) => `${p.anchor}-cat-${c.id}`;
  const label = (c: MenuCategory) => categoryLabel(c, defaultLocale);
  // Tras saltar desde el índice, el observer no manda hasta que acaba el scroll suave.
  const jumping = useRef(0);

  const ids = shown.map(c => c.id).join(',');
  useEffect(() => {
    const els = shown.map(c => document.getElementById(idOf(c))).filter((el): el is HTMLElement => !!el);
    if (els.length === 0) return;
    const io = new IntersectionObserver(entries => {
      if (Date.now() < jumping.current) return;
      // Al final de la página, la última categoría (corta) nunca llega a la franja: se marca a mano.
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) {
        setCurrent(shown[shown.length - 1]?.id);
        return;
      }
      const top = entries.filter(e => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (top) setCurrent(top.target.id.slice(`${p.anchor}-cat-`.length));
    }, { rootMargin: '-35% 0px -60% 0px' });
    els.forEach(el => io.observe(el));
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids, p.anchor]);

  const jump = (c: MenuCategory) => {
    jumping.current = Date.now() + 900;
    setCurrent(c.id);
    const el = document.getElementById(idOf(c));
    el?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    el?.querySelector<HTMLElement>('h3')?.focus({ preventScroll: true });
  };
  const moveCategory = (index: number, to: number) => {
    p.onReorderCategories(moved(categories, index, to).map(c => c.id));
    setAnnouncement(`La categoría ${label(categories[index])} pasa a la posición ${to + 1} de ${categories.length}.`);
  };

  const index = !filtering && shown.length > 0 && (
    <>
      <nav aria-label={`Categorías de ${p.plural}`} className="sticky top-[calc(var(--header-h)+16px)] hidden max-h-[calc(100dvh-var(--header-h)-32px)] overflow-y-auto lg:block">
        <div className="mb-1.5 flex items-center justify-between pl-3">
          <span aria-hidden className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[color:var(--color-muted)]">Categorías</span>
          <AddButton label={`Añadir categoría de ${p.plural}`} onClick={p.onAddCategory} />
        </div>
        <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
          {shown.map(c => (
            <li key={c.id}>
              <a
                href={`#${idOf(c)}`}
                aria-current={current === c.id ? 'location' : undefined}
                onClick={e => { e.preventDefault(); jump(c); }}
                className={cn(
                  'flex min-h-10 items-center gap-2 rounded-[10px] border-l-[3px] px-3 text-[14px] transition-colors',
                  current === c.id ? 'border-[color:var(--color-accent)] bg-[color:var(--color-surface)] font-semibold text-[color:var(--color-ink)]' : 'border-transparent text-[color:var(--color-ink-soft)] hover:bg-[color:var(--color-surface-2)]'
                )}
              >
                <span className="min-w-0 flex-1 truncate">{label(c)}</span>
                <span className="tabular text-[12.5px] text-[color:var(--color-muted)]">{p.totals[c.id] ?? 0}</span>
              </a>
            </li>
          ))}
        </ul>
      </nav>
      {/* Móvil: selector fijo en vez de fila deslizable. */}
      <div className="sticky top-[var(--header-h)] z-10 -mx-4 flex items-center gap-2 bg-[color:var(--color-bg)] px-4 py-2 lg:hidden">
        <div className="min-w-0 flex-1">
        <Select
          aria-label={`Ir a la categoría de ${p.plural}`}
          value={current ?? ''}
          // Esperar al cierre del desplegable: al devolver el foco cortaba el scroll.
          onChange={e => { const c = shown.find(x => x.id === e.target.value); if (c) setTimeout(() => jump(c), 80); }}
        >
          {shown.map(c => <option key={c.id} value={c.id}>{`${label(c)} · ${p.totals[c.id] ?? 0}`}</option>)}
        </Select>
        </div>
        <AddButton label={`Añadir categoría de ${p.plural}`} onClick={p.onAddCategory} />
      </div>
    </>
  );

  return (
    <div className={cn(index && 'lg:grid lg:grid-cols-[210px_minmax(0,1fr)] lg:items-start lg:gap-8')}>
      <p role="status" className="sr-only">{announcement}</p>
      {index}
      <div className="flex min-w-0 flex-col gap-7">
        {shown.map(category => {
          const i = categories.indexOf(category);
          const items = rows.filter(r => r.categoryId === category.id);
          const untranslated = missingLocales(category.name, p.locales);
          const sortable = !filtering && items.length > 1;
          return (
            <section key={category.id} id={idOf(category)} aria-labelledby={`${idOf(category)}-t`} className="scroll-mt-[calc(var(--header-h)+72px)] lg:scroll-mt-[calc(var(--header-h)+16px)]">
              <div className="mb-1 flex items-center gap-2 border-b border-[color:var(--color-border)] pb-1.5">
                <h3 id={`${idOf(category)}-t`} tabIndex={-1} className="m-0 min-w-0 text-[13px] font-semibold uppercase tracking-[0.06em] text-[color:var(--color-ink-soft)] outline-none">
                  {label(category)} <span className="tabular font-normal text-[color:var(--color-muted)]">· {p.totals[category.id] ?? 0}</span>
                </h3>
                {p.unpublishedCategories.has(category.id) && <Pill variant="warn" dot>Sin publicar</Pill>}
                {untranslated.length > 0 && <Pill variant="warn">Falta {untranslated.map(c => c.toUpperCase()).join(', ')}</Pill>}
                <div className="ml-auto flex items-center gap-0.5">
                  <button type="button" aria-label={`Añadir ${p.itemNoun} a ${label(category)}`} title={`Añadir ${p.itemNoun}`} onClick={() => p.onAdd(category.id)} className={ROW_ICON_BUTTON}>
                    <Plus aria-hidden className="h-[18px] w-[18px]" />
                  </button>
                  <RowMenu
                    name={`categoría ${label(category)}`}
                    actions={[
                      { label: 'Cambiar nombre', onSelect: () => p.onRenameCategory(category) },
                      ...(!filtering && categories.length > 1 ? [
                        { label: 'Subir categoría', disabled: i === 0, onSelect: () => moveCategory(i, i - 1) },
                        { label: 'Bajar categoría', disabled: i === categories.length - 1, onSelect: () => moveCategory(i, i + 1) }
                      ] : []),
                      { label: 'Eliminar categoría', danger: true, separated: true, onSelect: () => p.onDeleteCategory(category) }
                    ]}
                  />
                </div>
              </div>
              {items.length === 0 ? (
                <button
                  type="button"
                  onClick={() => p.onAdd(category.id)}
                  className="mt-2 flex min-h-14 w-full cursor-pointer items-center justify-center gap-2 rounded-[var(--radius)] border border-dashed border-[color:var(--color-control)] bg-transparent px-4 text-[14px] font-medium text-[color:var(--color-ink-soft)] transition-colors hover:border-[color:var(--color-accent)] hover:bg-[color:var(--color-accent-soft)] hover:text-[color:var(--color-accent-fg)]"
                >
                  <Plus aria-hidden className="h-4 w-4" />
                  Añade {p.itemNoun === 'bebida' ? 'la primera' : 'el primer'} {p.itemNoun} de {label(category)}
                </button>
              ) : (
                <SortableList ids={items.map(r => r.id)} nameOf={id => items.find(r => r.id === id)?.name ?? ''} disabled={!sortable} onReorder={next => p.onReorderItems(next)}>
                  <ul className="m-0 flex list-none flex-col p-0">
                    {items.map((row, j) => (
                      <Row
                        key={row.id}
                        row={row}
                        sortable={sortable}
                        onMove={to => {
                          const ids = items.map(r => r.id);
                          ids.splice(to, 0, ids.splice(j, 1)[0]);
                          p.onReorderItems(ids);
                        }}
                        first={j === 0}
                        last={j === items.length - 1}
                        index={j}
                        onEdit={() => p.onEdit(row.id)}
                        onToggle={next => p.onToggle(row.id, next)}
                        onPrice={p.onPrice && row.rawPrice !== undefined ? price => p.onPrice!(row.id, price) : undefined}
                      />
                    ))}
                  </ul>
                </SortableList>
              )}
              {!filtering && <Removed rows={p.removed.filter(r => r.categoryId === category.id)} onRestore={p.onRestore} />}
            </section>
          );
        })}
        {!filtering && <Removed rows={p.removed.filter(r => !categories.some(c => c.id === r.categoryId))} onRestore={p.onRestore} />}
      </div>
    </div>
  );
}

function Row({ row, sortable, onEdit, onToggle, onPrice, onMove, first, last, index }: {
  row: MenuRow; sortable: boolean; onEdit: () => void; onToggle: (next: boolean) => void;
  onPrice?: (price: number | null) => Promise<void>;
  onMove: (to: number) => void; first: boolean; last: boolean; index: number;
}) {
  const { container, handle, isDragging } = useSortableItem(row.id);
  const notes = [row.unpublished && 'Sin publicar', row.missing.length > 0 && `Falta ${row.missing.map(c => c.toUpperCase()).join(', ')}`].filter(Boolean);
  return (
    <li
      ref={container.ref}
      style={container.style}
      className={cn(
        'flex items-center gap-1 border-b border-[color:var(--color-border)] last:border-b-0',
        !row.active && 'bg-[color:color-mix(in_srgb,var(--color-surface-2)_60%,transparent)]',
        isDragging && 'rounded-[var(--radius)] bg-[color:var(--color-surface)] shadow-[var(--shadow-md)]'
      )}
    >
      {sortable && <DragHandle handle={handle} name={row.name} className="cursor-pointer" />}
      <button
        type="button"
        onClick={onEdit}
        className="flex min-h-16 min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-[var(--radius)] border-0 bg-transparent px-2 py-2 text-left transition-colors hover:bg-[color:var(--color-surface-2)]"
      >
        {row.imageUrl ? (
          // Decorativa: el nombre va al lado.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={row.imageUrl} alt="" loading="lazy" decoding="async" className={cn('h-12 w-12 flex-shrink-0 rounded-[10px] object-cover', !row.active && 'opacity-50')} />
        ) : (
          <span aria-hidden className="h-12 w-12 flex-shrink-0 rounded-[10px] bg-[color:var(--color-well)]" />
        )}
        <span className="min-w-0 flex-1">
          <span className={cn('flex items-center gap-2 text-[15px] font-semibold leading-snug', !row.active && 'text-[color:var(--color-muted)]')}>
            <span className="min-w-0"><span className="sr-only">Editar </span>{row.name}</span>
            {!row.active && <span className="inline-flex flex-shrink-0 items-center gap-1 rounded-full bg-[color:var(--color-surface-2)] px-2 py-0.5 text-[11.5px] font-semibold text-[color:var(--color-ink-soft)]"><EyeOff aria-hidden className="h-3 w-3" />Oculto</span>}
          </span>
          {row.detail && <span className="line-clamp-1 text-[13px] text-[color:var(--color-muted)]">{row.detail}</span>}
          {notes.length > 0 && <span className="block text-[12.5px] font-medium text-[color:var(--color-warn-fg)]">{notes.join(' · ')}</span>}
        </span>
        {!onPrice && (
          <span className="flex flex-col items-end pl-2">
            <span className={cn('tabular whitespace-nowrap text-[15px] font-semibold', !row.active && 'text-[color:var(--color-muted)]')}>{row.price}</span>
            {row.pricedBefore && <span className="tabular whitespace-nowrap text-[12px] text-[color:var(--color-muted)]">Antes: {row.pricedBefore}</span>}
          </span>
        )}
      </button>
      {onPrice && <InlinePrice row={row} onSave={onPrice} />}
      {/* Mostrar/ocultar va en «⋯»: un interruptor por fila cargaba la carta. */}
      <RowMenu
        name={row.name}
        actions={[
          { label: row.active ? 'Ocultar de la carta' : 'Mostrar en la carta', onSelect: () => onToggle(!row.active) },
          { label: 'Editar', onSelect: onEdit },
          ...(sortable ? [
            { label: 'Subir', disabled: first, separated: true, onSelect: () => onMove(index - 1) },
            { label: 'Bajar', disabled: last, onSelect: () => onMove(index + 1) }
          ] : [])
        ]}
      />
    </li>
  );
}

function InlinePrice({ row, onSave }: { row: MenuRow; onSave: (price: number | null) => Promise<void> }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  // Optimista: la carta se recarga detrás.
  const [shownPrice, setShownPrice] = useState<number | null | undefined>(undefined);
  useEffect(() => setShownPrice(undefined), [row.rawPrice]);
  const input = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const errorId = `price-error-${row.id}`;
  // Enter y el blur posterior (o el del desmontaje) no deben guardar dos veces.
  const active = useRef(false);

  useEffect(() => { if (editing) input.current?.select(); }, [editing]);

  const close = () => { active.current = false; setEditing(false); setError(null); requestAnimationFrame(() => trigger.current?.focus()); };
  const save = async () => {
    if (!active.current) return;
    const check = priceText.safeParse(value);
    if (!check.success) { setError(check.error.issues[0]?.message ?? 'Importe no válido'); return; }
    const next = priceFromForm(value);
    if (next === (row.rawPrice ?? null)) { close(); return; }
    active.current = false;
    setShownPrice(next);
    close();
    setSaving(true);
    try { await onSave(next); } catch { setShownPrice(undefined); } finally { setSaving(false); }
  };

  const label = shownPrice === undefined ? row.price : shownPrice === null ? 'Sin precio' : formatPrice(shownPrice);
  if (editing) {
    return (
      <div className="flex flex-col items-end">
        <div className="flex items-center gap-1">
          <input
            ref={input}
            type="text"
            inputMode="decimal"
            enterKeyHint="done"
            aria-label={`Precio de ${row.name} en euros`}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            value={value}
            onChange={e => { setValue(e.target.value); setError(null); }}
            onKeyDown={e => {
              if (e.key === 'Enter') { e.preventDefault(); void save(); }
              if (e.key === 'Escape') { e.preventDefault(); close(); }
            }}
            onBlur={() => { if (!error) void save(); }}
            placeholder="Sin precio"
            className="tabular h-11 w-[88px] rounded-[10px] border border-[color:var(--color-control)] bg-[color:var(--color-surface)] px-2.5 text-right text-[16px] font-semibold focus:border-[color:var(--color-focus)] focus:outline-none focus:ring-[3px] focus:ring-[color:var(--accent-ring)]"
          />
          <span aria-hidden className="text-[14px] text-[color:var(--color-muted)]">€</span>
        </div>
        {error && <span id={errorId} className="mt-0.5 max-w-[160px] text-right text-[12px] text-[color:var(--color-danger)]">{error}</span>}
      </div>
    );
  }
  return (
    <button
      ref={trigger}
      type="button"
      onClick={() => { setValue(priceToForm(row.rawPrice)); active.current = true; setEditing(true); }}
      aria-label={`Cambiar el precio de ${row.name}: ${label}`}
      className="flex min-h-11 cursor-pointer flex-col items-end justify-center rounded-[10px] border border-dashed border-transparent bg-transparent px-2 transition-colors hover:border-[color:var(--color-border-strong)] hover:bg-[color:var(--color-surface-2)]"
    >
      <span className={cn('tabular whitespace-nowrap text-[15px] font-semibold underline decoration-[color:var(--color-border-strong)] decoration-dotted underline-offset-4', !row.active && 'text-[color:var(--color-muted)]')}>{label}</span>
      {row.pricedBefore && <span className="tabular whitespace-nowrap text-[12px] text-[color:var(--color-muted)]">Antes: {row.pricedBefore}</span>}
    </button>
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
