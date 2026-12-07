import { cn } from '@/lib/utils';

const bar = 'animate-pulse rounded-[8px] bg-[color:var(--color-surface-2)] motion-reduce:animate-none';
const card = 'rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)]';

export function PageSkeleton({ kind }: { kind: 'editor' | 'list' | 'cards' | 'account' }) {
  return (
    <div role="status" aria-live="polite" className="skeleton-in">
      <span className="sr-only">Cargando…</span>
      <div aria-hidden>
        <div className={cn(bar, 'mb-3 h-11 w-56 max-w-full')} />
        <div className={cn(bar, 'mb-7 h-4 w-72 max-w-full')} />
        {kind === 'editor' && (
          <>
            <div className="mb-6 flex gap-2 border-b border-[color:var(--color-border)] pb-2">
              {[88, 120, 72, 110, 96].map((w, i) => <div key={i} className={cn(bar, 'h-7')} style={{ width: w }} />)}
            </div>
            <div className="grid grid-cols-1 gap-[18px] xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
              <div className={cn(card, 'flex flex-col gap-3 p-6')}>{Array.from({ length: 6 }, (_, i) => <div key={i} className={cn(bar, 'h-9')} />)}</div>
              <div className={cn(card, 'h-72 p-6')}><div className={cn(bar, 'h-full')} /></div>
            </div>
          </>
        )}
        {(kind === 'list' || kind === 'cards') && (
          <div className="mb-[18px] grid grid-cols-2 gap-[18px] xl:grid-cols-4">
            {[0, 1, 2, 3].map(i => <div key={i} className={cn(card, 'h-[118px] p-5')}><div className={cn(bar, 'h-full')} /></div>)}
          </div>
        )}
        {kind === 'list' && (
          <div className={cn(card, 'flex flex-col gap-3 p-5')}>{Array.from({ length: 6 }, (_, i) => <div key={i} className={cn(bar, 'h-10')} />)}</div>
        )}
        {kind === 'cards' && (
          <div className="grid grid-cols-1 gap-[18px] sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map(i => <div key={i} className={cn(card, 'h-44 p-5')}><div className={cn(bar, 'h-full')} /></div>)}
          </div>
        )}
        {kind === 'account' && (
          <div className={cn(card, 'flex max-w-[560px] flex-col gap-4 p-6')}>{[0, 1, 2].map(i => <div key={i} className={cn(bar, 'h-10')} />)}</div>
        )}
      </div>
    </div>
  );
}
