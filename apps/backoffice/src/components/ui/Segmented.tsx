'use client';

import { useRef } from 'react';
import { cn } from '@/lib/utils';
import { useClipIndicator } from '@/lib/motion';

export interface SegmentOption<T extends string> { value: T; label: React.ReactNode }

/** Flechas de un radiogroup: pasan a la opción de al lado (con vuelta) y la eligen. */
export function radioArrows(e: React.KeyboardEvent<HTMLElement>) {
  const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
  if (!step) return;
  const radios = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>(':scope > [role="radio"]'));
  const i = radios.indexOf(document.activeElement as HTMLButtonElement);
  if (i < 0) return;
  e.preventDefault();
  const next = radios[(i + step + radios.length) % radios.length];
  next.focus();
  next.click();
}

export function Segmented<T extends string>({ label, options, value, onChange, size = 'md', className }: {
  label: string;
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T, origin: HTMLElement) => void;
  size?: 'sm' | 'md';
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useClipIndicator(ref, '[aria-checked="true"]', value);
  return (
    <div ref={ref} role="radiogroup" aria-label={label} onKeyDown={radioArrows} className={cn('inline-flex flex-wrap gap-1 rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface-2)] p-[3px]', className)}>
      {options.map(o => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          tabIndex={o.value === value ? 0 : -1}
          onClick={e => onChange(o.value, e.currentTarget)}
          className={cn(
            'inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-full border-0 bg-transparent font-medium text-[color:var(--color-ink-soft)] transition-colors hover:text-[color:var(--color-ink)]',
            size === 'sm' ? 'min-h-8 px-3 text-[13px]' : 'min-h-9 px-3.5 text-[14px]'
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
