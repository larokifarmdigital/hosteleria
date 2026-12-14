'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { AlertCircle, Check, ChevronRight, CircleAlert, CircleCheck, CloudUpload, ExternalLink, Loader2, RefreshCw, Undo2, Upload } from 'lucide-react';
import type { PendingTask, SiteChanges } from '@hosteleria/api-client';
import { Button } from '@/components/shared/Button';
import { Modal } from '@/components/ui/Modal';
import { showSuccessToast } from '@/lib/api';
import { PreviewToggle } from './SitePreview';
import { api } from '@/lib/api/browser';
import { useDiscardAll, usePendingTasks, usePublishAll, useRebuildSite, useSiteChanges, useSiteStatus } from '@/lib/query/hooks';
import { toForm as restaurantToForm } from '@/app/(app)/restaurants/[slug]/form/model';
import { toForm as spaceToForm } from './spaceForm';
import { describeTask } from '@/lib/tasks';
import { cn } from '@/lib/utils';
import { PendingTaskList } from '@/components/tasks/PendingTaskList';
import { siteStatusText } from '@/components/site/siteStatusText';
import { useEditor, useFlushAll, useGoToField, useRestaurantDraft, useSpaceDraft } from './EditorContext';
import { spaceSectionOf } from './sections';
import type { SaveStatus } from './useAutosave';

type Unpublished = Extract<PendingTask, { type: 'unpublished' }>;

/** Los dos estados que importan, en palabras de quien edita: ¿está guardado? ¿está en la web? */
/** Lo que sale al publicar además de la ficha y los espacios: carta, legales y espacios. */
function otherChanges(changes: SiteChanges, spaceNames: Map<string, string>): { key: string; label: string }[] {
  const out: { key: string; label: string }[] = [];
  for (const id of changes.menuSpaceIds) {
    out.push({ key: `menu:${id}`, label: spaceNames.size > 1 ? `La carta de «${spaceNames.get(id) ?? 'un espacio'}»` : 'La carta' });
  }
  for (const id of changes.dailyMenuSpaceIds ?? []) {
    out.push({ key: `daily:${id}`, label: spaceNames.size > 1 ? `El menú del día de «${spaceNames.get(id) ?? 'un espacio'}»` : 'El menú del día' });
  }
  if (changes.legal.length > 0) out.push({ key: 'legal', label: 'Los textos legales' });
  if (changes.spaces.order || changes.spaces.isDefault) out.push({ key: 'spaces', label: 'El orden de los espacios' });
  for (const s of changes.spaces.removed) out.push({ key: `removed:${s.id}`, label: `Quitar el espacio «${s.name}»` });
  for (const s of changes.spaces.visibility ?? []) {
    out.push({ key: `visible:${s.id}`, label: s.visible ? `Mostrar el espacio «${s.name}»` : `Ocultar el espacio «${s.name}»` });
  }
  return out;
}

export function useEditorStatus() {
  const { restaurant, spaces } = useEditor();
  const spaceNames = new Map(spaces.map(s => [s.id, s.name]));
  const restaurantDraft = useRestaurantDraft();
  const spaceDraft = useSpaceDraft();
  const { data: tasks } = usePendingTasks(restaurant.slug);
  // Carta, legales y espacios no tienen borrador propio: lo que cambió desde el último «Publicar».
  const { data: changes } = useSiteChanges(restaurant.slug);

  const drafts: { which: 'restaurant' | 'space'; status: SaveStatus }[] = [
    { which: 'restaurant', status: restaurantDraft.status },
    ...(spaceDraft ? [{ which: 'space' as const, status: spaceDraft.status }] : [])
  ];
  const saving = drafts.some(d => d.status.state === 'saving');
  const failed = drafts.find(d => d.status.state === 'error');
  const invalid = drafts.find(d => d.status.state === 'invalid');
  const saved = drafts.some(d => d.status.state === 'saved');

  const unpublished = (tasks ?? []).filter((t): t is Unpublished => t.type === 'unpublished');
  const neverPublished = !restaurant.publishedSnapshot && !restaurant.lastPublishedAt;
  const other = changes ? otherChanges(changes, spaceNames) : [];
  const web: 'loading' | 'up_to_date' | 'changes' | 'never' =
    // Los cambios de carta y legales llegan aparte: no retrasan el botón.
    !tasks ? 'loading' : neverPublished ? 'never' : unpublished.length > 0 || other.length > 0 ? 'changes' : 'up_to_date';

  return { saving, failed, invalid, saved, unpublished, otherChanges: other, tasks: tasks ?? [], web };
}

export function HeaderPublish() {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => { setSlot(document.getElementById('header-editor-slot')); }, []);
  if (!slot) return null;
  return createPortal(<><PreviewToggle /><MainAction inHeader /></>, slot);
}

export function SaveIndicator() {
  const { saving, failed, invalid, saved } = useEditorStatus();
  const restaurantDraft = useRestaurantDraft();
  const spaceDraft = useSpaceDraft();
  const goToField = useGoToField();
  const base = 'inline-flex min-h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium';

  let content: React.ReactNode;
  if (saving) {
    content = <span className={cn(base, 'bg-[color:var(--color-surface-2)] text-[color:var(--color-muted)]')}><Loader2 aria-hidden className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" />Guardando…</span>;
  } else if (failed) {
    content = (
      <span className={cn(base, 'bg-[color:var(--color-danger-soft)] text-[color:var(--color-danger)]')}>
        <AlertCircle aria-hidden className="h-3.5 w-3.5" />
        No se ha podido guardar.
        <button
          type="button"
          className="min-h-7 cursor-pointer border-0 bg-transparent p-0 font-semibold text-[color:var(--color-danger)] underline underline-offset-2"
          onClick={() => void (failed.which === 'restaurant' ? restaurantDraft.flush() : spaceDraft?.flush())}
        >
          Reintentar
        </button>
      </span>
    );
  } else if (invalid && invalid.status.state === 'invalid') {
    const status = invalid.status;
    content = (
      <span className={cn(base, 'h-auto flex-wrap bg-[color:var(--color-danger-soft)] py-1 text-[color:var(--color-danger)]')}>
        <AlertCircle aria-hidden className="h-3.5 w-3.5" />
        Sin guardar: {status.message ?? 'hay un campo por corregir'}.
        {status.path && (
          <button
            type="button"
            className="min-h-7 cursor-pointer border-0 bg-transparent p-0 font-semibold text-[color:var(--color-danger)] underline underline-offset-2"
            onClick={() => goToField(invalid.which, status.path!)}
          >
            Ir al campo
          </button>
        )}
      </span>
    );
  } else {
    content = <span className={cn(base, 'bg-[color:var(--color-ok-soft)] text-[color:var(--color-ok-fg)]')}><Check aria-hidden className="h-3.5 w-3.5" />{saved ? 'Cambios guardados' : 'Todo guardado'}</span>;
  }
  return <span role="status" aria-live="polite">{content}</span>;
}

const OPEN_PUBLISH = 'open-publish';

export function WebIndicator() {
  const { restaurant } = useEditor();
  const { web, tasks, unpublished, otherChanges } = useEditorStatus();
  const { data: site } = useSiteStatus(restaurant.slug);
  const base = 'inline-flex min-h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium';
  if (web === 'loading') return <span className={cn(base, 'bg-[color:var(--color-surface-2)] text-[color:var(--color-muted)]')}>Comprobando la web…</span>;

  const count = unpublished.length + otherChanges.length;
  const todo = tasks.filter(t => t.type !== 'unpublished').length;
  const [tone, text] =
    web === 'never' ? ['neutral', 'Web sin publicar']
      : web === 'changes' ? ['warn', count === 1 ? '1 cambio sin publicar' : `${count} cambios sin publicar`]
        : site?.state === 'updating' ? ['busy', 'Actualizando la web…']
          : ['ok', 'Web al día'];
  const colors = {
    neutral: 'bg-[color:var(--color-surface-2)] text-[color:var(--color-ink-soft)]',
    warn: 'bg-[color:var(--color-warn-soft)] text-[color:var(--color-warn-fg)]',
    busy: 'bg-[color:var(--color-accent-soft)] text-[color:var(--color-accent-fg)]',
    ok: 'bg-[color:var(--color-ok-soft)] text-[color:var(--color-ok-fg)]'
  }[tone];

  return (
    <button
      type="button"
      aria-haspopup="dialog"
      onClick={() => window.dispatchEvent(new Event(OPEN_PUBLISH))}
      className={cn(base, colors, 'cursor-pointer border-0 transition-[filter] hover:brightness-95')}
    >
      <span aria-hidden className="h-2 w-2 flex-shrink-0 rounded-full bg-current" />
      {text}
      {todo > 0 && <span className="opacity-80">· {todo === 1 ? 'falta 1 cosa' : `faltan ${todo}`}</span>}
      <ChevronRight aria-hidden className="h-3.5 w-3.5 opacity-70" />
      <span className="sr-only">(ver el detalle y publicar)</span>
    </button>
  );
}

function MainAction({ inHeader = false }: { inHeader?: boolean }) {
  const { web, saving, unpublished, otherChanges } = useEditorStatus();
  const [open, setOpen] = useState(false);
  const flushAll = useFlushAll();
  const [preparing, setPreparing] = useState(false);
  const count = unpublished.length + otherChanges.length;
  const start = async () => {
    // Primero se guarda lo que esté a medias: se publica lo que se ve.
    setPreparing(true);
    try { await flushAll(); setOpen(true); } finally { setPreparing(false); }
  };
  useEffect(() => {
    if (!inHeader) return;
    const onOpen = () => { void start(); };
    window.addEventListener(OPEN_PUBLISH, onOpen);
    return () => window.removeEventListener(OPEN_PUBLISH, onOpen);
  });

  const dialog = open && <PublishDialog onClose={() => setOpen(false)} />;
  // Con la web al día no hay nada que publicar (está «Ver mi web»); el panel se abre desde la pastilla.
  if (web === 'loading' || web === 'up_to_date') return dialog || null;

  return (
    <>
      <Button variant="primary" disabled={preparing || saving} onClick={() => void start()} className={inHeader ? 'pr-2 max-md:min-h-10 max-md:pl-3' : undefined}>
        {inHeader && <Upload aria-hidden className="h-4 w-4 md:hidden" />}
        <span className={inHeader ? 'max-md:sr-only' : undefined}>{preparing ? 'Guardando…' : web === 'never' ? 'Publicar la web' : inHeader ? 'Publicar' : 'Publicar cambios'}</span>
        {inHeader && count > 0 && !preparing && (
          <span className="tabular grid h-6 min-w-6 place-items-center rounded-full bg-[color:var(--color-on-accent)] px-1.5 text-[12px] font-bold text-[color:var(--color-accent)]">
            <span aria-hidden>{count}</span><span className="sr-only">{count === 1 ? ', 1 cambio' : `, ${count} cambios`}</span>
          </span>
        )}
      </Button>
      {dialog}
    </>
  );
}

const TONE = {
  ok: { ring: 'bg-[color:var(--color-ok-soft)] text-[color:var(--color-ok-fg)]', Icon: CircleCheck },
  warn: { ring: 'bg-[color:var(--color-warn-soft)] text-[color:var(--color-warn-fg)]', Icon: CloudUpload },
  stop: { ring: 'bg-[color:var(--color-danger-soft)] text-[color:var(--color-danger)]', Icon: CircleAlert },
  busy: { ring: 'bg-[color:var(--color-accent-soft)] text-[color:var(--color-accent-fg)]', Icon: RefreshCw }
} as const;

function PublishDialog({ onClose }: { onClose: () => void }) {
  const { restaurant, localeNames, space } = useEditor();
  const { failed, invalid, unpublished, otherChanges, tasks, web } = useEditorStatus();
  const { data: site } = useSiteStatus(restaurant.slug);
  const publish = usePublishAll(restaurant.slug);
  const discardAll = useDiscardAll(restaurant.slug);
  const rebuild = useRebuildSite(restaurant.slug);
  const restaurantDraft = useRestaurantDraft();
  const spaceDraft = useSpaceDraft();
  const { locales } = useEditor();
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const firstTime = web === 'never';
  // Publicar exige traducciones completas y fotos con descripción en todos los idiomas.
  const untranslated = tasks
    .filter(t => t.type === 'translations' || t.type === 'image_descriptions')
    .map(t => describeTask(t, restaurant.slug, localeNames));
  const required = tasks.flatMap(t => (t.type === 'required' ? t.items : []));
  // Avisos que no frenan la publicación (p. ej. un espacio sin horario).
  const advice = tasks.filter(t => !['unpublished', 'required', 'translations', 'image_descriptions'].includes(t.type));
  const goToField = useGoToField();
  const { defaultLocale, goTo } = useEditor();
  const missingTranslations = untranslated.length > 0;
  const blocked = required.length > 0 || missingTranslations;
  const notSaved = !!failed || !!invalid;
  const items = [
    ...unpublished.map(t => ({
      key: t.target.kind === 'space' ? t.target.spaceId : 'ficha',
      label: t.target.kind === 'space' ? `El espacio «${t.target.spaceName}»` : 'Los datos y textos del restaurante',
      never: t.neverPublished
    })),
    ...otherChanges.map(c => ({ ...c, never: false }))
  ];
  const hasChanges = items.length > 0 || firstTime;
  const siteText = site ? siteStatusText(site) : null;
  const canRetry = !!site?.canRebuild && (site.state === 'outdated' || site.state === 'unknown');

  const onDiscard = () => discardAll.mutateAsync().then(async r => {
    // Los formularios abiertos vuelven también a lo publicado.
    restaurantDraft.form.reset(restaurantToForm(r));
    if (spaceDraft && space) spaceDraft.form.reset(spaceToForm(await api.spaces.get(restaurant.slug, space.id), locales));
    onClose();
    showSuccessToast('Has vuelto a lo publicado');
  }, () => {});

  if (confirmDiscard) {
    return (
      <Modal open onClose={onClose} title="¿Descartar todos los cambios?">
        <p className="m-0 text-[14px] leading-[1.55]">Todo vuelve a como se ve ahora en tu web: {items.map(i => i.label.toLowerCase()).join(', ')}.</p>
        <p className="m-0 mt-2 text-[14px] leading-[1.55]">No se puede deshacer. Un espacio que hayas borrado no vuelve.</p>
        <div className="mt-5 flex flex-wrap justify-end gap-2.5">
          <Button onClick={() => setConfirmDiscard(false)}>Volver</Button>
          <Button variant="primary" disabled={discardAll.isPending} onClick={onDiscard}>{discardAll.isPending ? 'Descartando…' : 'Sí, descartar todo'}</Button>
        </div>
      </Modal>
    );
  }

  const head: { tone: keyof typeof TONE; title: string; detail?: string } =
    notSaved ? { tone: 'stop', title: 'Hay un cambio sin guardar', detail: 'Corrígelo (está marcado en rojo) y vuelve a intentarlo.' }
      : blocked && hasChanges ? { tone: 'stop', title: 'Falta algo para publicar', detail: 'Complétalo y podrás publicar. Cada aviso lleva a su sitio.' }
        : hasChanges ? { tone: 'warn', title: firstTime ? 'Tu web aún no está publicada' : items.length === 1 ? '1 cambio sin publicar' : `${items.length} cambios sin publicar`, detail: 'Solo se ven en tu web después de publicar.' }
          : site?.state === 'updating' ? { tone: 'busy', title: 'La web se está actualizando', detail: siteText?.detail }
            : { tone: siteText?.tone === 'warn' ? 'warn' : 'ok', title: siteText?.tone === 'warn' ? siteText.title : 'Tu web está al día', detail: siteText?.detail };
  const { ring, Icon } = TONE[head.tone];

  const block = (title: string, children: React.ReactNode) => (
    <section className="mt-5">
      <h3 className="m-0 mb-2 text-[12px] font-semibold uppercase tracking-[0.06em] text-[color:var(--color-muted)]">{title}</h3>
      {children}
    </section>
  );
  const row = 'flex min-h-12 items-center gap-3 border-b border-[color:var(--color-border)] py-2 last:border-b-0';
  const goButton = (label: string, onGo: () => void) => (
    <Button size="sm" variant="ghost" aria-label={`Ir: ${label}`} onClick={() => { onClose(); onGo(); }} className="ml-auto flex-shrink-0">
      Ir<ChevronRight aria-hidden className="h-4 w-4" />
    </Button>
  );

  return (
    <Modal open onClose={onClose} title="Publicar">
      <div className="flex items-start gap-3.5 rounded-[var(--radius)] bg-[color:var(--color-surface-2)] p-4">
        <span aria-hidden className={cn('grid h-11 w-11 flex-shrink-0 place-items-center rounded-full', ring)}><Icon className="h-[22px] w-[22px]" /></span>
        <div className="min-w-0 flex-1">
          <p className="m-0 text-[16px] font-semibold leading-[1.3]">{head.title}</p>
          {head.detail && <p className="m-0 mt-0.5 text-[13.5px] leading-[1.5] text-[color:var(--color-muted)]">{head.detail}</p>}
          {(site?.siteUrl || canRetry) && (
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
              {site?.siteUrl && (
                <a href={site.siteUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-9 items-center gap-1.5 text-[13.5px] font-semibold text-[color:var(--color-accent-fg)] underline underline-offset-2">
                  Ver mi web<ExternalLink aria-hidden className="h-3.5 w-3.5" /><span className="sr-only">(se abre en otra pestaña)</span>
                </a>
              )}
              {canRetry && !hasChanges && (
                <Button size="sm" variant="ghost" disabled={rebuild.isPending} onClick={() => rebuild.mutateAsync().then(() => showSuccessToast('Actualización pedida', 'La web tardará uno o dos minutos.'), () => {})}>
                  <RefreshCw aria-hidden className="h-4 w-4" />{rebuild.isPending ? 'Pidiendo…' : 'Actualizar ahora'}
                </Button>
              )}
            </div>
          )}
        </div>
      </div>

      {!notSaved && required.length > 0 && block('Obligatorio para publicar', (
        <ul className="m-0 list-none p-0">
          {required.map(item => (
            <li key={`${item.space?.id ?? 'ficha'}:${item.field}`} className={row}>
              <span aria-hidden className="h-2 w-2 flex-shrink-0 rounded-full bg-[color:var(--color-danger)]" />
              <span className="min-w-0 text-[14px] font-medium">{item.label}{item.space && <span className="text-[color:var(--color-muted)]"> · {item.space.name}</span>}</span>
              {goButton(item.label, () => {
                const path = isTextField(item.field) ? `${item.field}.${defaultLocale}` : item.field;
                if (item.field === 'spaces') goTo('spaces');
                else if (item.field.startsWith('legal.')) goTo('legal', { p: item.field.slice('legal.'.length) });
                else if (!item.space) goToField('restaurant', path);
                else if (item.space.id === space?.id) goToField('space', path);
                else goTo(spaceSectionOf(item.field), { e: item.space.id });
              })}
            </li>
          ))}
        </ul>
      ))}

      {!notSaved && missingTranslations && block('Falta traducir o describir', (
        <ul className="m-0 list-none p-0">
          {untranslated.map(b => (
            <li key={b.id} className={row}>
              <span aria-hidden className="h-2 w-2 flex-shrink-0 rounded-full bg-[color:var(--color-danger)]" />
              <span className="min-w-0">
                <span className="block text-[14px] font-medium">{b.text}</span>
                {b.detail && <span className="block text-[12.5px] text-[color:var(--color-muted)]">{b.detail}</span>}
              </span>
              <Link href={b.href} onClick={onClose} aria-label={`Ir: ${b.text}`} className="ml-auto inline-flex min-h-9 flex-shrink-0 items-center gap-1 rounded-full px-3 text-[13.5px] font-semibold text-[color:var(--color-accent-fg)] hover:bg-[color:var(--color-surface-2)]">
                Ir<ChevronRight aria-hidden className="h-4 w-4" />
              </Link>
            </li>
          ))}
        </ul>
      ))}

      {!notSaved && items.length > 0 && block('Se publicará', (
        <ul className="m-0 list-none p-0">
          {items.map(item => (
            <li key={item.key} className={row}>
              <span aria-hidden className="h-2 w-2 flex-shrink-0 rounded-full bg-[color:var(--color-warn)]" />
              <span className="min-w-0 text-[14px]">{item.label}</span>
              {item.never && <span className="ml-auto flex-shrink-0 rounded-full bg-[color:var(--color-accent-soft)] px-2 py-0.5 text-[12px] font-semibold text-[color:var(--color-accent-fg)]">Primera vez</span>}
            </li>
          ))}
        </ul>
      ))}

      {!notSaved && advice.length > 0 && block('Para mejorar (no impide publicar)', (
        <div onClickCapture={e => { if ((e.target as HTMLElement).closest('a[href^="/"]')) onClose(); }}>
          <PendingTaskList slug={restaurant.slug} tasks={advice} localeNames={localeNames} />
        </div>
      ))}

      <div className="mt-6 flex flex-wrap items-center justify-end gap-2.5 max-sm:flex-col-reverse max-sm:items-stretch">
        {!firstTime && !notSaved && items.length > 0 && (
          <Button variant="ghost" className="text-[color:var(--color-danger)] sm:mr-auto" onClick={() => setConfirmDiscard(true)}>
            <Undo2 aria-hidden className="h-4 w-4" />Descartar cambios
          </Button>
        )}
        <Button onClick={onClose}>{hasChanges && !blocked && !notSaved ? 'Ahora no' : 'Cerrar'}</Button>
        {hasChanges && !notSaved && !blocked && (
          <Button
            variant="primary"
            disabled={publish.isPending}
            onClick={() => publish.mutateAsync().then(() => {
              onClose();
              showSuccessToast('Publicado', 'La web se actualizará en un par de minutos.');
            }, () => {})}
          >
            <CloudUpload aria-hidden className="h-4 w-4" />
            {publish.isPending ? 'Publicando…' : firstTime ? 'Publicar la web' : 'Publicar'}
          </Button>
        )}
      </div>
    </Modal>
  );
}

const NOT_TEXT = /^(contact|address|mapUrl|business|branding|gallery|spaces|legal)\b|imageAssetIds?$|ctaHref$|^(homeBlocks|faq\.items|groups\.(features|highlights))$/;

function isTextField(field: string): boolean {
  return !NOT_TEXT.test(field);
}
