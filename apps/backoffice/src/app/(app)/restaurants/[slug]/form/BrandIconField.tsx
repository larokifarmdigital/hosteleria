'use client';

import { useEffect, useId, useState } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { useQueryClient } from '@tanstack/react-query';
import type { MediaAsset } from '@hosteleria/api-client';
import { ImageField } from '@/components/media/ImageField';
import type { MediaScope } from '@/components/media/types';
import { Button } from '@/components/shared/Button';
import { api } from '@/lib/api/browser';
import { useErrorToast } from '@/lib/api/errorHandling';
import { useMediaList } from '@/lib/query/hooks';
import { qk } from '@/lib/query/keys';
import type { FormValues } from './model';

const DEFAULT_BACKGROUND = '#1f1b1c';
const SWATCHES = ['#1f1b1c', '#ffffff', '#f6f6f5', '#8a2d3b', '#1a1014', '#1d3557'];

// Si es transparente, el backoffice genera la versión con fondo; las webs solo la reducen.
export function BrandIconField({ mediaScope }: { mediaScope: MediaScope }) {
  const id = useId();
  const qc = useQueryClient();
  const toastError = useErrorToast();
  const { control, setValue } = useFormContext<FormValues>();
  const [logoId, variantId, savedBackground] = useWatch({ control, name: ['branding.logoAssetId', 'branding.faviconAssetId', 'branding.iconBackground'] });
  const { data: media } = useMediaList({ restaurantSlug: mediaScope.restaurantSlug });
  const logo = logoId ? media?.find(m => m.id === logoId) : undefined;

  const [transparent, setTransparent] = useState<boolean | null>(null);
  const [draft, setDraft] = useState(savedBackground || DEFAULT_BACKGROUND);
  const [busy, setBusy] = useState(false);
  useEffect(() => { setDraft(savedBackground || DEFAULT_BACKGROUND); }, [savedBackground]);

  useEffect(() => {
    let cancelled = false;
    setTransparent(null);
    if (!logoId) return;
    api.media.iconWithBackground(logoId, { background: DEFAULT_BACKGROUND, dryRun: true })
      .then(r => { if (!cancelled) setTransparent(r.transparent); })
      .catch(() => { if (!cancelled) setTransparent(null); });
    return () => { cancelled = true; };
  }, [logoId]);

  const set = (name: 'branding.logoAssetId' | 'branding.faviconAssetId' | 'branding.appIconAssetId' | 'branding.iconBackground', value: string) =>
    setValue(name, value, { shouldDirty: true });

  const apply = async (source: string, background: string) => {
    const previous = variantId && variantId !== logoId ? variantId : null;
    setBusy(true);
    try {
      const r = await api.media.iconWithBackground(source, { background });
      setTransparent(r.transparent);
      set('branding.faviconAssetId', r.media.id);
      set('branding.appIconAssetId', r.media.id);
      set('branding.iconBackground', r.transparent ? background : '');
      void qc.invalidateQueries({ queryKey: qk.media.all });
      // La versión anterior ya no la usa nadie: se borra cuando el guardado automático (~1 s) la
      // haya desasignado. Si sigue en la web publicada, el api no la deja borrar y se queda.
      if (previous && previous !== r.media.id) setTimeout(() => void api.media.delete(previous).catch(() => undefined), 4000);
    } catch (err) {
      toastError(err);
    } finally {
      setBusy(false);
    }
  };

  const onPick = (asset: MediaAsset | null) => {
    set('branding.logoAssetId', asset?.id ?? '');
    if (!asset) {
      set('branding.faviconAssetId', '');
      set('branding.appIconAssetId', '');
      set('branding.iconBackground', '');
      return;
    }
    void apply(asset.id, draft);
  };

  const hasVariant = Boolean(variantId && logoId && variantId !== logoId);
  const changed = (savedBackground || DEFAULT_BACKGROUND).toLowerCase() !== draft.toLowerCase();

  return (
    <div className="flex flex-col gap-4">
      <ImageField
        label="Icono"
        hint="Cuadrado, de al menos 512 px. Puede ser transparente: el backoffice le pone fondo para la pestaña del navegador y el móvil."
        scope={mediaScope}
        purpose="logo"
        assetId={logoId || variantId || null}
        showDescription
        onChange={onPick}
      />

      {logoId && transparent && (
        <div role="group" aria-labelledby={`${id}-bg`} className="rounded-[10px] border border-[color:var(--color-border)] bg-white p-4">
          <p id={`${id}-bg`} className="m-0 text-[14px] font-semibold text-[color:var(--color-ink)]">Fondo para la pestaña y el móvil</p>
          <p className="m-0 mt-1 text-[13px] text-[color:var(--color-ink-soft)]">
            Tu icono es transparente. En la pestaña del navegador, en el iPhone y al instalar la web como app se pone sobre este color.
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            {SWATCHES.map(color => (
              <button
                key={color}
                type="button"
                aria-label={`Fondo ${color}`}
                aria-pressed={draft.toLowerCase() === color}
                onClick={() => setDraft(color)}
                className="grid size-9 cursor-pointer place-items-center rounded-full border border-[color:var(--color-control)] aria-pressed:outline aria-pressed:outline-2 aria-pressed:outline-offset-2 aria-pressed:outline-[color:var(--color-accent)]"
                style={{ background: color }}
              />
            ))}
            <label className="flex min-h-9 cursor-pointer items-center gap-2 rounded-full border border-[color:var(--color-control)] bg-white py-1 pl-1 pr-3 text-[13px] text-[color:var(--color-ink-soft)]">
              <input type="color" value={draft} onChange={e => setDraft(e.target.value)} className="size-7 cursor-pointer rounded-full border-0 bg-transparent p-0" />
              Otro color
            </label>
          </div>

          <div className="mt-4 flex flex-wrap items-end gap-6">
            <Preview label="Pestaña (tema claro)" bg="#ffffff" src={logo?.publicUrl} background={draft} size={32} />
            <Preview label="Pestaña (tema oscuro)" bg="#202124" src={logo?.publicUrl} background={draft} size={32} />
            <Preview label="Móvil" bg="#e9e7e4" src={logo?.publicUrl} background={draft} size={64} rounded />
          </div>

          {(changed || !hasVariant) && (
            <Button size="sm" variant="primary" className="mt-4" disabled={busy} onClick={() => logoId && void apply(logoId, draft)}>
              {busy ? 'Preparando…' : hasVariant ? 'Usar este fondo' : 'Crear la versión con fondo'}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

/** 70 %, como la versión que genera el backoffice. */
function Preview({ label, bg, src, background, size, rounded }: { label: string; bg: string; src?: string; background: string; size: number; rounded?: boolean }) {
  return (
    <figure className="m-0 flex flex-col items-center gap-1.5">
      <span className="grid place-items-center rounded-[8px] p-2.5" style={{ background: bg }}>
        <span className="block overflow-hidden" style={{ width: size, height: size, borderRadius: rounded ? size * 0.22 : 4, background }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- vista previa pequeña de un archivo de R2 */}
          {src && <img src={src} alt="" width={size} height={size} className="mx-auto mt-[15%] size-[70%] object-contain" />}
        </span>
      </span>
      <figcaption className="text-[12px] text-[color:var(--color-muted)]">{label}</figcaption>
    </figure>
  );
}
