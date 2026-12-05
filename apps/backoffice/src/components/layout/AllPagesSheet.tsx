'use client';

import { useRef } from 'react';
import Link from 'next/link';
import * as Dialog from '@radix-ui/react-dialog';
import { ArrowRight, ExternalLink, Search, UserRound, X } from 'lucide-react';
import { useReturnFocus } from '@/components/ui/useReturnFocus';
import { PAGE_MAP, sectionHref, useScope } from './nav';

const QUICK = 'flex flex-col items-center gap-1.5 rounded-[14px] bg-[color:var(--color-accent-soft)] px-2 py-3.5 text-center text-[13px] font-semibold text-[color:var(--color-accent-fg)] transition-[scale] duration-200 hover:scale-[1.03]';
const SUB = 'inline-flex min-h-9 items-center rounded-full border border-[color:var(--color-border-strong)] px-3 text-[13.5px] transition-colors hover:bg-[color:var(--color-surface-2)]';

export function AllPagesSheet({ open, onClose, onSearch }: { open: boolean; onClose: () => void; onSearch: () => void }) {
  const { restaurant, restaurants, admin } = useScope();
  const returnFocus = useReturnFocus();
  // «Buscar» abre el buscador cuando el panel ya se ha cerrado: si no, el panel le roba el foco al devolverlo.
  const toSearch = useRef(false);
  const webUrl = restaurant?.domain ? (/^https?:\/\//.test(restaurant.domain) ? restaurant.domain : `https://${restaurant.domain}`) : null;

  return (
    <Dialog.Root open={open} onOpenChange={next => { if (!next) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay fixed inset-0 z-50 bg-[rgb(0_0_0/0.4)]" />
        <Dialog.Content
          onOpenAutoFocus={returnFocus.onOpenAutoFocus}
          onCloseAutoFocus={e => {
            if (toSearch.current) { e.preventDefault(); toSearch.current = false; onSearch(); }
            else returnFocus.onCloseAutoFocus(e);
          }}
          className="sheet-in fixed bottom-3 right-3 top-3 z-50 flex w-[min(400px,calc(100vw-24px))] flex-col overflow-y-auto rounded-[24px] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-5 shadow-[var(--shadow-lg)] focus:outline-none"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <Dialog.Title className="m-0 text-[20px] font-medium">{restaurant?.name ?? 'Hostelería'}</Dialog.Title>
              <Dialog.Description className="m-0 text-[13.5px] text-[color:var(--color-muted)]">Todas las páginas</Dialog.Description>
            </div>
            <Dialog.Close aria-label="Cerrar" className="grid h-10 w-10 cursor-pointer place-items-center rounded-full border border-[color:var(--color-border-strong)] bg-transparent hover:bg-[color:var(--color-surface-2)]">
              <X aria-hidden className="h-4 w-4" />
            </Dialog.Close>
          </div>

          <div className="sheet-stagger mt-4 grid grid-cols-3 gap-2">
            <button type="button" onClick={() => { toSearch.current = true; onClose(); }} className={QUICK}><Search aria-hidden className="h-5 w-5" />Buscar</button>
            {restaurant && <Link href={sectionHref(restaurant.slug, 'menu')} onClick={onClose} className={QUICK}><ArrowRight aria-hidden className="h-5 w-5" />Carta</Link>}
            {webUrl
              ? <a href={webUrl} target="_blank" rel="noopener" className={QUICK}><ExternalLink aria-hidden className="h-5 w-5" />Ver mi web<span className="sr-only"> (se abre en otra pestaña)</span></a>
              : <Link href="/account" onClick={onClose} className={QUICK}><UserRound aria-hidden className="h-5 w-5" />Tu cuenta</Link>}
          </div>

          <nav aria-label="Todas las páginas" className="sheet-stagger mt-3">
            {restaurant ? PAGE_MAP.map(group => (
              <div key={group.part} className="border-t border-[color:var(--color-border)] py-3">
                <Link href={sectionHref(restaurant.slug, group.pages[0].key)} onClick={onClose} className="inline-flex min-h-9 items-center font-semibold">{group.label}</Link>
                {group.pages.length > 1 && (
                  <ul className="m-0 mt-1.5 flex list-none flex-wrap gap-1.5 p-0">
                    {group.pages.map(page => (
                      <li key={page.key}><Link href={sectionHref(restaurant.slug, page.key)} onClick={onClose} className={SUB}>{page.label}</Link></li>
                    ))}
                  </ul>
                )}
              </div>
            )) : (
              <div className="border-t border-[color:var(--color-border)] py-3">
                <p className="m-0 mb-1.5 font-semibold">Restaurantes</p>
                <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
                  {restaurants.map(r => <li key={r.id}><Link href={`/restaurants/${r.slug}`} onClick={onClose} className={SUB}>{r.name}</Link></li>)}
                </ul>
              </div>
            )}
            <div className="border-t border-[color:var(--color-border)] py-3">
              <p className="m-0 mb-1.5 font-semibold">Tu cuenta</p>
              <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
                <li><Link href="/account?tab=cuenta" onClick={onClose} className={SUB}>Mi cuenta</Link></li>
                <li><Link href="/account?tab=contrasena" onClick={onClose} className={SUB}>Contraseña</Link></li>
                <li><Link href="/account?tab=apariencia" onClick={onClose} className={SUB}>Apariencia</Link></li>
              </ul>
            </div>
            {admin && (
              <div className="border-t border-[color:var(--color-border)] py-3">
                <p className="m-0 mb-1.5 font-semibold">Administración</p>
                <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
                  <li><Link href="/dashboard" onClick={onClose} className={SUB}>Inicio</Link></li>
                  <li><Link href="/restaurants" onClick={onClose} className={SUB}>Todos los restaurantes</Link></li>
                  <li><Link href="/settings" onClick={onClose} className={SUB}>Usuarios</Link></li>
                </ul>
              </div>
            )}
          </nav>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
