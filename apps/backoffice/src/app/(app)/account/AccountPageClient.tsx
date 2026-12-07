'use client';

import { useEffect, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { KeyRound } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { AppearancePanel } from '@/components/appearance/AppearancePanel';
import { UnderlineTabs } from '@/components/ui/UnderlineTabs';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/shared/Button';
import { PageHeader } from '@/components/shared/PageHeader';
import { Field } from '@/components/ui/Field';
import { TextInput } from '@/components/ui/inputs';
import { ApiError } from '@/lib/api/errorHandling';
import { showSuccessToast } from '@/lib/api/toast';
import { useChangePassword, useSession, useUpdateMe } from '@/lib/query/hooks';

const ROLE_LABEL = { admin: 'Administrador', editor: 'Gestor' } as const;
const CARD = 'surface-card rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-5 sm:p-6';

const TABS = [
  { id: 'cuenta', label: 'Cuenta' },
  { id: 'apariencia', label: 'Apariencia' }
];

function initialsOf(name: string): string {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map(p => p[0]!.toUpperCase()).join('');
}

/** La cuenta de cada persona: sus datos, su contraseña y cómo ve el backoffice. Solo la ve ella. */
export function AccountPageClient() {
  const { data: user } = useSession();
  const pathname = usePathname();
  const requested = useSearchParams().get('tab');
  // `?tab=contrasena` (menú, buscador) abre Cuenta con el cambio de contraseña ya abierto.
  const tab = requested === 'apariencia' ? 'apariencia' : 'cuenta';
  const [passwordOpen, setPasswordOpen] = useState(requested === 'contrasena');
  useEffect(() => { if (requested === 'contrasena') setPasswordOpen(true); }, [requested]);
  if (!user) return null;
  const go = (id: string) => window.history.replaceState(null, '', `${pathname}?tab=${id}`);
  return (
    <div>
      <PageHeader title="Tu cuenta">Tus datos, tu contraseña y cómo ves el backoffice. Solo lo ves tú.</PageHeader>
      <UnderlineTabs label="Partes de tu cuenta" tabs={TABS} value={tab} hrefOf={id => `${pathname}?tab=${id}`} onSelect={go} />
      {tab === 'cuenta' && (
        <div className="grid max-w-[1080px] grid-cols-1 items-start gap-[18px] lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <ProfileCard name={user.name} email={user.email} role={ROLE_LABEL[user.role]} />
          <section data-enter="card" aria-labelledby="seguridad" className={CARD}>
            <h2 id="seguridad" className="m-0 text-[18px] font-medium">Seguridad</h2>
            <div className="mt-4 flex items-center gap-3 rounded-[var(--radius)] bg-[color:var(--color-surface-2)] p-3.5">
              <span aria-hidden className="grid h-10 w-10 flex-shrink-0 place-items-center rounded-full bg-[color:var(--color-surface)]"><KeyRound className="h-[18px] w-[18px]" /></span>
              <div className="min-w-0 flex-1">
                <p className="m-0 font-semibold">Contraseña</p>
                <p className="m-0 text-[13.5px] text-[color:var(--color-muted)]">Al cambiarla se cierra la sesión en los demás dispositivos.</p>
              </div>
            </div>
            <Button className="mt-4 w-full sm:w-auto" onClick={() => setPasswordOpen(true)}>Cambiar contraseña</Button>
          </section>
        </div>
      )}
      {tab === 'apariencia' && <AppearancePanel />}
      {passwordOpen && <PasswordDialog onClose={() => { setPasswordOpen(false); if (requested === 'contrasena') go('cuenta'); }} />}
    </div>
  );
}

function ProfileCard({ name, email, role }: { name: string; email: string; role: string }) {
  const update = useUpdateMe();
  const form = useForm<{ name: string }>({ defaultValues: { name } });
  const { register, handleSubmit, formState: { errors, isDirty }, reset } = form;
  useEffect(() => { reset({ name }); }, [name, reset]);

  const onSubmit = handleSubmit(async values => {
    try {
      await update.mutateAsync({ name: values.name.trim() });
      showSuccessToast('Nombre guardado');
    } catch (err) {
      form.setError('name', { message: err instanceof ApiError ? err.message : 'No se ha podido guardar. Inténtalo de nuevo.' });
    }
  });

  return (
    <section data-enter="card" aria-labelledby="perfil" className={CARD}>
      <div className="flex items-center gap-4">
        <span aria-hidden className="grid h-14 w-14 flex-shrink-0 place-items-center rounded-full bg-[color:var(--color-secondary)] text-[18px] font-bold text-[color:var(--color-on-secondary)]">{initialsOf(name)}</span>
        <div className="min-w-0">
          <h2 id="perfil" className="m-0 truncate text-[20px] font-medium">{name}</h2>
          <p className="m-0 truncate text-[13.5px] text-[color:var(--color-muted)]">{email} · {role}</p>
        </div>
      </div>
      <form onSubmit={onSubmit} noValidate className="mt-5 flex flex-col gap-5">
        <Field id="account-name" label="Nombre" hint="Es el que ven los demás en la lista de usuarios." error={errors.name?.message} required>
          {c => <TextInput {...c} autoComplete="name" {...register('name', {
            validate: v => (v.trim() ? (v.trim().length <= 80 || 'Como mucho 80 caracteres.') : 'Escribe tu nombre.')
          })} />}
        </Field>
        <dl className="m-0 grid grid-cols-1 gap-4 text-[15px] sm:grid-cols-2">
          <div>
            <dt className="text-[13.5px] font-medium text-[color:var(--color-muted)]">Email para entrar</dt>
            <dd className="m-0 mt-1 break-all font-semibold">{email}</dd>
          </div>
          <div>
            <dt className="text-[13.5px] font-medium text-[color:var(--color-muted)]">Rol</dt>
            <dd className="m-0 mt-1 font-semibold">{role}</dd>
          </div>
        </dl>
        <p className="m-0 text-[13.5px] text-[color:var(--color-muted)]">El email y el rol solo los puede cambiar un administrador.</p>
        <div>
          <Button type="submit" variant="primary" disabled={!isDirty || update.isPending}>{update.isPending ? 'Guardando…' : 'Guardar nombre'}</Button>
        </div>
      </form>
    </section>
  );
}

type PasswordValues = { currentPassword: string; newPassword: string; repeat: string };

function PasswordDialog({ onClose }: { onClose: () => void }) {
  const change = useChangePassword();
  const [done, setDone] = useState<string | null>(null);
  const form = useForm<PasswordValues>({ defaultValues: { currentPassword: '', newPassword: '', repeat: '' } });
  const { register, handleSubmit, formState: { errors }, setError, reset, getValues } = form;

  const onSubmit = handleSubmit(async values => {
    setDone(null);
    try {
      const { closedSessions } = await change.mutateAsync({ currentPassword: values.currentPassword, newPassword: values.newPassword });
      reset();
      const others = closedSessions === 0 ? '' : closedSessions === 1 ? ' Hemos cerrado la sesión que tenías abierta en otro sitio.' : ` Hemos cerrado las ${closedSessions} sesiones que tenías abiertas en otros sitios.`;
      setDone(`Contraseña cambiada.${others}`);
      showSuccessToast('Contraseña cambiada');
    } catch (err) {
      const code = err instanceof ApiError ? err.code : '';
      if (code === 'WRONG_CURRENT_PASSWORD') setError('currentPassword', { message: 'No es tu contraseña actual. Revísala.' });
      else if (code === 'WEAK_PASSWORD') setError('newPassword', { message: (err as ApiError).message });
      else if (err instanceof ApiError && err.status === 429) setError('currentPassword', { message: 'Demasiados intentos. Espera una hora y vuelve a probar.' });
      else setError('newPassword', { message: 'No se ha podido cambiar. Inténtalo de nuevo.' });
    }
  });

  return (
    <Modal open onClose={onClose} title="Cambiar contraseña" description="Se cerrará la sesión en los demás dispositivos; en este sigues dentro." returnFocusTo={() => document.querySelector<HTMLElement>('main h1')}>
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
        <Field id="account-current-password" label="Contraseña actual" error={errors.currentPassword?.message} required>
          {c => <TextInput {...c} type="password" autoComplete="current-password" {...register('currentPassword', { required: 'Escribe tu contraseña actual.' })} />}
        </Field>
        <Field id="account-new-password" label="Contraseña nueva" hint="Al menos 8 caracteres. Mejor varias palabras que no tengan que ver contigo." error={errors.newPassword?.message} required>
          {c => <TextInput {...c} type="password" autoComplete="new-password" {...register('newPassword', {
            required: 'Escribe la contraseña nueva.',
            minLength: { value: 8, message: 'Tiene que tener al menos 8 caracteres.' }
          })} />}
        </Field>
        <Field id="account-repeat-password" label="Repite la contraseña nueva" error={errors.repeat?.message} required>
          {c => <TextInput {...c} type="password" autoComplete="new-password" {...register('repeat', {
            validate: v => v === getValues('newPassword') || 'No coincide con la contraseña nueva.'
          })} />}
        </Field>
        {done && <p role="status" className="m-0 rounded-[8px] bg-[color:var(--color-ok-soft)] px-3 py-2.5 text-[14px] font-semibold text-[color:var(--color-ok-fg)]">{done}</p>}
        <div className="flex flex-wrap justify-end gap-2.5">
          <Button onClick={onClose}>{done ? 'Cerrar' : 'Cancelar'}</Button>
          {!done && <Button type="submit" variant="primary" disabled={change.isPending}>{change.isPending ? 'Cambiando…' : 'Cambiar contraseña'}</Button>}
        </div>
      </form>
    </Modal>
  );
}
