import { cn } from '@/lib/utils';

type PillVariant = 'ok' | 'warn' | 'danger' | 'accent' | 'plain' | 'role';

interface PillProps {
  variant?: PillVariant;
  dot?: boolean;
  /** Punto que late: algo que está vivo ahora (en la web, abierto). */
  live?: boolean;
  className?: string;
  children: React.ReactNode;
}

const VARIANT: Record<PillVariant, string> = {
  ok:     'bg-[color:var(--color-ok-soft)] text-[color:var(--color-ok-fg)]',
  warn:   'bg-[color:var(--color-warn-soft)] text-[color:var(--color-warn-fg)]',
  danger: 'bg-[color:var(--color-danger-soft)] text-[color:var(--color-danger)]',
  accent: 'bg-[color:var(--color-accent-soft)] text-[color:var(--color-accent-fg)]',
  plain:  'bg-[color:var(--color-surface-2)] text-[color:var(--color-muted)] border border-[color:var(--color-border)]',
  role:   'bg-transparent text-[color:var(--color-accent-fg)] border border-[color:var(--color-accent-fg)]'
};

export function Pill({ variant = 'plain', dot, live, className, children }: PillProps) {
  return (
    <span
      className={cn(
        'inline-flex min-h-6 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[12px] font-semibold',
        VARIANT[variant],
        className
      )}
    >
      {dot && <span aria-hidden className={cn('relative inline-block h-1.5 w-1.5 rounded-full bg-current', live && 'live-dot')} />}
      {children}
    </span>
  );
}
