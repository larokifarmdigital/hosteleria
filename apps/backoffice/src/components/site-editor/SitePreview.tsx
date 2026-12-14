'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ExternalLink, Eye, Loader2, RotateCw } from 'lucide-react';
import { cn } from '@/lib/utils';
import { api } from '@/lib/api/browser';
import { ApiError } from '@/lib/api';
import { PREVIEW_WEBS } from '@/lib/preview';
import { Segmented } from '@/components/ui/Segmented';
import { useReturnFocus } from '@/components/ui/useReturnFocus';
import { useEditor, useFlushAll } from './EditorContext';

/** Web real del restaurante (`/preview/`, con el borrador) junto al editor; se recarga al guardar. */

/** Secciones del editor que se ven en un punto concreto de la portada: la vista previa va ahí. */
const SECTION_ANCHOR: Partial<Record<string, string>> = { events: 'agenda' };

const OPEN_KEY = 'bo-preview-open';
/** Calma tras el último guardado antes de recargar la vista previa. */
const PREVIEW_RELOAD_DELAY_MS = 2000;
// Ancho de portátil; el alto llena el panel (con un alto fijo quedaba un hueco vacío debajo).
const DESKTOP = { w: 1280, h: 800 };

const PreviewOpen = createContext<{ open: boolean; setOpen: (v: boolean) => void } | null>(null);

export function SitePreviewProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpenState] = useState(false);
  useEffect(() => { try { setOpenState(localStorage.getItem(OPEN_KEY) === '1'); } catch {} }, []);
  const setOpen = useCallback((v: boolean) => {
    setOpenState(v);
    try { localStorage.setItem(OPEN_KEY, v ? '1' : '0'); } catch {}
  }, []);
  return <PreviewOpen.Provider value={{ open, setOpen }}>{children}</PreviewOpen.Provider>;
}

export function useSitePreview() {
  const { restaurant } = useEditor();
  const ctx = useContext(PreviewOpen);
  const available = PREVIEW_WEBS.has(restaurant.slug);
  return { available, open: available && !!ctx?.open, setOpen: ctx?.setOpen ?? (() => {}) };
}

export function PreviewToggle() {
  const { available, open, setOpen } = useSitePreview();
  if (!available) return null;
  return (
    <button
      type="button"
      aria-pressed={open}
      onClick={() => setOpen(!open)}
      title="Ver la web con los cambios sin publicar"
      className={cn(
        'inline-flex h-10 flex-shrink-0 cursor-pointer items-center gap-2 rounded-full border px-3.5 text-[14px] font-semibold transition-colors max-lg:w-10 max-lg:justify-center max-lg:px-0',
        open
          ? 'border-[color:var(--color-accent)] bg-[color:var(--color-accent-soft)] text-[color:var(--color-accent-fg)]'
          : 'border-[color:var(--color-border-strong)] bg-transparent text-[color:var(--color-ink-soft)] hover:bg-[color:var(--color-surface-2)] hover:text-[color:var(--color-ink)]'
      )}
    >
      <Eye aria-hidden className="h-[17px] w-[17px]" />
      <span className="max-lg:sr-only">Vista previa</span>
    </button>
  );
}

export function SitePreview() {
  const { open, setOpen } = useSitePreview();
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1280px)');
    const on = () => setWide(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  const returnFocus = useReturnFocus(() => document.querySelector<HTMLElement>('header button[aria-pressed]'));
  if (!open) return null;
  if (wide) {
    return (
      <aside aria-label="Vista previa de la web" className="sticky top-[calc(var(--header-h)+16px)] h-[calc(100vh-var(--header-h)-32px)] max-xl:hidden">
        <PreviewFrame />
      </aside>
    );
  }
  return (
    <Dialog.Root open onOpenChange={next => { if (!next) setOpen(false); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay fixed inset-0 z-50 bg-[rgb(0_0_0/0.4)]" />
        <Dialog.Content
          aria-describedby={undefined}
          onOpenAutoFocus={returnFocus.onOpenAutoFocus}
          onCloseAutoFocus={returnFocus.onCloseAutoFocus}
          className="fixed inset-2 z-50 focus:outline-none sm:inset-4"
        >
          <Dialog.Title className="sr-only">Vista previa de la web</Dialog.Title>
          <PreviewFrame onBack={() => setOpen(false)} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function PreviewFrame({ onBack }: { onBack?: () => void }) {
  const { restaurant, section } = useEditor();
  const anchor = SECTION_ANCHOR[section];
  const flushAll = useFlushAll();
  const qc = useQueryClient();
  const [device, setDevice] = useState<'mobile' | 'desktop'>('mobile');
  const [src, setSrc] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const current = useRef<string | null>(null);
  // Portada de la vista previa, tal como la da el api (para ir a un ancla de la portada).
  const home = useRef<string | null>(null);
  const anchorRef = useRef(anchor);
  anchorRef.current = anchor;
  const box = useRef<HTMLDivElement>(null);
  const [boxSize, setBoxSize] = useState({ w: 0, h: 0 });

  // El enlace caduca a las 24 h: se pide uno al abrir.
  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        await flushAll();
        const { url } = await api.previewLink(restaurant.slug);
        if (!alive) return;
        home.current = url;
        current.current = anchorRef.current ? atAnchor(url, anchorRef.current) : url;
        setSrc(current.current);
      } catch (err) {
        if (alive) setError(err instanceof ApiError ? err.message : 'No se ha podido abrir la vista previa.');
      }
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restaurant.slug]);

  // En una sección con ancla (Agenda), cada recarga vuelve a ella: es lo que se acaba de cambiar.
  const reload = useCallback(() => {
    if (!current.current) return;
    if (anchorRef.current && home.current) current.current = atAnchor(home.current, anchorRef.current);
    const u = new URL(current.current);
    u.searchParams.set('_r', String(Date.now()));
    setLoading(true);
    setSrc(u.toString());
  }, []);

  // Al recargar se vuelve a la página actual, no a la portada.
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (!src || e.origin !== new URL(src).origin) return;
      const data = e.data as { type?: string; href?: string };
      if (data?.type === 'site-preview' && data.href) current.current = data.href;
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [src]);

  // Al entrar en una sección con ancla, la vista previa salta a ella.
  useEffect(() => {
    if (anchor && home.current) reload();
  }, [anchor, reload]);

  // Cada recarga pide el borrador entero al api: se espera a que acabe la ráfaga de guardados
  // (escribiendo, el guardado automático salta cada segundo) y no se recarga con la pestaña oculta.
  useEffect(() => {
    let timer: number | undefined;
    let pending = false;
    const run = () => {
      if (document.hidden) { pending = true; return; }
      pending = false;
      reload();
    };
    const unsubscribe = qc.getMutationCache().subscribe(event => {
      if (event.type !== 'updated' || event.mutation.state.status !== 'success') return;
      window.clearTimeout(timer);
      timer = window.setTimeout(run, PREVIEW_RELOAD_DELAY_MS);
    });
    const onVisible = () => { if (!document.hidden && pending) run(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { unsubscribe(); window.clearTimeout(timer); document.removeEventListener('visibilitychange', onVisible); };
  }, [qc, reload]);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setBoxSize({ w: entry.contentRect.width, h: entry.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const scale = device === 'desktop' && boxSize.w ? Math.min(1, boxSize.w / DESKTOP.w) : 1;
  const frameStyle = device === 'desktop'
    ? {
        width: DESKTOP.w,
        height: Math.max(DESKTOP.h, boxSize.h / scale),
        transform: `scale(${scale})`,
        transformOrigin: '0 0',
        left: Math.max(0, (boxSize.w - DESKTOP.w * scale) / 2)
      }
    : { width: Math.min(390, boxSize.w), height: '100%' };

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] shadow-[var(--shadow-md)]">
      <div className="flex flex-wrap items-center gap-2 border-b border-[color:var(--color-border)] p-2.5">
        {onBack && (
          <button type="button" onClick={onBack} className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-[color:var(--color-border-strong)] bg-transparent pl-2.5 pr-3.5 text-[14px] font-semibold text-[color:var(--color-ink-soft)] transition-colors hover:bg-[color:var(--color-surface-2)] hover:text-[color:var(--color-ink)]">
            <ArrowLeft aria-hidden className="h-4 w-4" />Volver
          </button>
        )}
        <p className={cn('m-0 mr-auto text-[14px] font-semibold', !onBack && 'pl-1.5')} title="Con los cambios sin publicar">Vista previa</p>
        <Segmented size="sm" className="max-sm:order-last max-sm:w-full max-sm:[&>[role=radio]]:flex-1 max-sm:[&>[role=radio]]:justify-center" label="Tamaño de la vista previa" value={device} onChange={v => setDevice(v)} options={[{ value: 'mobile', label: 'Móvil' }, { value: 'desktop', label: 'Escritorio' }]} />
        <button type="button" onClick={reload} aria-label="Actualizar la vista previa" title="Actualizar" className={TOOL}>
          <RotateCw aria-hidden className="h-4 w-4" />
        </button>
        {src && (
          <a href={withoutReload(current.current ?? src)} target="_blank" rel="noopener" aria-label="Abrir la vista previa en otra pestaña" title="Abrir en otra pestaña" className={TOOL}>
            <ExternalLink aria-hidden className="h-4 w-4" />
          </a>
        )}
      </div>
      <div ref={box} className="relative flex min-h-0 flex-1 justify-center overflow-hidden overscroll-contain bg-[color:var(--color-well)]">
        {error ? (
          <p role="alert" className="m-auto max-w-[36ch] p-6 text-center text-[14px] text-[color:var(--color-danger)]">{error}</p>
        ) : src ? (
          <iframe
            key={device}
            src={src}
            title={`Vista previa de la web de ${restaurant.name}`}
            onLoad={() => setLoading(false)}
            style={frameStyle}
            className={cn('block flex-shrink-0 border-0 bg-white', device === 'desktop' ? 'absolute top-0' : '')}
          />
        ) : null}
        {loading && !error && (
          <span role="status" className="absolute left-1/2 top-3 inline-flex -translate-x-1/2 items-center gap-2 rounded-full bg-[color:var(--color-surface)] px-3 py-1.5 text-[13px] font-medium shadow-[var(--shadow-md)]">
            <Loader2 aria-hidden className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" />Cargando…
          </span>
        )}
      </div>
    </div>
  );
}

const withoutReload = (href: string) => { const u = new URL(href); u.searchParams.delete('_r'); return u.toString(); };

const atAnchor = (href: string, anchor: string) => { const u = new URL(href); u.hash = anchor; return u.toString(); };

const TOOL = 'grid h-9 w-9 flex-shrink-0 cursor-pointer place-items-center rounded-full border border-[color:var(--color-border-strong)] bg-transparent text-[color:var(--color-ink-soft)] transition-colors hover:bg-[color:var(--color-surface-2)] hover:text-[color:var(--color-ink)]';
