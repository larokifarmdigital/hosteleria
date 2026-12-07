'use client';

import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { useClipIndicator } from '@/lib/motion';

export interface UnderlineTab { id: string; label: string; count?: number; mark?: React.ReactNode }

/** Cada pestaña es un enlace o un botón (`hrefOf` o `onSelect`). */
export function UnderlineTabs({ label, tabs, value, onSelect, hrefOf }: {
  label: string;
  tabs: UnderlineTab[];
  value: string;
  onSelect?: (id: string) => void;
  hrefOf?: (id: string) => string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useClipIndicator(ref, '[aria-current="page"], [aria-selected="true"]', value, { clone: false, round: 2, className: 'clip-line', line: true });
  const [more, setMore] = useState({ left: false, right: false });
  useEffect(() => {
    const box = ref.current;
    if (!box) return;
    const active = box.querySelector<HTMLElement>('[aria-current="page"]:not(.clip-layer *)');
    if (active) box.scrollLeft = active.offsetLeft - (box.clientWidth - active.offsetWidth) / 2;
    const update = () => setMore({ left: box.scrollLeft > 4, right: box.scrollLeft + box.clientWidth < box.scrollWidth - 4 });
    update();
    box.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => { box.removeEventListener('scroll', update); window.removeEventListener('resize', update); };
  }, [value]);
  const fade = more.left && more.right ? 'tabs-fade-both' : more.right ? 'tabs-fade-right' : more.left ? 'tabs-fade-left' : '';
  // Con teclado, la pestaña enfocada se trae al centro: si no, queda bajo el degradado.
  const center = (e: React.FocusEvent<HTMLElement>) => e.currentTarget.scrollIntoView({ inline: 'center', block: 'nearest' });
  const cls = (on: boolean) => cn(
    'inline-flex min-h-11 flex-shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap px-3 pb-1 text-[14.5px] font-medium transition-colors focus-visible:[outline-offset:-3px]',
    on ? 'text-[color:var(--color-ink)]' : 'text-[color:var(--color-muted)] hover:text-[color:var(--color-ink)]'
  );
  const count = (n?: number) => n !== undefined && (
    <span className="tabular rounded-full bg-[color:var(--color-surface-2)] px-1.5 text-[12px] text-[color:var(--color-ink-soft)]">{n}</span>
  );
  return (
    <nav aria-label={label} data-enter="fade" className="mb-6">
      <div ref={ref} className={cn('-mx-1 flex gap-1 overflow-x-auto border-b border-[color:var(--color-border)] px-1 [scrollbar-width:none]', fade)}>
        {tabs.map(t => {
          const on = t.id === value;
          return hrefOf ? (
            <a key={t.id} href={hrefOf(t.id)} aria-current={on ? 'page' : undefined} onFocus={center} onClick={onSelect ? e => { e.preventDefault(); onSelect(t.id); } : undefined} className={cls(on)}>
              {t.label}{count(t.count)}{t.mark}
            </a>
          ) : (
            <button key={t.id} type="button" aria-current={on ? 'page' : undefined} onFocus={center} onClick={() => onSelect?.(t.id)} className={cls(on)}>
              {t.label}{count(t.count)}{t.mark}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
