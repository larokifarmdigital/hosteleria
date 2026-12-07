'use client';

import { useLayoutEffect, useRef } from 'react';
import Link from 'next/link';
import { ArrowRight, ExternalLink, Images, Languages, Upload, UtensilsCrossed } from 'lucide-react';
import type { ScheduleDay } from '@hosteleria/api-client';
import { Pill } from '@/components/shared/Pill';
import { CARD, CountUp } from '@/components/shared/Kpi';
import { PendingTaskList } from '@/components/tasks/PendingTaskList';
import { gsap, isCalm } from '@/lib/motion';
import { usePendingTasks, useSiteStatus, useStorageUsage } from '@/lib/query/hooks';
import { cn } from '@/lib/utils';
import { useEditor } from './EditorContext';
import { useEditorStatus } from './EditorTopBar';
import { localKindOf, restaurantSectionOf, sectionHref, sectionMeta, spaceSectionOf, type SectionKey } from './sections';

const CHECKED: SectionKey[] = ['menu', 'cover', 'photos', 'home', 'about', 'groups', 'faq', 'contact', 'hours', 'search', 'legal', 'spaces'];
const DAYS: ScheduleDay['day'][] = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

function Ring({ value }: { value: number }) {
  const ref = useRef<SVGCircleElement>(null);
  const C = 2 * Math.PI * 52;
  useLayoutEffect(() => {
    if (!ref.current || isCalm()) return;
    gsap.fromTo(ref.current, { strokeDashoffset: C }, { strokeDashoffset: C * (1 - value / 100), duration: 1.6, ease: 'expo.out', delay: 0.4 });
  }, [value, C]);
  return (
    <div className="relative h-[118px] w-[118px] flex-shrink-0">
      <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90" aria-hidden>
        <circle cx="60" cy="60" r="52" fill="none" strokeWidth="11" className="stroke-[color:var(--color-well)]" />
        <circle ref={ref} cx="60" cy="60" r="52" fill="none" strokeWidth="11" strokeLinecap="round" className="stroke-[color:var(--color-accent)]" strokeDasharray={C} strokeDashoffset={C * (1 - value / 100)} />
      </svg>
      <span className="absolute inset-0 grid place-content-center text-center text-[30px] font-medium leading-none">
        <CountUp value={value} />
        <small className="mt-1 text-[12px] font-normal text-[color:var(--color-muted)]">de 100</small>
      </span>
    </div>
  );
}

function todayInMadrid(): ScheduleDay['day'] {
  const name = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Madrid', weekday: 'short' }).format(new Date());
  return DAYS[['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(name)] ?? 'Mo';
}

export function OverviewSection() {
  const { restaurant, spaces, localeNames } = useEditor();
  const kind = localKindOf(spaces);
  const { data: tasks = [], isPending: checking } = usePendingTasks(restaurant.slug);
  const { data: site } = useSiteStatus(restaurant.slug);
  const { data: usage } = useStorageUsage(restaurant.slug);
  const { unpublished, otherChanges, web } = useEditorStatus();

  const required = tasks.flatMap(t => (t.type === 'required' ? t.items : []));
  const missing = new Map<SectionKey, number>();
  for (const item of required) {
    const key = item.field === 'spaces' ? 'spaces' : item.field.startsWith('legal.') ? 'legal' : item.space ? spaceSectionOf(item.field) : restaurantSectionOf(item.field);
    missing.set(key, (missing.get(key) ?? 0) + 1);
  }
  const rows = CHECKED.map(key => ({ key, label: sectionMeta(key, kind).label, missing: missing.get(key) ?? 0 }));
  const complete = Math.round((rows.filter(r => !r.missing).length / rows.length) * 100);
  const translations = tasks.filter(t => t.type === 'translations').reduce((n, t) => n + (t.type === 'translations' ? t.count : 0), 0);
  const descriptions = tasks.find(t => t.type === 'image_descriptions');
  const todo = tasks.filter(t => t.type !== 'unpublished');
  const changes = unpublished.length + otherChanges.length;
  const today = todayInMadrid();
  const visibleSpaces = spaces.filter(s => s.visible !== false);
  const webUrl = restaurant.domain ? (/^https?:\/\//.test(restaurant.domain) ? restaurant.domain : `https://${restaurant.domain}`) : null;
  const mb = (bytes: number) => (bytes / 1024 / 1024).toLocaleString('es-ES', { maximumFractionDigits: bytes > 1024 ** 3 ? 1 : 0 });

  return (
    <div className="flex flex-col gap-[18px]">
      <div className="grid grid-cols-1 gap-[18px] xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section data-enter="card" aria-labelledby="ov-parts" className={CARD}>
          <p className="m-0 text-[12px] font-semibold uppercase tracking-[0.06em] text-[color:var(--color-muted)]">Lo completo de tu web</p>
          <p className="m-0 text-[36px] font-medium leading-tight tracking-[-0.02em]">{checking ? '—' : <><CountUp value={complete} /> %</>}</p>
          <h2 id="ov-parts" className="sr-only">Partes de la web</h2>
          <ul className="m-0 mt-3 list-none p-0">
            {rows.map(r => (
              <li key={r.key} className={cn('border-t border-[color:var(--color-border)] first:border-t-0', !checking && !r.missing && 'max-sm:hidden')}>
                <Link href={sectionHref(restaurant.slug, r.key)} className="group flex min-h-12 items-center gap-3 py-2">
                  <span className="min-w-0 flex-1 truncate text-[14.5px] sm:w-[160px] sm:flex-none">{r.label}</span>
                  <span aria-hidden className="hidden h-2.5 flex-1 overflow-hidden rounded-full bg-[color:var(--color-well)] sm:block">
                    <span data-enter="bar" className={cn('block h-full rounded-full', r.missing ? 'bg-[color:var(--color-border-strong)]' : 'bg-[color:var(--color-accent)]')} style={{ width: checking ? '0%' : r.missing ? `${Math.max(15, 100 - r.missing * 25)}%` : '100%' }} />
                  </span>
                  {checking ? <Pill>Comprobando…</Pill> : r.missing ? <Pill variant="warn">Falta {r.missing}</Pill> : <Pill variant="ok">Completo</Pill>}
                  <ArrowRight aria-hidden className="h-4 w-4 flex-shrink-0 text-[color:var(--color-muted)] transition-transform group-hover:translate-x-1" />
                </Link>
              </li>
            ))}
          </ul>
          {!checking && rows.some(r => !r.missing) && <p className="m-0 mt-2 text-[14px] text-[color:var(--color-ok-fg)] sm:hidden">{rows.every(r => !r.missing) ? `Las ${rows.length} partes están completas.` : `${rows.filter(r => !r.missing).length} partes completas.`}</p>}
        </section>

        <section data-enter="card" aria-labelledby="ov-health" className={CARD}>
          <h2 id="ov-health" className="m-0 text-[18px] font-medium">Salud de la web</h2>
          <p className="m-0 text-[13.5px] text-[color:var(--color-muted)]">{restaurant.domain ?? 'Sin dominio'}</p>
          <div className="my-4 flex items-center gap-5">
            <Ring value={checking ? 0 : complete} />
            <ul className="m-0 flex-1 list-none p-0 text-[14px]">
              <li className="flex items-center justify-between gap-2 border-b border-[color:var(--color-border)] py-2">Traducciones{checking ? <Pill>Comprobando…</Pill> : translations ? <Pill variant="warn">Faltan {translations}</Pill> : <Pill variant="ok">Al día</Pill>}</li>
              <li className="flex items-center justify-between gap-2 border-b border-[color:var(--color-border)] py-2">Fotos con descripción{checking ? <Pill>Comprobando…</Pill> : descriptions && descriptions.type === 'image_descriptions' ? <Pill variant="warn">Faltan {descriptions.count}</Pill> : <Pill variant="ok">Al día</Pill>}</li>
              <li className="flex items-center justify-between gap-2 py-2">Datos para publicar{checking ? <Pill>Comprobando…</Pill> : required.length ? <Pill variant="warn">Faltan {required.length}</Pill> : <Pill variant="ok">Completos</Pill>}</li>
            </ul>
          </div>
          <h3 className="m-0 mb-2 text-[12px] font-semibold uppercase tracking-[0.06em] text-[color:var(--color-muted)]">Lo siguiente</h3>
          {checking ? <p className="m-0 text-[14px] text-[color:var(--color-muted)]">Comprobando lo que falta…</p> : todo.length ? <PendingTaskList slug={restaurant.slug} tasks={todo} localeNames={localeNames} /> : <p className="m-0 text-[14px] text-[color:var(--color-muted)]">Nada pendiente: todo está al día.</p>}
        </section>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-[18px] xl:grid-cols-4">
        <div data-enter="card" className={cn(CARD, 'flex min-h-[132px] flex-col gap-1 max-sm:p-4 sm:min-h-[150px]', changes ? 'border-transparent bg-[color:var(--color-accent)] text-[color:var(--color-on-accent)]' : '')}>
          <div className="mb-auto flex items-center justify-between">
            <span aria-hidden className={cn('grid h-9 w-9 place-items-center rounded-full', changes ? 'bg-[color:color-mix(in_srgb,var(--color-on-accent)_16%,transparent)]' : 'bg-[color:var(--color-surface-2)]')}><Upload className="h-[18px] w-[18px]" /></span>
            {changes > 0 && <button type="button" onClick={() => window.dispatchEvent(new Event('open-publish'))} className="inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-full border-0 bg-[color:color-mix(in_srgb,var(--color-on-accent)_16%,transparent)] px-3 text-[13px] font-semibold text-inherit">Publicar <ArrowRight aria-hidden className="h-3.5 w-3.5" /></button>}
          </div>
          <span>Cambios sin publicar</span>
          <span className="text-[30px] font-medium leading-tight"><CountUp value={changes} /></span>
          <span className="text-[13px]">{web === 'never' ? 'La web aún no se ha publicado' : changes ? 'Salen al pulsar «Publicar»' : 'La web está al día'}</span>
        </div>
        <Link data-enter="card" href={sectionHref(restaurant.slug, 'menu')} className={cn(CARD, 'group flex min-h-[132px] min-w-0 flex-col gap-1 max-sm:p-4 sm:min-h-[150px]')}>
          <span aria-hidden className="mb-auto grid h-9 w-9 place-items-center rounded-full bg-[color:var(--color-surface-2)]"><UtensilsCrossed className="h-[18px] w-[18px]" /></span>
          <span>Platos en la carta</span>
          <span className="text-[30px] font-medium leading-tight"><CountUp value={restaurant.dishesCount ?? 0} /></span>
          <span className="text-[13px] text-[color:var(--color-muted)]">Abrir la carta →</span>
        </Link>
        <Link data-enter="card" href={sectionHref(restaurant.slug, 'media')} className={cn(CARD, 'group flex min-h-[132px] min-w-0 flex-col gap-1 max-sm:p-4 sm:min-h-[150px]')}>
          <span aria-hidden className="mb-auto grid h-9 w-9 place-items-center rounded-full bg-[color:var(--color-surface-2)]"><Images className="h-[18px] w-[18px]" /></span>
          <span>Espacio para fotos</span>
          <span className="text-[30px] font-medium leading-tight">{usage ? `${mb(usage.usedBytes)} MB` : '—'}</span>
          <span className="text-[13px] text-[color:var(--color-muted)]">{usage ? `de ${mb(usage.quotaBytes)} MB` : 'Comprobando…'}</span>
        </Link>
        <Link data-enter="card" href={sectionHref(restaurant.slug, 'languages')} className={cn(CARD, 'group flex min-h-[132px] min-w-0 flex-col gap-1 max-sm:p-4 sm:min-h-[150px]')}>
          <span aria-hidden className="mb-auto grid h-9 w-9 place-items-center rounded-full bg-[color:var(--color-surface-2)]"><Languages className="h-[18px] w-[18px]" /></span>
          <span>Idiomas de la web</span>
          <span className="text-[30px] font-medium leading-tight"><CountUp value={restaurant.activeLocales.length} /></span>
          <span className="truncate text-[13px] text-[color:var(--color-muted)]">{restaurant.activeLocales.map(l => localeNames[l as string] ?? l).join(', ')}</span>
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-[18px] lg:grid-cols-2">
        <section data-enter="card" aria-labelledby="ov-today" className={CARD}>
          <h2 id="ov-today" className="m-0 text-[18px] font-medium">Hoy</h2>
          <p className="m-0 text-[13.5px] text-[color:var(--color-muted)]">El horario que enseña la web</p>
          <ul className="m-0 mt-3 list-none p-0">
            {visibleSpaces.map(s => {
              const shifts = s.schedule.find(d => d.day === today)?.shifts ?? [];
              return (
                <li key={s.id} data-enter="row" className="flex items-center gap-3 border-t border-[color:var(--color-border)] py-3 first:border-t-0">
                  <span className={cn('grid h-11 min-w-11 place-items-center rounded-[12px] px-2 text-[14px] font-semibold', shifts.length ? 'bg-[color:var(--color-ok-soft)] text-[color:var(--color-ok-fg)]' : 'bg-[color:var(--color-surface-2)] text-[color:var(--color-muted)]')}>{shifts[0]?.open ?? '—'}</span>
                  <span className="min-w-0 flex-1"><b className="block font-semibold">{s.name}</b><span className="text-[13.5px] text-[color:var(--color-muted)]">{shifts.length ? shifts.map(t => `${t.open}–${t.close}`).join(' · ') : 'Hoy cerrado'}</span></span>
                  <Link href={sectionHref(restaurant.slug, 'hours', { e: s.id })} aria-label={`Cambiar el horario de ${s.name}`} className="inline-flex min-h-11 items-center px-1 text-[13.5px] font-semibold text-[color:var(--color-accent-fg)] underline underline-offset-2">Cambiar</Link>
                </li>
              );
            })}
          </ul>
        </section>
        <section data-enter="card" aria-labelledby="ov-web" className={cn(CARD, 'flex flex-col gap-3')}>
          <h2 id="ov-web" className="m-0 text-[18px] font-medium">En internet</h2>
          <div aria-hidden className="overflow-hidden rounded-[16px] border border-[color:var(--color-border)]">
            <div className="flex items-center gap-1.5 bg-[color:var(--color-surface-2)] px-3 py-2 text-[12px] text-[color:var(--color-muted)]">
              <i className="h-2 w-2 rounded-full bg-[color:var(--color-border-strong)]" /><i className="h-2 w-2 rounded-full bg-[color:var(--color-border-strong)]" /><i className="h-2 w-2 rounded-full bg-[color:var(--color-border-strong)]" />
              <span className="ml-2 truncate">{restaurant.domain ?? 'sin dominio'}</span>
            </div>
            <div className="flex aspect-[16/6] items-end bg-[color:var(--color-secondary)] p-3 font-semibold text-[color:var(--color-on-secondary)]">{restaurant.name}</div>
          </div>
          <ul className="m-0 list-none p-0 text-[14px]">
            <li className="flex items-center justify-between gap-2 border-b border-[color:var(--color-border)] py-2">Publicada<span className="text-[color:var(--color-muted)]">{restaurant.lastPublishedAt ? new Date(restaurant.lastPublishedAt).toLocaleString('es-ES', { dateStyle: 'medium', timeStyle: 'short' }) : 'Nunca'}</span></li>
            <li className="flex items-center justify-between gap-2 py-2">Estado{site?.state === 'updating' ? <Pill variant="warn">Actualizándose</Pill> : web === 'changes' ? <Pill variant="warn">Cambios sin publicar</Pill> : web === 'never' ? <Pill>Sin publicar</Pill> : <Pill variant="ok" dot live>Al día</Pill>}</li>
          </ul>
          {webUrl && <a href={webUrl} target="_blank" rel="noopener" className="mt-auto inline-flex min-h-10 items-center gap-2 self-start rounded-full border border-[color:var(--color-border-strong)] px-4 font-medium transition-colors hover:bg-[color:var(--color-surface-2)]">Ver mi web <ExternalLink aria-hidden className="h-4 w-4" /><span className="sr-only">(se abre en otra pestaña)</span></a>}
        </section>
      </div>
    </div>
  );
}
