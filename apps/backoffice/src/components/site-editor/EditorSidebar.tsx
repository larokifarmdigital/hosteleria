'use client';

import { useState } from 'react';
import Link from 'next/link';
import * as Dialog from '@radix-ui/react-dialog';
import {
  BookOpen, Building2, CalendarDays, CircleHelp, Clock, EyeOff, Globe, House, Images, LayoutGrid, MapPin,
  PanelLeft, PanelTop, Phone, Scale, Search, Users, UtensilsCrossed, X, type LucideIcon
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useReturnFocus } from '@/components/ui/useReturnFocus';
import { usePrefetchSpaceMenu } from '@/lib/query/hooks';
import { useEditor } from './EditorContext';
import { editorNav, isEntryActive, localKindOf, sectionHref, sectionMeta, type NavEntry, type NavGroup, type SectionKey } from './sections';

export const SECTION_ICONS: Record<SectionKey, LucideIcon> = {
  menu: UtensilsCrossed, hours: Clock, events: CalendarDays, cover: PanelTop, photos: Images, home: LayoutGrid,
  about: BookOpen, groups: Users, faq: CircleHelp, contact: Phone, languages: Globe, search: Search, legal: Scale,
  spaces: Building2, media: Images
};

export type Marks = { errors: Partial<Record<SectionKey, number>>; pending: Partial<Record<SectionKey, number>> };

/** Página abierta según el menú: inicio, espacio (con pestañas) o sección suelta. */
export function useEditorPage() {
  const { spaces, space, section } = useEditor();
  const kind = localKindOf(spaces);
  const nav = editorNav(spaces, () => true, section);
  // «Fotos» no está en las agrupaciones de siempre: va al final de los datos del negocio.
  const groups: NavGroup[] = nav.map((g, i) => i === nav.length - 1
    ? { ...g, entries: [...g.entries, { id: 'media', label: sectionMeta('media', kind).label, key: 'media' as SectionKey }] }
    : g);
  const entry = groups.flatMap(g => g.entries).find(e => isEntryActive(e, section, space?.id));
  const title = entry?.tabs ? entry.label : sectionMeta(section, kind).label;
  return { groups, entry, title, kind };
}

function SectionNav({ marks, onNavigate }: { marks: Marks; onNavigate?: () => void }) {
  const { restaurant, space, section } = useEditor();
  const { groups, entry: active, kind } = useEditorPage();
  const multi = groups.some(g => g.entries.some(e => e.tabs));
  const prefetchMenu = usePrefetchSpaceMenu();

  const item = (href: string, label: React.ReactNode, on: boolean, Icon?: LucideIcon, mark?: SectionKey, sub = false) => (
    <Link
      href={href}
      onClick={onNavigate}
      aria-current={on ? 'page' : undefined}
      className={cn(
        'flex items-center gap-2.5 rounded-[var(--radius-sm)] transition-colors',
        sub ? 'min-h-9 px-2.5 text-[14px]' : 'min-h-10 px-3 text-[14.5px] font-medium',
        on
          ? 'bg-[color:var(--color-accent-soft)] font-semibold text-[color:var(--color-accent-fg)]'
          : 'text-[color:var(--color-ink-soft)] hover:bg-[color:var(--color-surface-2)] hover:text-[color:var(--color-ink)]'
      )}
    >
      {Icon && <Icon aria-hidden className="h-[18px] w-[18px] flex-shrink-0" />}
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {mark && <Mark errors={marks.errors[mark]} pending={marks.pending[mark]} />}
    </Link>
  );

  const pageEntry = (e: NavEntry) => {
    const open = active?.id === e.id;
    const Icon = e.e ? MapPin : House;
    return (
      <li key={e.id}>
        <Link
          href={sectionHref(restaurant.slug, e.key, { e: e.e })}
          onClick={onNavigate}
          onMouseEnter={e.e ? () => prefetchMenu(e.e!, restaurant.slug) : undefined}
          className={cn(
            'flex min-h-10 items-center gap-2.5 rounded-[var(--radius-sm)] px-3 text-[14.5px] font-medium transition-colors',
            open ? 'text-[color:var(--color-ink)]' : 'text-[color:var(--color-ink-soft)] hover:bg-[color:var(--color-surface-2)] hover:text-[color:var(--color-ink)]'
          )}
        >
          <Icon aria-hidden className="h-[18px] w-[18px] flex-shrink-0" />
          <span className={cn('min-w-0 flex-1 truncate', e.hidden && 'line-through decoration-[color:var(--color-border-strong)]')}>{e.label}</span>
          {e.hidden && <><EyeOff aria-hidden className="h-4 w-4 text-[color:var(--color-muted)]" /><span className="sr-only">(oculto)</span></>}
        </Link>
        {open && e.tabs && (
          <ul className="m-0 mb-1 ml-[21px] flex list-none flex-col border-l border-[color:var(--color-border)] p-0 pl-2">
            {e.tabs.map(key => (
              <li key={key}>{item(sectionHref(restaurant.slug, key, { e: e.e }), sectionMeta(key, kind).label, section === key, undefined, key, true)}</li>
            ))}
          </ul>
        )}
      </li>
    );
  };

  return (
    <nav aria-label={`Secciones de ${restaurant.name}`}>
      {groups.map((g, i) => (
        <div key={g.label} className={cn(i > 0 && 'mt-3 border-t border-[color:var(--color-border)] pt-3')}>
          <p className="m-0 mb-1 px-3 text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[color:var(--color-muted)]">{g.label}</p>
          <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
            {g.entries.map(e => e.tabs
              ? pageEntry(e)
              : <li key={e.id}>{item(sectionHref(restaurant.slug, e.key, { e: multi ? undefined : space?.id }), e.label, section === e.key, SECTION_ICONS[e.key], e.key)}</li>)}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export function Mark({ errors, pending }: { errors?: number; pending?: number }) {
  if (errors) {
    return (
      <span className="tabular inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[color:var(--color-danger-soft)] px-1 text-[11px] font-bold text-[color:var(--color-danger)]">
        <span aria-hidden>{errors}</span>
        <span className="sr-only">{errors === 1 ? ', 1 campo por corregir' : `, ${errors} campos por corregir`}</span>
      </span>
    );
  }
  if (!pending) return null;
  return (
    <span className="inline-flex flex-shrink-0 items-center">
      <span aria-hidden className="h-[7px] w-[7px] rounded-full bg-[color:var(--color-warn)]" />
      <span className="sr-only">{pending === 1 ? ', falta traducir 1 texto' : `, falta traducir ${pending} textos`}</span>
    </span>
  );
}

const PANEL = 'rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-2.5 shadow-[var(--shadow-md)]';

export function EditorSidebar({ marks }: { marks: Marks }) {
  return (
    <aside className="sticky top-[calc(var(--header-h)+16px)] max-h-[calc(100vh-var(--header-h)-32px)] overflow-y-auto max-lg:hidden">
      <div className={PANEL}>
        <SectionNav marks={marks} />
      </div>
    </aside>
  );
}

export function EditorSidebarButton({ marks, label }: { marks: Marks; label: string }) {
  const [open, setOpen] = useState(false);
  const returnFocus = useReturnFocus();
  const { restaurant } = useEditor();
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full border border-[color:var(--color-border-strong)] bg-[color:var(--color-surface)] px-4 text-[14px] font-semibold hover:bg-[color:var(--color-surface-2)] max-sm:hidden lg:hidden">
        <PanelLeft aria-hidden className="h-[17px] w-[17px]" />
        Secciones<span className="max-w-[40vw] truncate text-[color:var(--color-muted)]">· {label}</span>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay fixed inset-0 z-50 bg-[rgb(0_0_0/0.4)]" />
        <Dialog.Content
          onOpenAutoFocus={returnFocus.onOpenAutoFocus}
          onCloseAutoFocus={returnFocus.onCloseAutoFocus}
          aria-describedby={undefined}
          className="drawer-left fixed bottom-3 left-3 top-3 z-50 flex w-[min(320px,calc(100vw-24px))] flex-col overflow-y-auto rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] p-3 shadow-[var(--shadow-lg)] focus:outline-none"
        >
          <div className="mb-2 flex items-center justify-between gap-3 pl-2">
            <Dialog.Title className="m-0 truncate text-[17px] font-medium">{restaurant.name}</Dialog.Title>
            <Dialog.Close aria-label="Cerrar" className="grid h-10 w-10 flex-shrink-0 cursor-pointer place-items-center rounded-full border border-[color:var(--color-border-strong)] bg-transparent hover:bg-[color:var(--color-surface-2)]">
              <X aria-hidden className="h-4 w-4" />
            </Dialog.Close>
          </div>
          <SectionNav marks={marks} onNavigate={() => setOpen(false)} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
