'use client';

import { useId, useState } from 'react';
import { Captions, ImageIcon, Pencil, Trash2 } from 'lucide-react';
import type { MediaAsset } from '@hosteleria/api-client';
import { InfoTip } from '@/components/ui/InfoTip';
import type { ImagePurpose } from '@/lib/media/imageChecks';
import { useMediaList } from '@/lib/query/hooks';
import { cn } from '@/lib/utils';
import { MediaPicker } from './MediaPicker';
import { altFor, isVideoAsset, thumbnailUrl, type MediaScope } from './types';
import { VideoBadge } from './VideoBadge';

interface Props {
  label: string;
  hint?: string;
  scope: MediaScope;
  purpose: Exclude<ImagePurpose, 'any'>;
  assetId: string | null;
  /** `null` = quitar la foto. */
  onChange: (asset: MediaAsset | null) => void;
  /** Enseña la descripción bajo la foto; sobra si el formulario ya tiene su propio campo. */
  showDescription?: boolean;
  allowVideo?: boolean;
}

const ACTION = 'grid h-11 w-11 cursor-pointer place-items-center rounded-full border border-[color:var(--color-border-strong)] bg-[color:var(--color-surface)] text-[color:var(--color-ink-soft)] transition-colors hover:bg-[color:var(--color-surface-2)] hover:text-[color:var(--color-ink)]';

/** Foto asignada a un contenido, con los botones para elegirla, cambiarla o quitarla. */
export function ImageField({ label, hint, scope, purpose, assetId, onChange, showDescription, allowVideo = false }: Props) {
  const id = useId();
  const [picking, setPicking] = useState(false);
  const { data: media, isPending } = useMediaList({ restaurantSlug: scope.restaurantSlug });
  const asset = assetId ? media?.find(m => m.id === assetId) : undefined;
  const noun = asset && isVideoAsset(asset) ? 'vídeo' : 'foto';
  const alt = asset ? altFor(asset, scope) : null;
  const frame = cn(
    'flex-shrink-0 overflow-hidden rounded-[10px] border border-[color:var(--color-border)] bg-[color:var(--color-surface-2)]',
    purpose === 'hero' ? 'aspect-[16/9] w-full sm:w-[240px]' : 'h-[120px] w-[120px]'
  );

  return (
    <div role="group" aria-labelledby={`${id}-label`} aria-describedby={hint ? `${id}-hint` : undefined}>
      <div className="mb-1.5 flex items-center gap-0.5">
        <p id={`${id}-label`} className="m-0 text-[13.5px] font-medium text-[color:var(--color-ink-soft)]">{label}</p>
        {hint && <InfoTip label={`Ayuda: ${label}`} id={`${id}-hint`} className="-my-2">{hint}</InfoTip>}
      </div>

      <div>
        {asset ? (
          <div className="flex flex-wrap items-start gap-3">
            {/* Atajo táctil/ratón; con teclado está el lápiz (tabIndex -1, aria-hidden). */}
            <button type="button" tabIndex={-1} aria-hidden onClick={() => setPicking(true)} className={cn(frame, 'relative block cursor-pointer p-0 transition-[filter] hover:brightness-95')}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={thumbnailUrl(asset)} alt={alt?.text ?? ''} className={cn('size-full', purpose === 'logo' ? 'object-contain p-2' : 'object-cover')} />
              {isVideoAsset(asset) && <VideoBadge />}
            </button>
            {/* Fuera de la foto: encima se tocaban mal. */}
            <div className="flex gap-2 sm:flex-col">
              <button type="button" onClick={() => setPicking(true)} aria-label={`Cambiar ${noun}: ${label}`} title={`Cambiar ${noun}`} className={ACTION}>
                <Pencil aria-hidden className="h-[18px] w-[18px]" />
              </button>
              {showDescription && (
                <InfoTip
                  tone={alt?.missingIn ? 'warn' : 'default'}
                  label={`Descripción de la ${noun}`}
                  icon={<Captions aria-hidden className="h-[18px] w-[18px]" />}
                  className={cn(ACTION, '!text-[color:var(--color-ink-soft)]')}
                >
                  {alt?.text ? alt.text : 'Sin descripción.'}
                  {alt?.missingIn && <span className="mt-1 block font-semibold">Falta en {alt.missingIn}.</span>}
                </InfoTip>
              )}
              <button type="button" onClick={() => onChange(null)} aria-label={`Quitar ${noun}: ${label}`} title={`Quitar ${noun}`} className={cn(ACTION, 'text-[color:var(--color-danger)] hover:border-[color:var(--color-danger)]')}>
                <Trash2 aria-hidden className="h-[18px] w-[18px]" />
              </button>
            </div>
          </div>
        ) : (
          assetId && isPending ? (
            <div className={cn(frame, 'animate-pulse motion-reduce:animate-none')} />
          ) : (
            // Sin foto, el propio hueco es el botón de elegirla.
            <button
              type="button"
              onClick={() => setPicking(true)}
              className={cn(frame, 'flex cursor-pointer flex-col items-center justify-center gap-1.5 border-2 border-dashed border-[color:var(--color-control)] bg-[color:var(--color-surface)] text-[13px] font-medium text-[color:var(--color-ink-soft)] transition-colors hover:border-[color:var(--color-accent)] hover:bg-[color:var(--color-accent-soft)] hover:text-[color:var(--color-accent-fg)]')}
            >
              <ImageIcon aria-hidden className="h-5 w-5" />
              {allowVideo ? 'Elegir foto o vídeo' : 'Elegir foto'}
            </button>
          )
        )}

      </div>

      <MediaPicker
        open={picking}
        onClose={() => setPicking(false)}
        scope={scope}
        purpose={purpose}
        currentId={assetId}
        allowVideo={allowVideo}
        onSelect={picked => { setPicking(false); onChange(picked); }}
      />
    </div>
  );
}
