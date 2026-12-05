'use client';

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Plus, Search } from 'lucide-react';
import type { MediaAsset, MenuPart, SiteChanges } from '@hosteleria/api-client';
import { CategoryDialog } from '@/components/menu/CategoryDialog';
import { DishSheet } from '@/components/menu/DishSheet';
import { InlineSheetContext } from '@/components/menu/ItemSheetShell';
import { MenuDesk } from '@/components/menu/MenuDesk';
import { PartDialog, type BuiltInPart } from '@/components/menu/PartDialog';
import { MenuList, type MenuRow, type RemovedMenuRow } from '@/components/menu/MenuList';
import { WineSheet } from '@/components/menu/WineSheet';
import { categoryLabel, type MenuCategory, type MenuKind, type MenuScope } from '@/components/menu/types';
import { Button } from '@/components/shared/Button';
import { EmptyState } from '@/components/shared/EmptyState';
import { PageHeader } from '@/components/shared/PageHeader';
import { QueryBoundary } from '@/components/shared/QueryBoundary';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Field } from '@/components/ui/Field';
import { Select, TextInput } from '@/components/ui/inputs';
import { RowMenu } from '@/components/ui/Sortable';
import { showSuccessToast } from '@/lib/api';
import { useClipIndicator } from '@/lib/motion';
import { formatPrice } from '@/lib/forms/price';
import { missingLocales } from '@/lib/forms/translations';
import {
  useDeleteDishCategory, useDeleteWineCategory, useDishCategories, useDishes, useLanguages, useMediaList, useMenuParts, useRemoveMenuPart,
  useReorderMenu, useReorderMenuParts, useRestaurants, useRestorePublishedRow, useSetDishActive, useSetWineActive, useSiteChanges, useSpaces,
  useWineCategories, useWines
} from '@/lib/query/hooks';

type Visibility = 'all' | 'visible' | 'hidden' | 'missing';
type Editing = { type: 'item'; id: string | null; categoryId?: string } | { type: 'category'; category: MenuCategory | null } | null;

const normalize = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const priceText = (price: number | null) => (price !== null ? formatPrice(price) : 'Sin precio');
const winePrice = (glass: number | null, bottle: number | null) =>
  [glass !== null ? `${formatPrice(glass)} copa` : null, bottle !== null ? `${formatPrice(bottle)} botella` : null].filter(Boolean).join(' · ') || 'Sin precio';

const KINDS: Record<MenuKind, { title: string; anchor: string; param: string; noun: string; plural: string; example: string; offer: string }> = {
  dishes: { title: 'Platos', anchor: 'carta-platos', param: 'platos', noun: 'plato', plural: 'platos', example: '«Entrantes»', offer: '' },
  wines: { title: 'Vinos', anchor: 'carta-vinos', param: 'vinos', noun: 'vino', plural: 'vinos', example: '«Tintos»', offer: 'Añadir una carta de vinos' },
  drinks: { title: 'Bebidas', anchor: 'carta-bebidas', param: 'bebidas', noun: 'bebida', plural: 'bebidas', example: '«Cafés»', offer: 'Añadir una carta de bebidas' },
  custom: { title: '', anchor: 'carta-parte', param: '', noun: 'elemento', plural: 'elementos', example: '«Caseros»', offer: '' }
};
const KIND_ORDER: BuiltInPart[] = ['dishes', 'wines', 'drinks'];

interface Tab {
  key: string;
  kind: MenuKind;
  part?: MenuPart;
  title: string;
  count: number;
  param: string | null;
}

interface Props {
  /** Dentro del editor de la web: restaurante y espacio fijos, sin cabecera ni selectores. */
  slug?: string;
  spaceId?: string;
  embedded?: boolean;
}

export function DishesPageClient({ slug: fixedSlug, spaceId: fixedSpaceId, embedded = false }: Props = {}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const restaurantsQuery = useRestaurants();
  const restaurants = restaurantsQuery.data ?? [];
  const restaurant = restaurants.find(r => r.slug === (fixedSlug ?? params.get('r'))) ?? (fixedSlug ? undefined : restaurants[0]);
  const slug = restaurant?.slug ?? '';

  const spacesQuery = useSpaces(slug);
  const spaces = spacesQuery.data ?? [];
  const space = spaces.find(s => s.id === (fixedSpaceId ?? params.get('e'))) ?? spaces.find(s => s.isDefault) ?? spaces[0];
  const spaceId = space?.id ?? '';

  const { data: languages = [] } = useLanguages();
  // Solo para las miniaturas de la lista: si falla, la carta se ve igual sin ellas.
  const { data: media } = useMediaList({ restaurantSlug: slug });
  // Lo que ha cambiado desde el último «Publicar»: marcas «Sin publicar» y lo que se quitará.
  const { data: changes } = useSiteChanges(slug);
  const dishesQuery = useDishes({ restaurantSlug: slug });
  const drinksQuery = useDishes({ restaurantSlug: slug, kind: 'drink' });
  const winesQuery = useWines({ restaurantSlug: slug });
  const customQuery = useDishes({ restaurantSlug: slug, kind: 'custom' });
  const dishCategoriesQuery = useDishCategories(spaceId || undefined);
  const drinkCategoriesQuery = useDishCategories(spaceId || undefined, 'drink');
  const customCategoriesQuery = useDishCategories(spaceId || undefined, 'custom');
  const wineCategoriesQuery = useWineCategories(spaceId || undefined);
  const partsQuery = useMenuParts(spaceId || undefined);
  const removePart = useRemoveMenuPart();
  const reorderParts = useReorderMenuParts();

  const [search, setSearch] = useState('');
  // Desde «Pendiente» se llega con la lista ya filtrada por lo que falta traducir.
  const [visibility, setVisibility] = useState<Visibility>(() => (params.get('ver') === 'sin-traducir' ? 'missing' : 'all'));
  const [offered, setOffered] = useState<Partial<Record<BuiltInPart, boolean>>>({});
  const [partDialog, setPartDialog] = useState<{ part?: MenuPart } | null>(null);
  const [removing, setRemoving] = useState<Tab | null>(null);
  // Resultados de cada parte con un filtro activo, para decir cuántos hay en total.
  const [found, setFound] = useState<Record<string, number>>({});
  const onFound = useCallback((key: string, n: number) => setFound(prev => (prev[key] === n ? prev : { ...prev, [key]: n })), []);

  const locales = (restaurant?.activeLocales ?? []) as string[];
  const defaultLocale = (restaurant?.defaultLocale ?? 'es') as string;
  const localeNames = useMemo(() => Object.fromEntries(languages.map(l => [l.code as string, l.name])), [languages]);
  const scope: MenuScope = { restaurantSlug: slug, spaceId, locales, defaultLocale, localeNames };

  // Cada parte sale solo si el espacio la usa (o se acaba de pedir): no todas las webs las enseñan todas.
  const tipo = params.get('tipo');
  const inSpace = <T extends { spaceId: string }>(list?: T[]) => (list ?? []).filter(x => x.spaceId === spaceId).length;
  const counts: Record<BuiltInPart, number> = {
    dishes: inSpace(dishesQuery.data),
    wines: inSpace(winesQuery.data),
    drinks: inSpace(drinksQuery.data)
  };
  const categoriesIn: Record<BuiltInPart, number> = {
    dishes: (dishCategoriesQuery.data ?? []).length,
    wines: (wineCategoriesQuery.data ?? []).length,
    drinks: (drinkCategoriesQuery.data ?? []).length
  };
  const parts = useMemo(() => [...(partsQuery.data ?? [])].sort((a, b) => a.order - b.order), [partsQuery.data]);
  const partOfCategory = new Map((customCategoriesQuery.data ?? []).map(c => [c.id, c.partId]));
  const customCount = (partId: string) => (customQuery.data ?? []).filter(d => d.spaceId === spaceId && partOfCategory.get(d.categoryId) === partId).length;
  const builtInUsed = (k: BuiltInPart) => !!offered[k] || tipo === (k === 'dishes' ? 'platos' : KINDS[k].param) || counts[k] > 0 || categoriesIn[k] > 0;
  const builtIns = KIND_ORDER.filter(builtInUsed);
  if (builtIns.length === 0 && parts.length === 0) builtIns.push('dishes');
  const tabs: Tab[] = [
    ...builtIns.map(k => ({ key: k, kind: k, title: KINDS[k].title, count: counts[k], param: k === 'dishes' ? null : KINDS[k].param })),
    ...parts.map(p => ({ key: `p-${p.id}`, kind: 'custom' as const, part: p, title: p.name[defaultLocale] ?? Object.values(p.name).find(Boolean) ?? 'Sin nombre', count: customCount(p.id), param: `p-${p.id}` }))
  ];
  const missingKinds = KIND_ORDER.filter(k => !builtIns.includes(k));
  const active: Tab = tabs.find(t => t.param === tipo) ?? tabs.find(t => t.param === null) ?? tabs[0];
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const partTabs = useRef<HTMLDivElement>(null);

  const setParam = (next: Record<string, string | null>) => {
    const q = new URLSearchParams(params.toString());
    Object.entries(next).forEach(([k, v]) => (v === null ? q.delete(k) : q.set(k, v)));
    const qs = q.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  const filtering = search.trim() !== '' || visibility !== 'all';
  useClipIndicator(partTabs, '[aria-selected="true"]', `${active.key}:${filtering}:${spaceId}`, { clone: false, round: 2, className: 'clip-line', line: true });
  const selectTab = (tab: Tab, focus = false) => {
    setParam({ tipo: tab.param, cat: null });
    if (focus) tabRefs.current[tab.key]?.focus();
  };
  const onTabKey = (e: React.KeyboardEvent, index: number) => {
    const to = e.key === 'ArrowRight' ? index + 1 : e.key === 'ArrowLeft' ? index - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : null;
    if (to === null) return;
    e.preventDefault();
    selectTab(tabs[(to + tabs.length) % tabs.length], true);
  };
  const moveActivePart = (step: -1 | 1) => {
    if (!active.part) return;
    const ids = parts.map(p => p.id);
    const from = ids.indexOf(active.part.id);
    ids.splice(from + step, 0, ids.splice(from, 1)[0]);
    reorderParts.mutate(ids);
  };
  const removalSize = (tab: Tab) => {
    if (tab.part) return { categories: (customCategoriesQuery.data ?? []).filter(c => c.partId === tab.part!.id).length, items: tab.count };
    return { categories: categoriesIn[tab.kind as BuiltInPart], items: tab.count };
  };
  const confirmRemove = () => {
    if (!removing) return;
    const target = removing.part
      ? { partId: removing.part.id }
      : { spaceId, kind: removing.kind === 'wines' ? 'wine' as const : removing.kind === 'drinks' ? 'drink' as const : 'dish' as const };
    removePart.mutateAsync(target).then(() => {
      showSuccessToast(`«${removing.title}» quitada de la carta`);
      setParam({ tipo: null, cat: null });
      if (!removing.part) setOffered(o => ({ ...o, [removing.kind]: false }));
      setRemoving(null);
    }, () => {});
  };

  return (
    <>
      {!embedded && (
        <PageHeader title="Carta">
          Los platos, vinos y bebidas de cada espacio, agrupados por categoría.{' '}
          Los cambios se guardan solos y <strong className="font-semibold text-[color:var(--color-ink)]">salen en tu web al pulsar «Publicar cambios»</strong>.
        </PageHeader>
      )}

      <QueryBoundary queries={[restaurantsQuery, spacesQuery]} skeleton="menu">
        {!restaurant ? (
          <EmptyState title="Todavía no tienes ningún restaurante asignado">Pide a un administrador que te dé acceso al tuyo.</EmptyState>
        ) : (
          <>
            {!embedded && (restaurants.length > 1 || spaces.length > 1) && (
              <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:max-w-[640px]">
                {restaurants.length > 1 && (
                  <Field id="carta-restaurante" label="Restaurante">
                    {control => (
                      <Select {...control} value={slug} onChange={e => setParam({ r: e.target.value, e: null })}>
                        {restaurants.map(r => <option key={r.id} value={r.slug}>{r.name}</option>)}
                      </Select>
                    )}
                  </Field>
                )}
                {spaces.length > 1 && (
                  <Field id="carta-espacio" label="Espacio">
                    {control => (
                      <Select {...control} value={spaceId} onChange={e => setParam({ e: e.target.value })}>
                        {spaces.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                      </Select>
                    )}
                  </Field>
                )}
              </div>
            )}

            {!space ? (
              <EmptyState title={`${restaurant.name} aún no tiene espacios`}>
                La carta se organiza por espacio. Cuando exista uno, podrás añadir aquí sus platos y vinos.
              </EmptyState>
            ) : (
              <>
                <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="relative w-full sm:w-auto sm:min-w-[220px] sm:max-w-[320px] sm:flex-1">
                    <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[color:var(--color-muted)]" />
                    <TextInput id="carta-buscar" type="search" autoComplete="off" aria-label="Buscar en la carta" placeholder="Buscar en la carta" className="pl-9" value={search} onChange={e => setSearch(e.target.value)} />
                  </div>
                  <Select id="carta-mostrar" aria-label="Mostrar" className="w-auto min-w-[150px]" value={visibility} onChange={e => setVisibility(e.target.value as Visibility)}>
                    <option value="all">Todos</option>
                    <option value="visible">Solo visibles</option>
                    <option value="hidden">Solo ocultos</option>
                    {locales.length > 1 && <option value="missing">Falta traducción</option>}
                  </Select>
                </div>

                <p role="status" className={filtering ? 'mb-0 mt-3 text-[13.5px] text-[color:var(--color-muted)]' : 'sr-only'}>
                  {filtering ? (() => { const n = tabs.reduce((sum, t) => sum + (found[t.key] ?? 0), 0); return `${n === 1 ? '1 resultado' : `${n} resultados`} en toda la carta`; })() : ''}
                </p>
                </div>

                {filtering ? (
                  <div className="flex flex-col gap-12">
                    {tabs.map(tab => (
                      <MenuKindSection
                        key={`${tab.key}:${spaceId}`}
                        tab={tab}
                        scope={scope}
                        search={search}
                        visibility={visibility}
                        filtering
                        media={media}
                        changes={changes}
                        embedded={embedded}
                        onFound={onFound}
                      />
                    ))}
                  </div>
                ) : (
                  <div>
                    <div className="mb-5 flex flex-wrap items-end gap-x-4 gap-y-2 border-b border-[color:var(--color-border)]">
                      <div ref={partTabs} role="tablist" aria-label="Partes de la carta" className="flex max-w-full flex-wrap gap-1">
                        {tabs.map((tab, index) => (
                          <button
                            key={tab.key}
                            ref={el => { tabRefs.current[tab.key] = el; }}
                            type="button"
                            role="tab"
                            id={`${anchorOf(tab)}-tab`}
                            aria-selected={tab.key === active.key}
                            aria-controls={anchorOf(tab)}
                            tabIndex={tab.key === active.key ? 0 : -1}
                            onClick={() => selectTab(tab)}
                            onKeyDown={e => onTabKey(e, index)}
                            className={
                              'inline-flex min-h-11 cursor-pointer items-center gap-2 border-0 bg-transparent px-3 pb-1 text-[14.5px] font-medium transition-colors focus-visible:[outline-offset:-3px] ' +
                              (tab.key === active.key ? 'text-[color:var(--color-ink)]' : 'text-[color:var(--color-muted)] hover:text-[color:var(--color-ink)]')
                            }
                          >
                            {tab.title}
                            <span className="tabular rounded-full bg-[color:var(--color-surface-2)] px-1.5 text-[12px] text-[color:var(--color-ink-soft)]">{tab.count}</span>
                          </button>
                        ))}
                      </div>
                      <div className="mb-1.5 ml-auto flex flex-wrap items-center gap-2">
                        <RowMenu
                          triggerLabel="Opciones de la parte"
                          name={`la parte «${active.title}»`}
                          actions={[
                            ...(active.part ? [{ label: 'Cambiar nombre', onSelect: () => setPartDialog({ part: active.part }) }] : []),
                            ...(active.part && parts.indexOf(active.part) > 0 ? [{ label: 'Mover a la izquierda', onSelect: () => moveActivePart(-1) }] : []),
                            ...(active.part && parts.indexOf(active.part) < parts.length - 1 ? [{ label: 'Mover a la derecha', onSelect: () => moveActivePart(1) }] : []),
                            { label: `Quitar la parte «${active.title}»`, danger: true, separated: !!active.part, onSelect: () => setRemoving(active) }
                          ]}
                        />
                        <Button size="sm" variant="secondary" onClick={() => setPartDialog({})}>
                          <Plus aria-hidden className="h-4 w-4" />
                          Añadir parte de la carta
                        </Button>
                      </div>
                    </div>
                    {parts.length === 0 && (
                      <p className="m-0 -mt-1 mb-5 max-w-[62ch] text-[13px] leading-[1.5] text-[color:var(--color-muted)]">
                        Además de platos, vinos y bebidas puedes crear partes propias, como «Postres», «Cafés» o «Menú de grupos».
                      </p>
                    )}

                    <MenuKindSection
                      key={`${active.key}:${spaceId}`}
                      tab={active}
                      scope={scope}
                      search=""
                      visibility="all"
                      filtering={false}
                      media={media}
                      changes={changes}
                      embedded={embedded}
                      onFound={onFound}
                      selectedCategoryId={params.get('cat')}
                      onSelectCategory={id => setParam({ cat: id })}
                    />
                  </div>
                )}

                {partDialog && (
                  <PartDialog
                    scope={scope}
                    part={partDialog.part}
                    missing={missingKinds}
                    onAddBuiltIn={kind => { setOffered(o => ({ ...o, [kind]: true })); setParam({ tipo: kind === 'dishes' ? 'platos' : KINDS[kind].param, cat: null }); }}
                    onAdded={part => setParam({ tipo: `p-${part.id}`, cat: null })}
                    onClose={() => setPartDialog(null)}
                  />
                )}
                <ConfirmDialog
                  open={!!removing}
                  onOpenChange={open => { if (!open) setRemoving(null); }}
                  title={removing ? `¿Quitar «${removing.title}» de la carta?` : ''}
                  confirmLabel="Sí, quitar"
                  pendingLabel="Quitando…"
                  pending={removePart.isPending}
                  onConfirm={confirmRemove}
                >
                  {removing && (() => {
                    const { categories, items } = removalSize(removing);
                    return (
                      <p className="m-0">
                        {categories === 0 && items === 0
                          ? 'Está vacía.'
                          : `Se ${categories + items === 1 ? 'borra' : 'borran'} ${categories === 1 ? '1 categoría' : `${categories} categorías`} y ${items === 1 ? '1 elemento' : `${items} elementos`}. No se puede deshacer.`}
                        {' '}Si sale en tu web, se quitará al publicar.
                      </p>
                    );
                  })()}
                </ConfirmDialog>
              </>
            )}
          </>
        )}
      </QueryBoundary>
    </>
  );
}

const WIDE = '(min-width: 1024px)';
function useWide(): boolean {
  return useSyncExternalStore(
    cb => { const m = window.matchMedia(WIDE); m.addEventListener('change', cb); return () => m.removeEventListener('change', cb); },
    () => window.matchMedia(WIDE).matches,
    () => false
  );
}

const anchorOf = (tab: Tab) => (tab.part ? `carta-${tab.key}` : KINDS[tab.kind].anchor);

interface KindProps {
  tab: Tab;
  scope: MenuScope;
  search: string;
  visibility: Visibility;
  filtering: boolean;
  media?: MediaAsset[];
  changes?: SiteChanges;
  embedded: boolean;
  onFound: (key: string, n: number) => void;
  selectedCategoryId?: string | null;
  onSelectCategory?: (id: string) => void;
}

function MenuKindSection({ tab, scope, search, visibility, filtering, media, changes, embedded, onFound, selectedCategoryId, onSelectCategory }: KindProps) {
  const { restaurantSlug: slug, spaceId, locales, defaultLocale } = scope;
  const { kind, part } = tab;
  const info = { ...KINDS[kind], ...(part ? { title: tab.title, anchor: anchorOf(tab) } : {}) };
  const isWines = kind === 'wines';
  const dishKind = kind === 'drinks' ? 'drink' as const : kind === 'custom' ? 'custom' as const : undefined;

  const dishesQuery = useDishes({ restaurantSlug: slug, ...(dishKind ? { kind: dishKind } : {}) });
  const winesQuery = useWines({ restaurantSlug: slug });
  const dishCategoriesQuery = useDishCategories(spaceId || undefined, dishKind);
  const wineCategoriesQuery = useWineCategories(spaceId || undefined);
  const itemsQuery = isWines ? winesQuery : dishesQuery;
  const categoriesQuery = isWines ? wineCategoriesQuery : dishCategoriesQuery;

  const setDishActive = useSetDishActive();
  const setWineActive = useSetWineActive();
  const deleteDishCategory = useDeleteDishCategory();
  const deleteWineCategory = useDeleteWineCategory();
  const reorder = useReorderMenu();
  const restoreRow = useRestorePublishedRow(slug);
  // Las bebidas son platos de otra carta: comparten rutas.
  const reorderMenu = isWines ? 'wines' as const : 'dishes' as const;

  const [editing, setEditing] = useState<Editing>(null);
  const [deleting, setDeleting] = useState<MenuCategory | null>(null);
  const wide = useWide();
  const [openId, setOpenId] = useState<string | null>(null);
  const [rev, setRev] = useState(0);
  const dirty = useRef(false);
  const newFrom = useRef<Set<string> | null>(null);
  const guarded = (next: () => void) => {
    if (dirty.current && !window.confirm('Tienes cambios sin guardar. Si sigues, se perderán. ¿Seguir de todos modos?')) return;
    dirty.current = false;
    next();
  };

  const partCategories = useMemo(
    () => (dishCategoriesQuery.data ?? []).filter(c => !part || c.partId === part.id),
    [dishCategoriesQuery.data, part]
  );
  const dishes = useMemo(() => {
    const inPart = new Set(partCategories.map(c => c.id));
    return (dishesQuery.data ?? []).filter(d => d.spaceId === spaceId && (!part || inPart.has(d.categoryId)));
  }, [dishesQuery.data, spaceId, part, partCategories]);
  const wines = useMemo(() => (winesQuery.data ?? []).filter(w => w.spaceId === spaceId), [winesQuery.data, spaceId]);
  const categories: MenuCategory[] = useMemo(
    () => [...(isWines ? wineCategoriesQuery.data ?? [] : partCategories)].sort((a, b) => a.order - b.order),
    [isWines, wineCategoriesQuery.data, partCategories]
  );

  const allRows: MenuRow[] = useMemo(() => {
    // Idiomas en los que falta algún texto del elemento (nombre o descripción).
    const missingOf = (...texts: (Record<string, string | undefined> | null | undefined)[]) =>
      locales.filter(code => texts.some(text => missingLocales(text, locales).includes(code)));
    const changeOf = (id: string) => changes?.rows[id];
    if (!isWines) {
      return [...dishes].sort((a, b) => a.order - b.order).map(d => ({
        id: d.id,
        categoryId: d.categoryId,
        name: d.name[defaultLocale] ?? Object.values(d.name).find(Boolean) ?? 'Sin nombre',
        detail: d.note?.[defaultLocale],
        price: priceText(d.price),
        active: d.active,
        missing: missingOf(d.name, d.note),
        imageUrl: d.imageAssetId ? media?.find(m => m.id === d.imageAssetId)?.publicUrl : undefined,
        unpublished: !!changeOf(d.id),
        pricedBefore: changeOf(d.id)?.before ? priceText(changeOf(d.id)!.before!.price ?? null) : undefined
      }));
    }
    return [...wines].sort((a, b) => a.order - b.order).map(w => ({
      id: w.id,
      categoryId: w.categoryId,
      name: w.name,
      detail: w.region ?? undefined,
      price: winePrice(w.priceGlass, w.priceBottle),
      active: w.active,
      // El nombre de un vino no se traduce; su nota, sí.
      missing: missingOf(w.note),
      unpublished: !!changeOf(w.id),
      pricedBefore: changeOf(w.id)?.before ? winePrice(changeOf(w.id)!.before!.priceGlass ?? null, changeOf(w.id)!.before!.priceBottle ?? null) : undefined
    }));
  }, [isWines, dishes, wines, locales, defaultLocale, media, changes]);

  const removed: RemovedMenuRow[] = useMemo(() => {
    const wanted = isWines ? 'wine' : kind === 'drinks' ? 'drink' : kind === 'custom' ? 'custom' : 'dish';
    return (changes?.removed ?? [])
      .filter(r => r.spaceId === spaceId && r.kind === wanted && (!part || r.partId === part.id))
      .map(r => ({
        id: r.id,
        categoryId: r.categoryId,
        name: typeof r.name === 'string' ? r.name : r.name[defaultLocale] ?? Object.values(r.name).find(Boolean) ?? 'Sin nombre',
        price: priceText(r.price)
      }));
  }, [changes, isWines, kind, part, spaceId, defaultLocale]);
  const unpublishedCategories = useMemo(() => new Set(categories.filter(c => changes?.rows[c.id]).map(c => c.id)), [categories, changes]);

  const totals = useMemo(() => {
    const out: Record<string, number> = {};
    allRows.forEach(r => { out[r.categoryId] = (out[r.categoryId] ?? 0) + 1; });
    return out;
  }, [allRows]);

  const rows = allRows.filter(r => {
    if (search.trim() && !normalize(r.name).includes(normalize(search.trim()))) return false;
    if (visibility === 'visible') return r.active;
    if (visibility === 'hidden') return !r.active;
    if (visibility === 'missing') return r.missing.length > 0;
    return true;
  });

  useEffect(() => { onFound(tab.key, rows.length); }, [onFound, tab.key, rows.length]);

  const editingItem = editing?.type === 'item' ? editing : null;
  const nextItemOrder = (categoryId?: string) => allRows.filter(r => r.categoryId === categoryId).length;
  const Heading = embedded ? 'h3' : 'h2';
  const headingId = `${info.anchor}-titulo`;
  const asTab = !!onSelectCategory;
  const selected = categories.find(c => c.id === selectedCategoryId) ?? categories[0];
  const inline = asTab && wide;
  const selectedItems = allRows.filter(r => r.categoryId === selected?.id);
  // Tras crear uno, se abre el nuevo en cuanto llega en la lista.
  useEffect(() => {
    if (!newFrom.current) return;
    const created = allRows.find(r => !newFrom.current!.has(r.id));
    if (created) { newFrom.current = null; setOpenId(created.id); }
  }, [allRows]);
  const shownId = openId === 'new' || selectedItems.some(r => r.id === openId) ? openId : selectedItems[0]?.id ?? null;
  const inlineContext = useMemo(() => ({
    onDirty: (d: boolean) => { dirty.current = d; },
    onCancel: () => { dirty.current = false; if (openId === 'new') setOpenId(null); else setRev(n => n + 1); }
  }), [openId]);
  const onInlineClose = () => {
    dirty.current = false;
    if (shownId === 'new') { newFrom.current = new Set(allRows.map(r => r.id)); setOpenId(null); }
  };
  const openDish = shownId && shownId !== 'new' ? dishes.find(d => d.id === shownId) ?? null : null;
  const openWine = shownId && shownId !== 'new' ? wines.find(w => w.id === shownId) ?? null : null;
  const detail = !inline || !selected ? null : (
    <InlineSheetContext.Provider value={inlineContext}>
      {shownId === null ? (
        <p className="m-0 text-[14px] text-[color:var(--color-muted)]">Añade {info.noun === 'bebida' ? 'la primera' : 'el primer'} {info.noun} para verlo aquí.</p>
      ) : !isWines ? (
        <DishSheet
          key={`${shownId}:${rev}:${JSON.stringify(openDish)}`}
          scope={scope}
          drink={kind === 'drinks'}
          item={kind === 'custom'}
          categories={partCategories}
          dish={openDish}
          initialCategoryId={selected.id}
          nextOrder={nextItemOrder(selected.id)}
          onClose={onInlineClose}
        />
      ) : (
        <WineSheet
          key={`${shownId}:${rev}:${JSON.stringify(openWine)}`}
          scope={scope}
          categories={wineCategoriesQuery.data ?? []}
          wine={openWine}
          initialCategoryId={selected.id}
          nextOrder={nextItemOrder(selected.id)}
          onClose={onInlineClose}
        />
      )}
    </InlineSheetContext.Provider>
  );

  return (
    <section
      id={info.anchor}
      {...(asTab ? { role: 'tabpanel', 'aria-labelledby': `${info.anchor}-tab` } : { 'aria-labelledby': headingId })}
      className="scroll-mt-40"
    >
      {(!asTab || categories.length === 0) && (
      <div className={asTab ? 'mb-4 flex flex-wrap items-center justify-end gap-3' : 'mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[color:var(--color-border)] pb-3'}>
        {!asTab && (
          <Heading id={headingId} className="m-0 text-[19px] font-bold tracking-[-0.015em]">
            {info.title} <span className="tabular text-[15px] font-medium text-[color:var(--color-muted)]">· {allRows.length}</span>
          </Heading>
        )}
        <div className="flex gap-2">
          <Button variant="ghost" aria-label={`Añadir categoría de ${info.plural}`} onClick={() => setEditing({ type: 'category', category: null })}>
            <Plus aria-hidden className="h-4 w-4" />
            {asTab ? 'Añadir categoría' : <span><span className="hidden sm:inline">Añadir </span>categoría</span>}
          </Button>
          {categories.length > 0 && !asTab && (
            <Button variant="primary" onClick={() => setEditing({ type: 'item', id: null, categoryId: asTab ? selected?.id : undefined })}>
              <Plus aria-hidden className="h-4 w-4" />
              Añadir {info.noun}
            </Button>
          )}
        </div>
      </div>
      )}

      <QueryBoundary queries={[itemsQuery, categoriesQuery]} skeleton={asTab ? 'menu' : 'table'}>
        {categories.length === 0 ? (
          filtering ? null : (
            <EmptyState title={kind === 'dishes' ? 'Esta carta aún no tiene categorías' : `Aún no hay categorías de ${info.plural}`}>
              Empieza creando una, por ejemplo {info.example}. Después podrás añadir {info.plural} dentro.
            </EmptyState>
          )
        ) : filtering && rows.length === 0 ? (
          <p className="m-0 text-[13.5px] text-[color:var(--color-muted)]">Nada coincide con lo que buscas.</p>
        ) : asTab && selected ? (
            <MenuDesk
              plural={info.plural}
              itemNoun={info.noun}
              categories={categories}
              selected={selected}
              onSelectCategory={id => guarded(() => { setOpenId(null); onSelectCategory!(id); })}
              rows={allRows}
              totals={totals}
              locales={locales}
              defaultLocale={defaultLocale}
              unpublishedCategories={unpublishedCategories}
              removed={removed}
              onRestore={id => restoreRow.mutateAsync({ kind: isWines ? 'wine' : 'dish', id }).then(() => showSuccessToast('Recuperado'), () => {})}
              onAddCategory={() => setEditing({ type: 'category', category: null })}
              onRenameCategory={category => setEditing({ type: 'category', category })}
              onDeleteCategory={setDeleting}
              onReorderCategories={ids => reorder.mutate({ menu: reorderMenu, level: 'categories', ids })}
              onReorderItems={ids => reorder.mutate({ menu: reorderMenu, level: 'items', ids })}
              openId={inline ? shownId : null}
              onOpen={id => (inline ? guarded(() => setOpenId(id)) : setEditing({ type: 'item', id }))}
              onAdd={() => (inline ? guarded(() => setOpenId('new')) : setEditing({ type: 'item', id: null, categoryId: selected.id }))}
              onToggle={(id, active) => (isWines ? setWineActive : setDishActive).mutate({ id, active })}
              detail={detail}
            />
        ) : (
          <MenuList
            categories={categories}
            locales={locales}
            rows={rows}
            totals={totals}
            filtering={filtering}
            defaultLocale={defaultLocale}
            itemNoun={info.noun}
            categoryHeading={embedded ? 'h4' : 'h3'}
            onAdd={categoryId => setEditing({ type: 'item', id: null, categoryId })}
            onEdit={id => setEditing({ type: 'item', id })}
            onToggle={(id, active) => (isWines ? setWineActive : setDishActive).mutate({ id, active })}
            onRenameCategory={category => setEditing({ type: 'category', category })}
            onDeleteCategory={setDeleting}
            onReorderItems={ids => reorder.mutate({ menu: reorderMenu, level: 'items', ids })}
            onReorderCategories={ids => reorder.mutate({ menu: reorderMenu, level: 'categories', ids })}
            unpublishedCategories={unpublishedCategories}
            removed={removed}
            onRestore={id => restoreRow.mutateAsync({ kind: isWines ? 'wine' : 'dish', id }).then(() => showSuccessToast('Recuperado'), () => {})}
          />
        )}
      </QueryBoundary>

      {editingItem && !isWines && (
        <DishSheet
          key={editingItem.id ?? 'nuevo'}
          scope={scope}
          drink={kind === 'drinks'}
          item={kind === 'custom'}
          categories={partCategories}
          dish={editingItem.id ? dishes.find(d => d.id === editingItem.id) ?? null : null}
          initialCategoryId={editingItem.categoryId}
          nextOrder={nextItemOrder(editingItem.categoryId ?? categories[0]?.id)}
          onClose={() => setEditing(null)}
        />
      )}
      {editingItem && isWines && (
        <WineSheet
          key={editingItem.id ?? 'nuevo'}
          scope={scope}
          categories={wineCategoriesQuery.data ?? []}
          wine={editingItem.id ? wines.find(w => w.id === editingItem.id) ?? null : null}
          initialCategoryId={editingItem.categoryId}
          nextOrder={nextItemOrder(editingItem.categoryId ?? categories[0]?.id)}
          onClose={() => setEditing(null)}
        />
      )}
      {editing?.type === 'category' && (
        <CategoryDialog kind={kind} scope={scope} category={editing.category} nextOrder={categories.length} partId={part?.id} onClose={() => setEditing(null)} />
      )}
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={open => { if (!open) setDeleting(null); }}
        title={deleting ? `¿Eliminar la categoría «${categoryLabel(deleting, defaultLocale)}»?` : ''}
        confirmLabel="Sí, eliminar"
        pendingLabel="Eliminando…"
        pending={deleteDishCategory.isPending || deleteWineCategory.isPending}
        onConfirm={() => {
          if (!deleting) return;
          const withItems = (totals[deleting.id] ?? 0) > 0;
          (isWines ? deleteWineCategory : deleteDishCategory)
            .mutateAsync({ id: deleting.id, withItems })
            .then(() => { showSuccessToast('Categoría eliminada'); setDeleting(null); }, () => {});
        }}
      >
        <p className="m-0">
          {deleting && (totals[deleting.id] ?? 0) > 0
            ? `${(totals[deleting.id] ?? 0) === 1 ? `Se borra también 1 ${info.noun}` : `Se borran también ${totals[deleting.id]} ${info.plural}`} que tiene dentro. No se puede deshacer.`
            : `Está vacía, así que no se pierde ${kind === 'drinks' ? 'ninguna' : 'ningún'} ${info.noun}.`}
          {' '}Si sale en tu web, se quitará al publicar.
        </p>
      </ConfirmDialog>
    </section>
  );
}
