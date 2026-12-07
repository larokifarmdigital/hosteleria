'use client';

import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';

export type SkeletonShape = 'block' | 'table' | 'menu' | 'grid';

const bar = 'animate-pulse rounded-[6px] bg-[color:var(--color-surface-2)] motion-reduce:animate-none';

/** Forma de lo que va a llegar. Espera un momento antes de verse: una carga rápida no parpadea. */
export function Skeleton({ shape = 'block', rows = 4 }: { shape?: SkeletonShape; rows?: number }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setVisible(true), 150);
    return () => clearTimeout(t);
  }, []);

  return (
    <div role="status" aria-live="polite" className={cn('transition-opacity duration-200', visible ? 'opacity-100' : 'opacity-0')}>
      <span className="sr-only">Cargando…</span>
      <div aria-hidden>
        {shape === 'block' && <div className={cn(bar, 'h-40 rounded-[var(--radius)]')} />}
        {shape === 'table' && <TableShape rows={rows} />}
        {shape === 'menu' && (
          <div className="lg:grid lg:grid-cols-[210px_minmax(0,1fr)] lg:gap-8">
            <div className="mb-4 flex gap-1.5 lg:mb-0 lg:flex-col">
              {Array.from({ length: 4 }, (_, i) => <div key={i} className={cn(bar, 'h-10 w-24 lg:w-full')} />)}
            </div>
            <div className="flex flex-col gap-2">
              <div className={cn(bar, 'mb-1 h-4 w-40')} />
              {Array.from({ length: rows + 2 }, (_, i) => <div key={i} className={cn(bar, 'h-14')} />)}
            </div>
          </div>
        )}
        {shape === 'grid' && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {Array.from({ length: rows * 2 }, (_, i) => <div key={i} className={cn(bar, 'aspect-square rounded-[10px]')} />)}
          </div>
        )}
      </div>
    </div>
  );
}

function TableShape({ rows }: { rows: number }) {
  return (
    <div className="overflow-hidden rounded-[var(--radius)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)]">
      <div className="h-10 border-b border-[color:var(--color-border)] bg-[color:var(--color-surface-2)]" />
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-4 border-b border-[color:var(--color-border)] px-4 py-3.5 last:border-b-0">
          <div className={cn(bar, 'h-4 flex-1')} style={{ maxWidth: `${70 - (i % 3) * 12}%` }} />
          <div className={cn(bar, 'h-4 w-14')} />
          <div className={cn(bar, 'h-6 w-11 rounded-full')} />
        </div>
      ))}
    </div>
  );
}
