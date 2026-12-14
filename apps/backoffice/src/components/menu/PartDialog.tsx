'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import * as Dialog from '@radix-ui/react-dialog';
import { useReturnFocus } from '@/components/ui/useReturnFocus';
import type { MenuPart } from '@hosteleria/api-client';
import { Button } from '@/components/shared/Button';
import { Field } from '@/components/ui/Field';
import { TextInput } from '@/components/ui/inputs';
import { showSuccessToast } from '@/lib/api';
import { i18nFromForm, i18nToForm } from '@/lib/forms/i18n';
import { missingLocales } from '@/lib/forms/translations';
import { useCreateMenuPart, usePatchMenuPart } from '@/lib/query/hooks';
import type { MenuScope } from './types';

export type BuiltInPart = 'dishes' | 'wines' | 'drinks';
/** Lo que se puede añadir sin nombre propio: las partes de siempre y el menú del día. */
export type AddablePart = BuiltInPart | 'daily';
const BUILT_IN_LABEL: Record<AddablePart, string> = { dishes: 'Platos', wines: 'Vinos', drinks: 'Bebidas', daily: 'Menú del día (uno distinto cada día de la semana)' };
const OTHER = 'other';

interface Props {
  scope: MenuScope;
  /** Con ella, renombra una parte propia; sin ella, añade. */
  part?: MenuPart;
  missing?: AddablePart[];
  onAddBuiltIn?: (kind: AddablePart) => void;
  onAdded?: (part: MenuPart) => void;
  onClose: () => void;
}

export function PartDialog({ scope, part, missing = [], onAddBuiltIn, onAdded, onClose }: Props) {
  const [choice, setChoice] = useState<string>(part ? OTHER : missing[0] ?? OTHER);
  const { register, handleSubmit, setError, watch, formState: { errors } } = useForm<Record<string, string>>({
    defaultValues: i18nToForm(part?.name, scope.locales)
  });
  const missingNames = missingLocales(watch(), scope.locales);
  const create = useCreateMenuPart();
  const patch = usePatchMenuPart();
  const saving = create.isPending || patch.isPending;

  const onSubmit = handleSubmit(async values => {
    if (choice !== OTHER) {
      onAddBuiltIn?.(choice as AddablePart);
      onClose();
      return;
    }
    if (!values[scope.defaultLocale]?.trim()) {
      setError(scope.defaultLocale, { message: 'Escribe el nombre de la parte.' }, { shouldFocus: true });
      return;
    }
    const name = i18nFromForm(part?.name, values);
    try {
      if (part) {
        await patch.mutateAsync({ id: part.id, name });
        showSuccessToast('Nombre guardado');
      } else {
        const created = await create.mutateAsync({ spaceId: scope.spaceId, name });
        showSuccessToast('Parte añadida');
        onAdded?.(created);
      }
      onClose();
    } catch {
      // El hook ya muestra el error; el diálogo sigue abierto con lo escrito.
    }
  });

  const returnFocus = useReturnFocus(() => document.querySelector<HTMLElement>('main h1'));
  return (
    <Dialog.Root open onOpenChange={open => { if (!open && !saving) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay fixed inset-0 z-50 bg-black/45" />
        <Dialog.Content {...returnFocus} className="dialog-pop fixed inset-x-0 bottom-0 z-50 max-h-[92dvh] overflow-y-auto rounded-t-[24px] bg-[color:var(--color-surface)] p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] shadow-[var(--shadow-lg)] focus:outline-none sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:max-h-[calc(100dvh-2rem)] sm:w-[calc(100vw-2rem)] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-[var(--radius-lg)] sm:pb-6 sm:max-w-[460px]">
          <Dialog.Title className="m-0 text-[18px] font-bold tracking-[-0.01em] text-[color:var(--color-ink)]">
            {part ? 'Cambiar nombre de la parte' : 'Añadir una parte a la carta'}
          </Dialog.Title>
          <Dialog.Description className="m-0 mt-1.5 text-[13.5px] text-[color:var(--color-muted)]">
            {part ? 'Así se llama esta parte en tu web.' : 'Cada parte tiene sus categorías. Por ejemplo: Postres, Menú de grupos, Cafés.'}
          </Dialog.Description>
          <form onSubmit={onSubmit} noValidate className="mt-5 flex flex-col gap-4">
            {!part && missing.length > 0 && (
              <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
                <legend className="mb-1.5 p-0 text-[13.5px] font-medium text-[color:var(--color-ink-soft)]">Qué parte</legend>
                {[...missing, OTHER].map(value => (
                  <label key={value} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-[8px] border border-[color:var(--color-control)] px-3 text-[14px] text-[color:var(--color-ink-soft)] has-[:checked]:border-[color:var(--color-accent)] has-[:checked]:bg-[color:var(--color-accent-soft)] has-[:checked]:font-semibold has-[:checked]:text-[color:var(--color-ink)]">
                    <input type="radio" name="part-kind" value={value} checked={choice === value} onChange={() => setChoice(value)} className="h-[18px] w-[18px] cursor-pointer" style={{ accentColor: 'var(--color-accent)' }} />
                    {value === OTHER ? 'Otra parte, con el nombre que quieras' : BUILT_IN_LABEL[value as AddablePart]}
                  </label>
                ))}
              </fieldset>
            )}
            {choice === OTHER && scope.locales.map(code => (
              <Field
                key={code}
                id={`part-${code}`}
                label={scope.locales.length > 1 ? `Nombre en ${(scope.localeNames[code] ?? code).toLowerCase()}` : 'Nombre'}
                required={code === scope.defaultLocale}
                error={errors[code]?.message}
                warning={missingNames.includes(code) && !errors[code] ? 'Falta esta traducción.' : undefined}
              >
                {control => <TextInput lang={code} autoComplete="off" {...control} {...register(code)} />}
              </Field>
            ))}
            <div className="mt-2 flex flex-wrap justify-end gap-2.5">
              <Button variant="secondary" disabled={saving} onClick={onClose}>Cancelar</Button>
              <Button type="submit" variant="primary" disabled={saving}>{saving ? 'Guardando…' : part ? 'Guardar' : 'Añadir'}</Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
