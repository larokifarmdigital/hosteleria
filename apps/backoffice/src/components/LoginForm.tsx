'use client';

import { useActionState, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { loginAction } from '@/lib/actions';
import { SplitTitle } from '@/components/motion/SplitTitle';

const INPUT =
  'h-[46px] w-full rounded-[14px] border border-[color:var(--color-control)] bg-[color:var(--color-surface-2)] px-3.5 text-[16px] text-[color:var(--color-ink)] transition-[border-color,box-shadow] focus:border-[color:var(--color-focus)] focus:outline-none focus:ring-[3px] focus:ring-[color:var(--accent-ring)]';

export function LoginForm({ next }: { next: string }) {
  const [state, formAction, isPending] = useActionState(loginAction, { error: null as string | null, email: '' as string | undefined });

  const [showPassword, setShowPassword] = useState(false);

  return (
    <form className="w-full" action={formAction} aria-describedby={state.error ? 'lg-error' : undefined}>
      <SplitTitle text="Hola de nuevo" className="page-title m-0 text-[38px] font-medium leading-[1.1] tracking-[-0.025em]" />
      <p className="mb-6 mt-1 text-[14.5px] leading-[1.55] text-[color:var(--color-muted)]">Entra para editar la web de tu restaurante.</p>

      <input type="hidden" name="next" value={next} />

      <div className="mb-4">
        <label htmlFor="lg-email" className="mb-1.5 block cursor-pointer text-[14px] font-medium">Email</label>
        <input id="lg-email" name="email" type="email" autoComplete="username" required defaultValue={state.email ?? ''} className={INPUT} />
      </div>
      <div className="mb-5">
        <label htmlFor="lg-pwd" className="mb-1.5 block cursor-pointer text-[14px] font-medium">Contraseña</label>
        <div className="relative">
          <input id="lg-pwd" name="password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" required className={`${INPUT} pr-12`} />
          <button
            type="button"
            aria-label={showPassword ? 'Ocultar la contraseña' : 'Mostrar la contraseña'}
            aria-pressed={showPassword}
            onClick={() => setShowPassword(v => !v)}
            className="absolute right-1 top-1/2 grid h-10 w-10 -translate-y-1/2 cursor-pointer place-items-center rounded-full border-0 bg-transparent text-[color:var(--color-muted)] hover:text-[color:var(--color-ink)] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[color:var(--color-accent)]"
          >
            {showPassword ? <EyeOff aria-hidden className="h-[18px] w-[18px]" /> : <Eye aria-hidden className="h-[18px] w-[18px]" />}
          </button>
        </div>
      </div>

      <p
        key={state.error ?? 'none'}
        id="lg-error"
        role="alert"
        className={
          state.error
            ? 'auth-error mb-4 rounded-[14px] bg-[color:var(--color-danger-soft)] px-3.5 py-2.5 text-[13.5px] font-medium text-[color:var(--color-danger)]'
            : 'sr-only'
        }
      >
        {state.error}
      </p>

      <button
        type="submit"
        disabled={isPending}
        className="flex min-h-[52px] w-full cursor-pointer items-center justify-center gap-2 rounded-full border-0 px-5 bg-[color:var(--color-accent)] text-[15px] font-medium text-[color:var(--color-on-accent)] transition-[background-color,scale] hover:bg-[color:var(--color-accent-hover)] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isPending ? 'Entrando…' : 'Entrar'}
      </button>

      <p className="m-0 mt-5 text-center text-[13px] leading-[1.55] text-[color:var(--color-muted)]">
        ¿No recuerdas la contraseña? Pídele a un administrador un enlace para elegir una nueva.
      </p>
    </form>
  );
}
