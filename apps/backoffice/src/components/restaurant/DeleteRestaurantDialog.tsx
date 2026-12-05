'use client';

import { useState } from 'react';
import type { Restaurant } from '@hosteleria/api-client';
import { Button } from '@/components/shared/Button';
import { Field } from '@/components/ui/Field';
import { TextInput } from '@/components/ui/inputs';
import { Modal } from '@/components/ui/Modal';
import { showSuccessToast } from '@/lib/api';
import { useDeleteRestaurant } from '@/lib/query/hooks';

interface Props {
  restaurant: Restaurant;
  onClose: () => void;
  /** Al cerrar, la fila ya no existe: el foco va aquí. */
  returnFocusTo?: () => HTMLElement | null;
}

const normalize = (s: string) => s.trim().toLocaleLowerCase('es');
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function DeleteRestaurantDialog({ restaurant, onClose, returnFocusTo }: Props) {
  const [typed, setTyped] = useState('');
  const remove = useDeleteRestaurant();
  const matches = normalize(typed) === normalize(restaurant.name);

  const onDelete = async () => {
    if (!matches) return;
    await remove.mutateAsync(restaurant.slug);
    showSuccessToast(`${restaurant.name} se ha eliminado`);
    onClose();
    // El diálogo se desmonta sin «cerrarse» y su fila ya no existe: el foco se lleva a mano,
    // después de que Radix termine de desmontar (si no, lo deja en `body`).
    setTimeout(() => returnFocusTo?.()?.focus(), 120);
  };

  return (
    <Modal
      open
      onClose={() => { if (!remove.isPending) onClose(); }}
      title={`Eliminar ${restaurant.name}`}
      description="No se puede deshacer."
      returnFocusTo={returnFocusTo}
    >
      <form
        noValidate
        className="flex flex-col gap-5"
        onSubmit={e => { e.preventDefault(); void onDelete(); }}
      >
        <div className="text-[14px] leading-[1.55] text-[color:var(--color-ink-soft)]">
          <p className="m-0">Se borra del backoffice todo lo suyo:</p>
          <ul className="m-0 mt-2 list-disc pl-5">
            <li>{restaurant.spacesCount === 1 ? 'su espacio' : `sus ${restaurant.spacesCount} espacios`}, la carta ({[plural(restaurant.dishesCount, 'plato', 'platos'), plural(restaurant.winesCount, 'vino', 'vinos'), restaurant.drinksCount > 0 ? plural(restaurant.drinksCount, 'bebida', 'bebidas') : ''].filter(Boolean).join(', ')}) y los textos legales;</li>
            <li>sus fotos;</li>
            <li>el acceso de los editores a este restaurante (sus cuentas siguen).</li>
          </ul>
          <p className="m-0 mt-3">
            La web que ya está en internet no se apaga sola: sigue como está hasta que se quite su proyecto en Vercel y su dominio.
          </p>
        </div>
        <Field id="delete-restaurant-confirm" label={`Para confirmar, escribe «${restaurant.name}»`}>
          {control => (
            <TextInput {...control} autoComplete="off" spellCheck={false} value={typed} onChange={e => setTyped(e.target.value)} />
          )}
        </Field>
        <div className="flex flex-wrap justify-end gap-2.5">
          <Button variant="secondary" disabled={remove.isPending} onClick={onClose}>Cancelar</Button>
          <Button
            type="submit"
            disabled={!matches || remove.isPending}
            className="border-transparent bg-[color:var(--color-danger)] text-[color:var(--color-on-danger)] hover:bg-[color:var(--color-danger)] hover:text-[color:var(--color-on-danger)] hover:brightness-95"
          >
            {remove.isPending ? 'Eliminando…' : 'Eliminar restaurante'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
