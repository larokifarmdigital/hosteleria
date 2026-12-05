import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { LinkButton } from './Button';
import { SearchButton } from './SearchButton';

const LINKS = [
  { href: '/', label: 'Inicio', hint: 'Tus restaurantes y lo que falta' },
  { href: '/account?tab=cuenta', label: 'Tu cuenta', hint: 'Tus datos y tu contraseña' },
  { href: '/account?tab=apariencia', label: 'Apariencia', hint: 'Tema, colores y texto' }
];

/** Dentro del backoffice lleva el buscador; fuera, solo el camino a entrar. */
export function NotFoundView({ signedIn, search = true }: { signedIn: boolean; search?: boolean }) {
  return (
    <div className="grid grid-cols-1 items-stretch gap-[18px] lg:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
      <section data-enter="card" className="surface-card relative flex min-h-[420px] flex-col justify-center overflow-hidden rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-6 sm:p-8">
        <span aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full border-[40px] border-[color:var(--color-accent-soft)]" />
        <p className="m-0 text-[12px] font-semibold uppercase tracking-[0.06em] text-[color:var(--color-muted)]">Error 404</p>
        <p aria-hidden data-split className="page-title m-0 text-[clamp(96px,14vw,190px)] font-medium leading-[0.9] tracking-[-0.05em] text-[color:var(--color-accent-fg)]">
          {[...'404'].map((ch, i) => <span key={i} className="inline-block overflow-hidden align-top"><span className="ch inline-block" style={{ '--i': i } as React.CSSProperties}>{ch}</span></span>)}
        </p>
        <h1 className="m-0 mt-2 text-[26px] font-medium tracking-[-0.015em]">Esta página no existe</h1>
        <p className="m-0 mt-1.5 max-w-[46ch] text-[15px] text-[color:var(--color-muted)]">
          {signedIn ? 'Puede que el enlace esté mal escrito, que la página se haya movido o que no tengas acceso a ese restaurante. Tus cambios están a salvo.' : 'Puede que el enlace esté mal escrito o que haya caducado.'}
        </p>
        <div className="mt-6 flex flex-wrap gap-2.5">
          <LinkButton href={signedIn ? '/' : '/login'} variant="primary">{signedIn ? 'Ir al inicio' : 'Ir a entrar'}</LinkButton>
          {signedIn && search && <SearchButton />}
        </div>
      </section>
      {signedIn && (
        <nav data-enter="card" aria-label="Quizá buscabas" className="surface-card rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-6">
          <h2 className="m-0 text-[17px] font-medium">Quizá buscabas</h2>
          <ul className="m-0 mt-3 list-none p-0">
            {LINKS.map(l => (
              <li key={l.href} className="border-t border-[color:var(--color-border)] first:border-t-0">
                <Link href={l.href} className="group flex min-h-14 items-center gap-3 py-2">
                  <span className="min-w-0 flex-1"><b className="block font-semibold">{l.label}</b><span className="text-[13.5px] text-[color:var(--color-muted)]">{l.hint}</span></span>
                  <ArrowRight aria-hidden className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </div>
  );
}
