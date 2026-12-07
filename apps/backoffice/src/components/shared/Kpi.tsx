'use client';

import { useLayoutEffect, useRef } from 'react';
import Link from 'next/link';
import { countUp } from '@/lib/motion';
import { cn } from '@/lib/utils';

const WHOLE = (n: number) => Math.round(n).toLocaleString('es-ES');

export function CountUp({ value, format = WHOLE }: { value: number; format?: (n: number) => string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => { if (ref.current) countUp(ref.current, value, format); }, [value, format]);
  return <span ref={ref} className="tabular">{format(value)}</span>;
}

export const CARD = 'surface-card rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-5 sm:p-6';

interface KpiProps {
  label: string;
  value: number | string;
  hint?: React.ReactNode;
  icon?: React.ReactNode;
  href?: string;
  className?: string;
}

/** Cifra grande con su etiqueta; con `href`, toda la tarjeta es un enlace. */
export function Kpi({ label, value, hint, icon, href, className }: KpiProps) {
  const body = (
    <>
      {icon && <span aria-hidden className="mb-auto grid h-9 w-9 place-items-center rounded-full bg-[color:var(--color-surface-2)] [&_svg]:h-[18px] [&_svg]:w-[18px]">{icon}</span>}
      <span className="text-[14px]">{label}</span>
      <span className="text-[26px] font-medium leading-tight sm:text-[30px]">{typeof value === 'number' ? <CountUp value={value} /> : value}</span>
      {hint && <span className="text-[13px] leading-snug text-[color:var(--color-muted)] [overflow-wrap:anywhere]">{hint}</span>}
    </>
  );
  const cls = cn(CARD, 'flex min-w-[158px] flex-shrink-0 snap-start flex-col gap-1 max-sm:p-4 sm:min-w-0', icon && 'min-h-[150px]', className);
  return href
    ? <Link data-enter="card" href={href} className={cn(cls, 'transition-colors hover:border-[color:var(--color-border-strong)]')}>{body}</Link>
    : <div data-enter="card" className={cls}>{body}</div>;
}
