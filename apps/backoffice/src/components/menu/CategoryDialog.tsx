'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { useReturnFocus } from '@/components/ui/useReturnFocus';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/shared/Button';
import { Field } from '@/components/ui/Field';
import { TextInput } from '@/components/ui/inputs';
import { showSuccessToast } from '@/lib/api';
import { i18nFromForm, i18nToForm } from '@/lib/forms/i18n';
import { missingLocales } from '@/lib/forms/translations';
import { useCreateDishCategory, useCreateWineCategory, usePatchDishCategory, usePatchWineCategory } from '@/lib/query/hooks';
import type { MenuCategory, MenuKind, MenuScope } from './types';

interface Props {
  kind: MenuKind;
  scope: MenuScope;
  /** `null` = categoría nueva. */
  category: MenuCategory | null;
  nextOrder: number;
  partId?: string;
  onClose: () => void;
}

/** Pocos campos y cortos: un input por idioma, todos a la vista, en vez de pestañas. */
export function CategoryDialog({ kind, scope, category, nextOrder, partId, onClose }: Props) {
  const { register, handleSubmit, setError, watch, formState: { errors } } = useForm<Record<string, string>>({
    defaultValues: i18nToForm(category?.name, scope.locales)
  });

  const missing = missingLocales(watch(), scope.locales);

  const createDish = useCreateDishCategory();
  const createWine = useCreateWineCategory();
  const patchDish = usePatchDishCategory();
  const patchWine = usePatchWineCategory();
  const saving = createDish.isPending || createWine.isPending || patchDish.isPending || patchWine.isPending;

  const onSubmit = handleSubmit(async values => {
    if (!values[scope.defaultLocale]?.trim()) {
      setError(scope.defaultLocale, { message: 'Escribe el nombre de la categoría.' }, { shouldFocus: true });
      return;
    }
    const name = i18nFromForm(category?.name, values);
    try {
      if (category) {
        await (kind === 'wines' ? patchWine : patchDish).mutateAsync({ id: category.id, body: { name } });
        showSuccessToast('Categoría guardada');
      } else {
        if (kind === 'wines') await createWine.mutateAsync({ spaceId: scope.spaceId, name, order: nextOrder });
        else await createDish.mutateAsync({ spaceId: scope.spaceId, name, order: nextOrder, kind: kind === 'drinks' ? 'drink' : kind === 'custom' ? 'custom' : 'dish', ...(kind === 'custom' ? { partId } : {}) });
        showSuccessToast('Categoría añadida');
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
        <Dialog.Content {...returnFocus} className="dialog-pop fixed inset-x-0 bottom-0 z-50 max-h-[92dvh] overflow-y-auto rounded-t-[24px] bg-[color:var(--color-surface)] p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] shadow-[var(--shadow-lg)] focus:outline-none sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:max-h-[calc(100dvh-2rem)] sm:w-[calc(100vw-2rem)] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-[var(--radius-lg)] sm:pb-6 sm:max-w-[440px]">
          <Dialog.Title className="m-0 text-[18px] font-bold tracking-[-0.01em] text-[color:var(--color-ink)]">
            {category ? 'Cambiar nombre de la categoría' : 'Nueva categoría'}
          </Dialog.Title>
          <Dialog.Description className="m-0 mt-1.5 text-[13.5px] text-[color:var(--color-muted)]">
            {kind === 'dishes' ? 'Por ejemplo: Entrantes, Arroces, Postres.' : kind === 'wines' ? 'Por ejemplo: Tintos, Blancos, Espumosos.' : kind === 'drinks' ? 'Por ejemplo: Cafés, Cervezas, Refrescos.' : 'Un grupo dentro de esta parte de la carta.'}
          </Dialog.Description>
          <form onSubmit={onSubmit} noValidate className="mt-5 flex flex-col gap-4">
            {scope.locales.map(code => (
              <Field
                key={code}
                id={`cat-${code}`}
                label={scope.locales.length > 1 ? `Nombre en ${(scope.localeNames[code] ?? code).toLowerCase()}` : 'Nombre'}
                required={code === scope.defaultLocale}
                error={errors[code]?.message}
                warning={missing.includes(code) && !errors[code] ? 'Falta esta traducción.' : undefined}
              >
                {control => <TextInput lang={code} autoComplete="off" {...control} {...register(code)} />}
              </Field>
            ))}
            <div className="mt-2 flex flex-wrap justify-end gap-2.5">
              <Button variant="secondary" disabled={saving} onClick={onClose}>Cancelar</Button>
              <Button type="submit" variant="primary" disabled={saving}>{saving ? 'Guardando…' : 'Guardar'}</Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
