'use client';

import { useState } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { SvgIcon } from '@/components/ui/SvgIcon';
import { TextInput } from '@/components/ui/inputs';
import { FEATURE_ICONS, type FormValues } from './model';
import { FEATURE_ICON_SRC } from './featureIcons';

const normalize = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// El elegido se muestra aunque no case con la búsqueda.
export function FeatureIconPicker({ index }: { index: number }) {
  const { register, control } = useFormContext<FormValues>();
  const name = `groups.features.${index}.icon` as const;
  const current = useWatch({ control, name });
  const [query, setQuery] = useState('');
  const q = normalize(query.trim());
  const matches = FEATURE_ICONS.filter(icon => !q || normalize(icon.label).includes(q));
  const shown = FEATURE_ICONS.filter(icon => matches.includes(icon) || icon.value === current);
  const searchId = `groups-features-${index}-icon-search`;

  return (
    <fieldset className="m-0 min-w-0 border-0 p-0">
      <legend className="mb-1.5 p-0 text-[13.5px] font-medium text-[color:var(--color-ink-soft)]">Icono</legend>
      <label htmlFor={searchId} className="sr-only">Buscar icono</label>
      <TextInput id={searchId} type="search" placeholder="Buscar: música, terraza, niños…" autoComplete="off" value={query} onChange={e => setQuery(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') e.preventDefault(); }} className="mb-3" />
      <div className="grid max-h-[300px] grid-cols-2 gap-2 overflow-y-auto p-0.5 sm:grid-cols-3">
        {shown.map(icon => (
          <label key={icon.value} className="relative cursor-pointer">
            <input type="radio" value={icon.value} className="peer sr-only" {...register(name)} />
            <span className="flex min-h-11 items-center gap-2.5 rounded-[8px] border border-[color:var(--color-control)] bg-[color:var(--color-surface)] px-3 py-2 text-[13.5px] text-[color:var(--color-ink-soft)] transition-colors hover:border-[color:var(--color-ink-soft)] peer-checked:border-[color:var(--color-accent)] peer-checked:bg-[color:var(--color-accent-soft)] peer-checked:font-semibold peer-checked:text-[color:var(--color-ink)] peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[color:var(--color-accent)]">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[color:var(--color-surface-2)] text-[color:var(--color-accent-fg)]">
                <SvgIcon src={FEATURE_ICON_SRC[icon.value]} size={20} tint />
              </span>
              {icon.label}
            </span>
          </label>
        ))}
      </div>
      <p role="status" className="m-0 mt-2 text-[13px] text-[color:var(--color-muted)] empty:hidden">{matches.length === 0 ? 'Ningún icono se llama así.' : ''}</p>
      <p className="m-0 mt-2 text-[12.5px] text-[color:var(--color-muted)]">¿Falta alguno? Pídelo a soporte y lo añadimos al catálogo.</p>
    </fieldset>
  );
}
