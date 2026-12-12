'use client';

import { useEffect, useState } from 'react';
import { Pencil } from 'lucide-react';
import { InfoTip } from '@/components/ui/InfoTip';
import type { FieldErrors } from 'react-hook-form';
import { SpacesSection } from '@/components/restaurant/SpacesSection';
import { Button } from '@/components/shared/Button';
import { EmptyState } from '@/components/shared/EmptyState';
import { EditorSectionTitleProvider, SectionHeadingLevel } from '@/components/shared/Section';
import { UnderlineTabs } from '@/components/ui/UnderlineTabs';
import { Select } from '@/components/ui/inputs';
import { SplitTitle } from '@/components/motion/SplitTitle';
import { Modal } from '@/components/ui/Modal';
import { countErrors } from '@/lib/forms/errors';
import { cn } from '@/lib/utils';
import { DishesPageClient } from '@/app/(app)/dishes/DishesPageClient';
import { MediaPageClient } from '@/app/(app)/media/MediaPageClient';
import { useEditor, useRestaurantDraft, useSpaceDraft } from './EditorContext';
import { HeaderPublish, SaveIndicator, WebIndicator } from './EditorTopBar';
import { LegalSection } from './LegalSection';
import { EventsSection } from '@/components/events/EventsSection';
import { RestaurantSection, UiTextsFold } from './RestaurantSections';
import { GALLERY_TITLES } from '@/app/(app)/restaurants/[slug]/form/model';
import { usePrefetchSpaceMenu, useUpdateSpace } from '@/lib/query/hooks';
import { useQueryClient } from '@tanstack/react-query';
import { qk } from '@/lib/query/keys';
import { api } from '@/lib/api/browser';
import { SECTION_BY_KEY, localKindOf, sectionHref, sectionMeta, restaurantSectionOf, spaceSectionOf, type SectionKey } from './sections';
import { SpaceSection } from './SpaceSections';
import { EditorSidebar, EditorSidebarButton, useEditorPage } from './EditorSidebar';
import { MobileEditorNav } from './MobileEditorNav';
import { SitePreview, SitePreviewProvider, useSitePreview } from './SitePreview';

export function SiteEditor() {
  return (
    <SitePreviewProvider>
      <SiteEditorBody />
    </SitePreviewProvider>
  );
}

function SiteEditorBody() {
  const preview = useSitePreview();
  const { section, restaurant, spaces, space, goTo } = useEditor();
  const kind = localKindOf(spaces);
  const meta = sectionMeta(section, kind);
  const page = useEditorPage();
  const perSpace = SECTION_BY_KEY[section].perSpace && spaces.length > 1;
  const marks = useSectionMarks();
  const { pending, errors } = marks;
  const prefetchMenu = usePrefetchSpaceMenu();
  const qc = useQueryClient();
  // Precarga la carta (lo que más se abre) con el navegador libre.
  useEffect(() => {
    if (!space) return;
    const idle = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 600));
    const id = idle(() => {
      prefetchMenu(space.id, restaurant.slug);
      void qc.prefetchQuery({ queryKey: qk.media.list({ restaurantSlug: restaurant.slug }), queryFn: () => api.media.list({ restaurantSlug: restaurant.slug }) });
    });
    return () => (window.cancelIdleCallback ?? window.clearTimeout)(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [space?.id, restaurant.slug]);
  useEffect(() => {
    document.title = `${page.title === meta.label ? page.title : `${meta.label} · ${page.title}`} · ${restaurant.name} · Hostely`;
  }, [page.title, meta.label, restaurant.name]);

  const pageTabs = page.entry?.tabs;
  const tabs = pageTabs && pageTabs.length > 1 ? pageTabs.map(key => ({
    id: key,
    label: sectionMeta(key, kind).label,
    mark: <Mark errors={errors[key]} pending={pending[key]} />
  })) : null;

  return (
    <>
      <HeaderPublish />
      <div className={cn('grid grid-cols-1 items-start gap-8 lg:grid-cols-[248px_minmax(0,1fr)]', preview.open && 'xl:grid-cols-[248px_minmax(0,1fr)_440px]')}>
      <EditorSidebar marks={marks} />
      <div className="min-w-0 pb-10">
        <header className="mb-6">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            {/* 2+ espacios, móvil: el título es el selector de espacio; el h1 queda sr-only. */}
            <SplitTitle key={page.title} text={page.title} className={cn('page-title m-0 text-[28px] sm:text-[clamp(32px,4vw,44px)] font-medium leading-[1.1] tracking-[-0.025em]', perSpace && 'max-sm:sr-only')} />
            {perSpace && space && <div className="max-sm:hidden"><RenameSpace name={space.name} /></div>}
            {perSpace && space && (
              <div className="min-w-0 flex-1 sm:hidden">
                <Select aria-label="Espacio" value={space.id} onChange={e => goTo(section, { e: e.target.value })}>
                  {spaces.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                </Select>
              </div>
            )}
            <EditorSidebarButton marks={marks} label={meta.label} />
            <InfoTip label={`Qué es: ${meta.label}`} id="section-hint" className="-ml-2 max-sm:ml-auto">{meta.hint}</InfoTip>
          </div>
          <div data-enter="fade" className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1">
            <SaveIndicator />
            <WebIndicator />
          </div>
        </header>

        {tabs && (
          <div className="hidden sm:block lg:hidden">
          <UnderlineTabs
            label={`Partes de ${page.title}`}
            tabs={tabs}
            value={section}
            hrefOf={key => sectionHref(restaurant.slug, key as SectionKey, { e: space?.id })}
            onSelect={key => goTo(key as SectionKey)}
          />
          </div>
        )}

        {perSpace && space?.visible === false && (
          <p role="note" className="m-0 mb-5 max-w-[70ch] rounded-[var(--radius)] bg-[color:var(--color-surface-2)] px-4 py-3 text-[14px] leading-[1.5] text-[color:var(--color-ink-soft)]">
            <strong className="font-semibold text-[color:var(--color-ink)]">Este espacio está oculto:</strong> no sale en tu web. Se conserva todo; puedes volver a mostrarlo en «Negocio › Espacios».
          </p>
        )}

        {(
          <div>
            {/* Siempre un h2: los bloques de dentro van en h3. Si repite el título de la página, solo para lectores de pantalla. */}
            <h2 className={meta.label === page.title ? 'sr-only' : cn('m-0 mb-5 text-[20px] font-medium', tabs && 'sm:max-lg:sr-only')}>{meta.label}</h2>
          </div>
        )}
        {/* La sección ya tiene su h2: los bloques de dentro van un nivel por debajo y no repiten su nombre. */}
        <SectionHeadingLevel value={3}>
          <EditorSectionTitleProvider value={meta.label}>
            <SectionContent section={section} />
          </EditorSectionTitleProvider>
        </SectionHeadingLevel>
      </div>
      <SitePreview />
      </div>
      <MobileEditorNav marks={marks} />
    </>
  );
}

/** Nº de textos sin traducir y de campos con error de cada sección, para marcarlos en el menú. */
function useSectionMarks() {
  const restaurant = useRestaurantDraft();
  const space = useSpaceDraft();
  // Con un solo espacio, su nombre se cambia en «Espacios»; con varios, desde la cabecera de su página (Portada).
  const { spaces } = useEditor();
  const sectionOfSpace = (path: string): SectionKey => {
    const key = spaceSectionOf(path);
    return path.startsWith('name') && spaces.length < 2 ? 'spaces' : key;
  };
  const pending: Partial<Record<SectionKey, number>> = {};
  const errors: Partial<Record<SectionKey, number>> = {};
  const add = (bag: typeof pending, key: SectionKey, n = 1) => { bag[key] = (bag[key] ?? 0) + n; };
  restaurant.translations.gaps.forEach(gap => add(pending, restaurantSectionOf(gap.field.name)));
  space?.translations.gaps.forEach(gap => add(pending, sectionOfSpace(gap.field.name)));
  const countIn = (errs: FieldErrors, sectionOf: (path: string) => SectionKey) =>
    Object.entries(errs).forEach(([key, node]) => add(errors, sectionOf(key), countErrors({ [key]: node } as FieldErrors)));
  countIn(restaurant.form.formState.errors, restaurantSectionOf);
  if (space) countIn(space.form.formState.errors, sectionOfSpace);
  return { pending, errors };
}

/** Cambiar el nombre del espacio abierto: un diálogo pequeño, no una pestaña para un solo campo. */
function RenameSpace({ name }: { name: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" variant="ghost" onClick={() => setOpen(true)} aria-label={`Cambiar el nombre de ${name}`}>
        <Pencil aria-hidden className="h-3.5 w-3.5" />
        <span className="max-sm:hidden">Cambiar nombre</span>
      </Button>
      {open && (
        <Modal open onClose={() => setOpen(false)} title="Nombre del espacio" description="Cómo se llama en el menú y en la web. Se guarda solo y sale al publicar.">
          <SectionHeadingLevel value={3}>
            <SpaceSection show="name" />
          </SectionHeadingLevel>
          <div className="mt-5 flex justify-end">
            <Button variant="primary" onClick={() => setOpen(false)}>Hecho</Button>
          </div>
        </Modal>
      )}
    </>
  );
}

function Mark({ errors, pending }: { errors?: number; pending?: number }) {
  if (errors) {
    return (
      <span className="tabular inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[color:var(--color-danger-soft)] px-1 text-[11px] font-bold text-[color:var(--color-danger)]">
        <span aria-hidden>{errors}</span>
        <span className="sr-only">{errors === 1 ? ', 1 campo por corregir' : `, ${errors} campos por corregir`}</span>
      </span>
    );
  }
  if (pending) {
    // Un punto basta: cuántos textos faltan lo dicen las pestañas de idioma de la sección.
    return (
      <span className="inline-flex flex-shrink-0 items-center">
        <span aria-hidden className="h-[7px] w-[7px] rounded-full bg-[color:var(--color-warn)]" />
        <span className="sr-only">{pending === 1 ? ', falta traducir 1 texto' : `, falta traducir ${pending} textos`}</span>
      </span>
    );
  }
  return null;
}

function SectionContent({ section }: { section: SectionKey }) {
  const { restaurant, spaces, space, goTo } = useEditor();
  const needsSpace = SECTION_BY_KEY[section].perSpace;
  const spaceDraft = useSpaceDraft();
  const updateSpace = useUpdateSpace(restaurant.slug);
  // El espacio abierto se renombra en su borrador: si no, su autoguardado volvería a poner el nombre viejo.
  const renameSpace = async (target: { id: string }, name: string) => {
    if (spaceDraft && target.id === space?.id) {
      spaceDraft.form.setValue('name', name, { shouldDirty: true });
      await spaceDraft.flush();
    } else {
      await updateSpace.mutateAsync({ id: target.id, body: { name } });
    }
  };

  if (needsSpace && !space) {
    return (
      <div className="flex flex-col items-center gap-4">
        <EmptyState title="Aún no hay ningún espacio">La portada, el horario, las fotos y la carta van por espacio: comedor, terraza, barra… Añade el primero.</EmptyState>
        <Button variant="primary" onClick={() => goTo('spaces')}>Ir a Espacios</Button>
      </div>
    );
  }

  switch (section) {
    case 'cover': case 'hours':
      return <SpaceSection show={section} />;
    case 'photos':
      return (
        <div className="flex flex-col gap-8">
          <UiTextsFold title={GALLERY_TITLES} summary="Opcional. Lo que se lee encima de las fotos en la web." />
          <SpaceSection show="photos" />
        </div>
      );
    case 'contact':
      return (
        <div className="flex flex-col gap-8">
          <RestaurantSection show="contact" />
          <RestaurantSection show="admin" />
        </div>
      );
    case 'menu':
      return (
        <div className="flex flex-col gap-8">
          <DishesPageClient key={space!.id} slug={restaurant.slug} spaceId={space!.id} embedded />
        </div>
      );
    case 'media':
      return <MediaPageClient slug={restaurant.slug} embedded />;
    case 'legal':
      return <LegalSection />;
    case 'events':
      return <EventsSection />;
    case 'spaces':
      return (
        <div className="flex flex-col gap-8">
          <SpacesSection restaurant={restaurant} spaces={spaces} onRename={renameSpace} />
        </div>
      );
    default:
      return <RestaurantSection show={section} />;
  }
}
