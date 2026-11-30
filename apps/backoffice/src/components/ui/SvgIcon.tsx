import type { StaticImageData } from 'next/image';
import { cn } from '@/lib/utils';

type Props = {
  src: StaticImageData | string;
  size?: number;
  /** Con el color del texto; sin él, conserva los colores de la marca. */
  tint?: boolean;
  className?: string;
};

export function SvgIcon({ src, size = 20, tint = false, className }: Props) {
  const url = typeof src === 'string' ? src : src.src;
  if (tint) {
    const mask = `url("${url}") center / contain no-repeat`;
    return (
      <span
        aria-hidden
        className={cn('inline-block shrink-0 bg-current', className)}
        style={{ width: size, height: size, mask, WebkitMask: mask }}
      />
    );
  }
  // eslint-disable-next-line @next/next/no-img-element -- un icono vectorial no necesita next/image
  return <img src={url} width={size} height={size} alt="" aria-hidden className={cn('shrink-0', className)} />;
}
