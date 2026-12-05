'use client';

import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import type { Invitation, Restaurant, User } from '@hosteleria/api-client';
import { Button } from '@/components/shared/Button';
import { Field } from '@/components/ui/Field';
import { TextInput } from '@/components/ui/inputs';
import { MultiSelect } from '@/components/ui/MultiSelect';
import { Modal } from '@/components/ui/Modal';
import { showSuccessToast } from '@/lib/api';
import { useCreateUser, useUpdateUser } from '@/lib/query/hooks';
import { InvitationLink } from './InvitationLink';

interface FormValues {
  name: string;
  email: string;
  role: 'admin' | 'editor';
  restaurants: string[];
}

interface Props {
  /** `null` = usuario nuevo. */
  user: User | null;
  restaurants: Restaurant[];
  /** Quien está usando la pantalla: no puede quitarse el acceso a sí mismo. */
  currentUserId: string;
  onClose: () => void;
}

const ROLES = [
  { value: 'editor', label: 'Editor', text: 'Edita solo los restaurantes que le asignes.' },
  { value: 'admin', label: 'Administrador', text: 'Ve todos los restaurantes y gestiona los usuarios.' }
] as const;

export function UserDialog({ user, restaurants, currentUserId, onClose }: Props) {
  const isSelf = user?.id === currentUserId;
  const { register, handleSubmit, watch, setError, control: formControl, formState: { errors } } = useForm<FormValues>({
    defaultValues: {
      name: user?.name ?? '',
      email: user?.email ?? '',
      role: user?.role ?? 'editor',
      restaurants: user?.restaurants ?? []
    }
  });
  const role = watch('role');

  const create = useCreateUser();
  const update = useUpdateUser();
  const saving = create.isPending || update.isPending;

  // Tras crear al usuario o pedir un enlace nuevo, el diálogo enseña el enlace.
  const [invitation, setInvitation] = useState<{ invitation: Invitation; name: string } | null>(null);

  const onSubmit = handleSubmit(async values => {
    const name = values.name.trim();
    const email = values.email.trim();
    if (!name) { setError('name', { message: 'Escribe el nombre.' }, { shouldFocus: true }); return; }
    if (!user && !/^\S+@\S+\.\S+$/.test(email)) { setError('email', { message: 'Escribe un email válido, por ejemplo nombre@restaurante.com.' }, { shouldFocus: true }); return; }
    const restaurantSlugs = values.role === 'editor' ? values.restaurants : [];
    try {
      if (user) {
        await update.mutateAsync({ id: user.id, body: { name, role: values.role, restaurantSlugs } });
        showSuccessToast('Usuario guardado');
        onClose();
      } else {
        const created = await create.mutateAsync({ name, email, role: values.role, restaurantSlugs });
        showSuccessToast('Usuario creado');
        if (created.invitation) setInvitation({ invitation: created.invitation, name });
        else onClose();
      }
    } catch {
      // El hook ya muestra el error; el diálogo sigue abierto con lo escrito.
    }
  });

  if (invitation) {
    return (
      <Modal open onClose={onClose} title="Enlace para elegir contraseña">
        <InvitationLink invitation={invitation.invitation} name={invitation.name} />
        <div className="mt-5 flex justify-end">
          <Button variant="primary" onClick={onClose}>Hecho</Button>
        </div>
      </Modal>
    );
  }

  return (
    <>
      <Modal
        open
        onClose={() => { if (!saving) onClose(); }}
        title={user ? `Editar a ${user.name}` : 'Nuevo usuario'}
        description={user ? user.email : 'Al crearlo tendrás un enlace para que elija su contraseña.'}
      >
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
          <Field id="u-name" label="Nombre" error={errors.name?.message} required>
            {control => <TextInput autoComplete="off" {...control} {...register('name')} />}
          </Field>
          {!user && (
            <Field id="u-email" label="Email" hint="Con él iniciará sesión." error={errors.email?.message} required>
              {control => <TextInput type="email" autoComplete="off" {...control} {...register('email')} />}
            </Field>
          )}
          <fieldset className="m-0 min-w-0 border-0 p-0" aria-describedby={isSelf ? 'u-role-self' : undefined}>
            <legend className="mb-1.5 p-0 text-[13.5px] font-medium text-[color:var(--color-ink-soft)]">Rol</legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {ROLES.map(r => (
                <label key={r.value} className={isSelf ? 'cursor-not-allowed' : 'cursor-pointer'}>
                  <input type="radio" value={r.value} disabled={isSelf} className="peer sr-only" {...register('role')} />
                  <span className="flex h-full flex-col gap-1 rounded-[8px] border border-[color:var(--color-control)] bg-[color:var(--color-surface)] px-3.5 py-3 transition-colors peer-checked:border-[color:var(--color-accent)] peer-checked:bg-[color:var(--color-accent-soft)] peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[color:var(--color-accent)] peer-disabled:opacity-70">
                    <span className="text-[14px] font-semibold text-[color:var(--color-ink)]">{r.label}</span>
                    <span className="text-[12.5px] leading-[1.45] text-[color:var(--color-ink-soft)]">{r.text}</span>
                  </span>
                </label>
              ))}
            </div>
            {isSelf && <p id="u-role-self" className="m-0 mt-1.5 text-[12.5px] text-[color:var(--color-muted)]">No puedes cambiar tu propio rol. Pídeselo a otro administrador.</p>}
          </fieldset>

          {role === 'editor' && (
            restaurants.length === 0 ? (
              <p className="m-0 text-[13px] text-[color:var(--color-muted)]">Todavía no hay restaurantes.</p>
            ) : (
              <Field id="u-restaurants" label="Restaurantes que puede editar" hint="Sin ninguno, puede entrar pero no verá nada.">
                {control => (
                  <Controller
                    control={formControl}
                    name="restaurants"
                    render={({ field }) => (
                      <MultiSelect
                        id={control.id}
                        aria-describedby={control['aria-describedby']}
                        noun="restaurantes"
                        placeholder="Elegir restaurantes"
                        options={restaurants.map(r => ({ value: r.slug, label: r.name }))}
                        value={field.value}
                        onChange={field.onChange}
                      />
                    )}
                  />
                )}
              </Field>
            )
          )}

          <div className="flex flex-wrap justify-end gap-2.5">
            <Button variant="secondary" disabled={saving} onClick={onClose}>Cancelar</Button>
            <Button type="submit" variant="primary" disabled={saving}>{saving ? 'Guardando…' : user ? 'Guardar' : 'Crear usuario'}</Button>
          </div>
        </form>

      </Modal>

    </>
  );
}
