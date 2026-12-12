'use client';

import { useState } from 'react';
import Link from 'next/link';
import * as Dialog from '@radix-ui/react-dialog';
import { CalendarDays, Clock, PanelTop, Store, UtensilsCrossed, X, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useReturnFocus } from '@/components/ui/useReturnFocus';
import { useEditor } from './EditorContext';
import { Mark, SECTION_ICONS, type Marks } from './EditorSidebar';
import { localKindOf, sectionHref, sectionMeta, type SectionKey } from './sections';

const WEB_HOME: SectionKey[] = ['home', 'about', 'groups', 'faq'];
const WEB_SPACE: SectionKey[] = ['cover', 'photos'];
const BUSINESS: SectionKey[] = ['contact', 'languages', 'search', 'legal', 'spaces', 'media'];

type Group = { label?: string; items: { key: SectionKey; e?: string }[] };

/** Móvil: Carta, Horario y Agenda a un toque; «Mi web» y «Negocio» abren la lista de secciones. */
export function MobileEditorNav({ marks }: { marks: Marks }) {
  const { restaurant, spaces, space, section } = useEditor();
  const [sheet, setSheet] = useState<'web' | 'business' | null>(null);
  const multi = spaces.length > 1;
  const e = multi ? space?.id : undefined;

  const webGroups: Group[] = multi
    ? [
        { label: 'Página de inicio', items: WEB_HOME.map(key => ({ key })) },
        ...spaces.map(s => ({ label: s.name, items: WEB_SPACE.map(key => ({ key, e: s.id })) }))
      ]
    : [{ items: ['cover', 'photos', ...WEB_HOME].map(key => ({ key: key as SectionKey })) }];
  const businessGroups: Group[] = [{ items: BUSINESS.map(key => ({ key })) }];

  const webKeys = new Set<SectionKey>(['cover', 'photos', ...WEB_HOME]);
  const tab = section === 'menu' ? 'menu' : section === 'hours' ? 'hours' : section === 'events' ? 'events' : webKeys.has(section) ? 'web' : 'business';
  const dot = (keys: Iterable<SectionKey>) => [...keys].some(k => marks.errors[k] || marks.pending[k]);

  const items: { id: string; label: string; Icon: LucideIcon; href?: string; sheet?: 'web' | 'business'; dot?: boolean }[] = [
    { id: 'menu', label: 'Carta', Icon: UtensilsCrossed, href: sectionHref(restaurant.slug, 'menu', { e }), dot: dot(['menu']) },
    { id: 'hours', label: 'Horario', Icon: Clock, href: sectionHref(restaurant.slug, 'hours', { e }), dot: dot(['hours']) },
    { id: 'events', label: 'Agenda', Icon: CalendarDays, href: sectionHref(restaurant.slug, 'events') },
    { id: 'web', label: 'Mi web', Icon: PanelTop, sheet: 'web', dot: dot(webKeys) },
    { id: 'business', label: 'Negocio', Icon: Store, sheet: 'business', dot: dot(BUSINESS) }
  ];

  return (
    <>
      <nav aria-label={`Partes de ${restaurant.name}`} className="bottom-nav fixed inset-x-0 bottom-0 z-30 border-t border-[color:var(--color-border)] bg-[color:var(--color-surface)] pb-[env(safe-area-inset-bottom)] sm:hidden">
        <ul className="m-0 flex list-none p-0">
          {items.map(({ id, label, Icon, href, sheet: target, dot: marked }) => {
            const on = tab === id;
            const inner = (
              <>
                <span aria-hidden className={cn('relative grid h-7 w-12 place-items-center rounded-full transition-colors', on && 'bg-[color:var(--color-accent-soft)]')}>
                  <Icon className="h-[19px] w-[19px]" />
                  {marked && <span className="absolute right-2 top-0.5 h-[7px] w-[7px] rounded-full bg-[color:var(--color-warn)]" />}
                </span>
                {label}
                {marked && <span className="sr-only"> (tiene algo pendiente)</span>}
              </>
            );
            const cls = cn('flex h-[60px] w-full flex-col items-center justify-center gap-1 border-0 bg-transparent text-[11.5px] font-medium', on ? 'text-[color:var(--color-accent-fg)]' : 'text-[color:var(--color-muted)]');
            return (
              <li key={id} className="flex-1">
                {href
                  ? <Link href={href} aria-current={on ? 'page' : undefined} className={cls}>{inner}</Link>
                  : <button type="button" aria-haspopup="dialog" aria-current={on ? 'true' : undefined} onClick={() => setSheet(target!)} className={cn(cls, 'cursor-pointer')}>{inner}</button>}
              </li>
            );
          })}
        </ul>
      </nav>
      <SectionSheet
        open={sheet !== null}
        title={sheet === 'web' ? 'Mi web' : 'Negocio'}
        groups={sheet === 'web' ? webGroups : businessGroups}
        marks={marks}
        onClose={() => setSheet(null)}
      />
    </>
  );
}

function SectionSheet({ open, title, groups, marks, onClose }: { open: boolean; title: string; groups: Group[]; marks: Marks; onClose: () => void }) {
  const { restaurant, spaces, space, section } = useEditor();
  const kind = localKindOf(spaces);
  const returnFocus = useReturnFocus();
  return (
    <Dialog.Root open={open} onOpenChange={next => { if (!next) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay fixed inset-0 z-50 bg-[rgb(0_0_0/0.4)]" />
        <Dialog.Content
          aria-describedby={undefined}
          onOpenAutoFocus={returnFocus.onOpenAutoFocus}
          onCloseAutoFocus={returnFocus.onCloseAutoFocus}
          className="sheet-up fixed inset-x-0 bottom-0 z-50 flex max-h-[85dvh] flex-col rounded-t-[24px] bg-[color:var(--color-surface)] pb-[calc(12px+env(safe-area-inset-bottom))] shadow-[var(--shadow-lg)] focus:outline-none"
        >
          <div className="flex items-center justify-between gap-3 px-5 pb-1 pt-4">
            <Dialog.Title className="m-0 text-[19px] font-medium">{title}</Dialog.Title>
            <Dialog.Close aria-label="Cerrar" className="grid h-10 w-10 cursor-pointer place-items-center rounded-full border border-[color:var(--color-border-strong)] bg-transparent">
              <X aria-hidden className="h-4 w-4" />
            </Dialog.Close>
          </div>
          <div className="overflow-y-auto px-3 pb-2">
            {groups.map((g, i) => (
              <div key={g.label ?? i} className={cn(i > 0 && 'mt-2 border-t border-[color:var(--color-border)] pt-2')}>
                {g.label && <p className="m-0 px-3 pb-1 pt-2 text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[color:var(--color-muted)]">{g.label}</p>}
                <ul className="m-0 list-none p-0">
                  {g.items.map(({ key, e }) => {
                    const Icon = SECTION_ICONS[key];
                    const on = section === key && (!e || e === space?.id);
                    return (
                      <li key={`${key}-${e ?? ''}`}>
                        <Link
                          href={sectionHref(restaurant.slug, key, { e: e ?? (spaces.length > 1 ? undefined : space?.id) })}
                          onClick={onClose}
                          aria-current={on ? 'page' : undefined}
                          className={cn(
                            'flex min-h-12 items-center gap-3 rounded-[var(--radius-sm)] px-3 text-[15.5px]',
                            on ? 'bg-[color:var(--color-accent-soft)] font-semibold text-[color:var(--color-accent-fg)]' : 'text-[color:var(--color-ink)]'
                          )}
                        >
                          <Icon aria-hidden className="h-[19px] w-[19px] flex-shrink-0 text-[color:var(--color-muted)]" />
                          <span className="min-w-0 flex-1 truncate">{sectionMeta(key, kind).label}</span>
                          <Mark errors={marks.errors[key]} pending={marks.pending[key]} />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
