'use client';

import { useStorageUsage } from '@/lib/query/hooks';
import { cn } from '@/lib/utils';

const GB = 1024 ** 3;
const MBYTES = 1024 ** 2;

function formatBytes(bytes: number): string {
  return bytes >= GB
    ? `${(bytes / GB).toLocaleString('es-ES', { maximumFractionDigits: 1 })} GB`
    : `${Math.max(bytes > 0 ? 1 : 0, Math.round(bytes / MBYTES)).toLocaleString('es-ES')} MB`;
}

export function StorageMeter({ restaurantSlug }: { restaurantSlug: string }) {
  const { data } = useStorageUsage(restaurantSlug);
  if (!data) return null;
  const share = data.usedBytes / data.quotaBytes;
  const nearlyFull = share >= 0.9;
  return (
    <div className="flex w-full max-w-[320px] flex-col gap-1">
      <meter
        aria-label="Espacio usado para fotos y vídeos"
        min={0}
        max={data.quotaBytes}
        low={data.quotaBytes * 0.75}
        high={data.quotaBytes * 0.9}
        optimum={0}
        value={data.usedBytes}
        className="h-1.5 w-full"
      />
      <p className={cn('m-0 text-[12.5px]', nearlyFull ? 'font-semibold text-[color:var(--color-warn-fg)]' : 'text-[color:var(--color-muted)]')}>
        Espacio usado: {formatBytes(data.usedBytes)} de {formatBytes(data.quotaBytes)}
        {nearlyFull && '. Borra lo que ya no uses para poder subir más.'}
      </p>
    </div>
  );
}
