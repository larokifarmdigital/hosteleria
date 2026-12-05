'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import * as Dialog from '@radix-ui/react-dialog';
import { Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useReturnFocus } from '@/components/ui/useReturnFocus';
import { PAGE_MAP, sectionHref, useScope } from './nav';

interface Result { group: string; label: string; hint?: string; href: string }

const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const { restaurant, restaurants, admin } = useScope();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  // Abierto desde «Todas las páginas» no hay disparador visible: el foco vuelve al botón de buscar.
  const returnFocus = useReturnFocus(() => document.querySelector<HTMLElement>('header button[aria-label^="Buscar"]'));
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { document.getElementById(`cmdk-${active}`)?.scrollIntoView({ block: 'nearest' }); }, [active]);

  const all = useMemo<Result[]>(() => [
    ...(restaurant ? PAGE_MAP.flatMap(g => g.pages.map(p => ({ group: `Ir a · ${restaurant.name}`, label: g.pages.length > 1 ? `${g.label} › ${p.label}` : g.label, href: sectionHref(restaurant.slug, p.key) }))) : []),
    ...restaurants.filter(r => r.slug !== restaurant?.slug).map(r => ({ group: 'Restaurantes', label: r.name, hint: r.domain ?? undefined, href: `/restaurants/${r.slug}` })),
    { group: 'Tu cuenta', label: 'Mi cuenta', href: '/account?tab=cuenta' },
    { group: 'Tu cuenta', label: 'Contraseña', href: '/account?tab=contrasena' },
    { group: 'Tu cuenta', label: 'Apariencia', href: '/account?tab=apariencia' },
    ...(admin ? [
      { group: 'Administración', label: 'Inicio', href: '/dashboard' },
      { group: 'Administración', label: 'Todos los restaurantes', href: '/restaurants' },
      { group: 'Administración', label: 'Usuarios', href: '/settings' }
    ] : [])
  ], [restaurant, restaurants, admin]);

  const results = useMemo(() => {
    const q = fold(query.trim());
    return (q ? all.filter(r => fold(`${r.label} ${r.hint ?? ''}`).includes(q)) : all).slice(0, 12);
  }, [all, query]);

  const go = (r: Result | undefined) => { if (!r) return; onClose(); setQuery(''); setActive(0); router.push(r.href); };
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive(i => Math.min(results.length - 1, i + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(i => Math.max(0, i - 1)); }
    else if (e.key === 'Enter') { e.preventDefault(); go(results[active]); }
  };

  let lastGroup = '';
  return (
    <Dialog.Root open={open} onOpenChange={next => { if (!next) { onClose(); setQuery(''); setActive(0); } }}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay fixed inset-0 z-50 bg-[rgb(0_0_0/0.4)]" />
        <Dialog.Content
          onOpenAutoFocus={e => { returnFocus.onOpenAutoFocus(); e.preventDefault(); input.current?.focus(); }}
          onCloseAutoFocus={returnFocus.onCloseAutoFocus}
          aria-describedby={undefined}
          className="cmdk-pop fixed left-1/2 top-[12vh] z-50 w-[min(560px,calc(100vw-24px))] -translate-x-1/2 overflow-hidden rounded-[20px] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] shadow-[var(--shadow-lg)] focus:outline-none"
        >
          <Dialog.Title className="sr-only">Buscar en el backoffice</Dialog.Title>
          <div className="flex items-center gap-2.5 border-b border-[color:var(--color-border)] px-4">
            <Search aria-hidden className="h-[18px] w-[18px] text-[color:var(--color-muted)]" />
            <input
              ref={input}
              role="combobox"
              aria-expanded
              aria-controls="cmdk-list"
              aria-activedescendant={results[active] ? `cmdk-${active}` : undefined}
              aria-label="Busca una página, un restaurante o un ajuste"
              placeholder="Busca una página, un restaurante o un ajuste"
              value={query}
              onChange={e => { setQuery(e.target.value); setActive(0); }}
              onKeyDown={onKeyDown}
              className="h-14 min-w-0 flex-1 border-0 bg-transparent text-[16px] text-[color:var(--color-ink)] outline-none placeholder:text-[color:var(--color-muted)]"
            />
            <kbd className="rounded-[6px] border border-[color:var(--color-border-strong)] px-1.5 font-sans text-[12px] text-[color:var(--color-muted)]">esc</kbd>
          </div>
          <ul id="cmdk-list" role="listbox" aria-label="Resultados" className="m-0 max-h-[50vh] list-none overflow-y-auto p-2">
            {results.length === 0 && <li className="px-3 py-6 text-center text-[14px] text-[color:var(--color-muted)]">Nada con «{query}».</li>}
            {results.map((r, i) => {
              const header = r.group !== lastGroup ? (lastGroup = r.group) : null;
              return (
                <li key={r.href + r.label} role="presentation">
                  {header && <p aria-hidden className="m-0 px-3 pb-1 pt-2.5 text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[color:var(--color-muted)]">{header}</p>}
                  <div
                    id={`cmdk-${i}`}
                    role="option"
                    aria-selected={i === active}
                    onMouseMove={() => setActive(i)}
                    onClick={() => go(r)}
                    className={cn('flex min-h-11 cursor-pointer items-center gap-3 rounded-[12px] px-3 text-[14.5px]', i === active && 'bg-[color:var(--color-surface-2)]')}
                  >
                    <span className="min-w-0 flex-1 truncate">{r.label}</span>
                    {r.hint && <span className="truncate text-[13px] text-[color:var(--color-muted)]">{r.hint}</span>}
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="m-0 flex gap-4 border-t border-[color:var(--color-border)] px-4 py-2.5 text-[12.5px] text-[color:var(--color-muted)]">
            <span>↑↓ moverse</span><span>↵ abrir</span>
          </p>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
