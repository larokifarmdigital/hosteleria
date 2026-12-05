'use client';

import { useState } from 'react';
import { Field } from '@/components/ui/Field';
import { Select } from '@/components/ui/inputs';
import { Plus } from 'lucide-react';
import { Button } from '@/components/shared/Button';
import { DragHandle, RowMenu, SortableList, useSortableItem } from '@/components/ui/Sortable';
import { missingLocales } from '@/lib/forms/translations';
import { cn } from '@/lib/utils';
import { categoryLabel, type MenuCategory } from './types';

interface Props {
  plural: string;
  categories: MenuCategory[];
  selectedId: string;
  onSelect: (id: string) => void;
  totals: Record<string, number>;
  locales: string[];
  defaultLocale: string;
  unpublished?: Set<string>;
  onRename: (category: MenuCategory) => void;
  onDelete: (category: MenuCategory) => void;
  onReorder: (ids: string[]) => void;
  onAdd: () => void;
}

function moved<T>(list: T[], from: number, to: number): T[] {
  const next = [...list];
  next.splice(to, 0, next.splice(from, 1)[0]);
  return next;
}

export function CategoryNav({ plural, categories, selectedId, onSelect, totals, locales, defaultLocale, unpublished, onRename, onDelete, onReorder, onAdd }: Props) {
  const [announcement, setAnnouncement] = useState('');
  const move = (index: number, to: number, label: string) => {
    onReorder(moved(categories, index, to).map(c => c.id));
    setAnnouncement(`La categoría ${label} pasa a la posición ${to + 1} de ${categories.length}.`);
  };
  const actionsOf = (category: MenuCategory, index: number) => {
    const label = categoryLabel(category, defaultLocale);
    return [
      { label: 'Cambiar nombre', onSelect: () => onRename(category) },
      ...(categories.length > 1 ? [
        { label: 'Subir', disabled: index === 0, onSelect: () => move(index, index - 1, label) },
        { label: 'Bajar', disabled: index === categories.length - 1, onSelect: () => move(index, index + 1, label) }
      ] : []),
      { label: 'Eliminar categoría', danger: true, separated: true, onSelect: () => onDelete(category) }
    ];
  };

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <p role="status" className="sr-only">{announcement}</p>

      <div className="md:hidden">
        <Field id={`categoria-${plural}`} label="Categoría">
          {control => (
            <Select {...control} value={selectedId} onChange={e => onSelect(e.target.value)}>
              {categories.map(c => (
                <option key={c.id} value={c.id}>{`${categoryLabel(c, defaultLocale)} (${totals[c.id] ?? 0})`}</option>
              ))}
            </Select>
          )}
        </Field>
      </div>

      <nav aria-label={`Categorías de ${plural}`} className="hidden md:block">
        <SortableList
          ids={categories.map(c => c.id)}
          nameOf={id => { const c = categories.find(x => x.id === id); return c ? categoryLabel(c, defaultLocale) : ''; }}
          disabled={categories.length < 2}
          onReorder={ids => onReorder(ids)}
        >
          <ul className="m-0 flex list-none flex-col gap-1 p-0">
            {categories.map((category, index) => (
              <CategoryItem
                key={category.id}
                category={category}
                label={categoryLabel(category, defaultLocale)}
                total={totals[category.id] ?? 0}
                selected={category.id === selectedId}
                sortable={categories.length > 1}
                unpublished={unpublished?.has(category.id)}
                untranslated={missingLocales(category.name, locales).length > 0}
                actions={actionsOf(category, index)}
                onSelect={() => onSelect(category.id)}
              />
            ))}
          </ul>
        </SortableList>
      </nav>
      <Button size="sm" variant="ghost" className="self-start" aria-label={`Añadir categoría de ${plural}`} onClick={onAdd}>
        <Plus aria-hidden className="h-4 w-4" />
        Añadir categoría
      </Button>
    </div>
  );
}

interface ItemProps {
  category: MenuCategory;
  label: string;
  total: number;
  selected: boolean;
  sortable: boolean;
  unpublished?: boolean;
  untranslated: boolean;
  actions: Parameters<typeof RowMenu>[0]['actions'];
  onSelect: () => void;
}

function CategoryItem({ category, label, total, selected, sortable, unpublished, untranslated, actions, onSelect }: ItemProps) {
  const { container, handle, isDragging } = useSortableItem(category.id);
  const notes = [unpublished && 'sin publicar', untranslated && 'falta traducir'].filter(Boolean).join(', ');
  return (
    <li
      ref={container.ref}
      style={container.style}
      className={cn(
        'flex items-center gap-0.5 rounded-[8px] pr-0.5',
        selected ? 'bg-[color:var(--color-accent-soft)]' : 'hover:bg-[color:var(--color-surface-2)]',
        isDragging && 'bg-[color:var(--color-surface)] shadow-[var(--shadow-md)]'
      )}
    >
      {sortable && <DragHandle handle={handle} name={label} className="cursor-pointer" />}
      <button
        type="button"
        aria-current={selected ? 'true' : undefined}
        onClick={onSelect}
        className={cn(
          'flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-[6px] border-0 bg-transparent px-2 text-left text-[14px] sm:min-h-10',
          selected ? 'font-semibold text-[color:var(--color-accent-fg)]' : 'text-[color:var(--color-ink-soft)]'
        )}
      >
        <span className="min-w-0 flex-1 truncate">{label}</span>
        {(unpublished || untranslated) && <span aria-hidden className="h-1.5 w-1.5 flex-shrink-0 rounded-full bg-[color:var(--color-warn)]" />}
        {notes && <span className="sr-only">({notes})</span>}
        <span className="tabular text-[13px] font-normal text-[color:var(--color-muted)]">{total}</span>
      </button>
      <RowMenu name={`categoría ${label}`} actions={actions} />
    </li>
  );
}
