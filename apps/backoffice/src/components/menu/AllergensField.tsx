'use client';

import { useId, useState } from 'react';
import { ALLERGENS, type Allergen } from '@/core/menu/domain';
import { Segmented } from '@/components/ui/Segmented';
import { InfoTip } from '@/components/ui/InfoTip';
import { cn } from '@/lib/utils';

export const ALLERGEN_LABELS: Record<Allergen, string> = {
  gluten: 'Gluten', crustaceans: 'Crustáceos', eggs: 'Huevo', fish: 'Pescado', peanuts: 'Cacahuete', soy: 'Soja',
  milk: 'Lácteos', nuts: 'Frutos de cáscara', celery: 'Apio', mustard: 'Mostaza', sesame: 'Sésamo',
  sulphites: 'Sulfitos', lupin: 'Altramuces', molluscs: 'Moluscos'
};

type Mode = 'unknown' | 'none' | 'some';
const modeOf = (v: readonly string[] | null): Mode => (v === null ? 'unknown' : v.length === 0 ? 'none' : 'some');

/**
 * Los 14 alérgenos de la UE. `null` = sin informar (la web dice «pregunta al
 * personal»), `[]` = no contiene ninguno. «Contiene…» sin nada marcado se
 * guarda como sin informar.
 */
export function AllergensField({ value, onChange, idPrefix }: {
  value: Allergen[] | null;
  onChange: (value: Allergen[] | null) => void;
  idPrefix?: string;
}) {
  const auto = useId();
  const prefix = idPrefix ?? auto;
  const [mode, setMode] = useState<Mode>(() => modeOf(value));
  const checkedList = mode === 'some' ? value ?? [] : [];
  const choose = (m: Mode) => {
    setMode(m);
    onChange(m === 'unknown' ? null : m === 'none' ? [] : null);
  };
  const toggle = (a: Allergen, on: boolean) => {
    const set = new Set(checkedList);
    if (on) set.add(a); else set.delete(a);
    const next = ALLERGENS.filter(x => set.has(x));
    onChange(next.length > 0 ? next : null);
  };

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-2 flex items-center gap-1.5 text-[14px] font-semibold text-[color:var(--color-ink)]">
        Alérgenos
        <InfoTip label="Sobre los alérgenos">
          Los 14 que la ley obliga a informar. Salen en la carta de las mesas y el cliente puede filtrar por ellos.
          «Sin informar» hace que la web diga «pregunta al personal».
        </InfoTip>
      </legend>
      <Segmented<Mode>
        label="Alérgenos"
        size="sm"
        value={mode}
        onChange={choose}
        options={[
          { value: 'unknown', label: 'Sin informar' },
          { value: 'none', label: 'No tiene' },
          { value: 'some', label: 'Contiene…' }
        ]}
      />
      {mode === 'some' && (
        <div className="grid grid-cols-2 gap-x-4 sm:grid-cols-3">
          {ALLERGENS.map(a => {
            const id = `${prefix}-al-${a}`;
            const checked = checkedList.includes(a);
            return (
              <label key={a} htmlFor={id} className={cn('flex min-h-11 cursor-pointer items-center gap-2.5 text-[14px]', checked ? 'font-semibold text-[color:var(--color-ink)]' : 'text-[color:var(--color-ink-soft)]')}>
                <input
                  id={id}
                  type="checkbox"
                  checked={checked}
                  onChange={e => toggle(a, e.target.checked)}
                  className="h-5 w-5 flex-shrink-0 cursor-pointer"
                  style={{ accentColor: 'var(--color-accent)' }}
                />
                {ALLERGEN_LABELS[a]}
              </label>
            );
          })}
        </div>
      )}
    </fieldset>
  );
}
