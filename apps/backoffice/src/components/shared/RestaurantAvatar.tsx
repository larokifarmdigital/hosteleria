import { cn } from '@/lib/utils';

interface Props {
  restaurant: { name: string; logoInitial: string; logoUrl?: string | null };
  size: number;
  className?: string;
}

export function RestaurantAvatar({ restaurant, size, className }: Props) {
  if (restaurant.logoUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- logo pequeño servido por R2, sin optimizar
      <img
        src={restaurant.logoUrl}
        alt=""
        width={size}
        height={size}
        loading="lazy"
        className={cn('flex-shrink-0 rounded-[12px] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] object-contain p-1', className)}
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <div
      aria-hidden
      className={cn('grid flex-shrink-0 place-items-center rounded-[12px] text-[16px] font-bold text-white', className)}
      style={{ width: size, height: size, background: 'var(--gradient-copper)' }}
    >
      {restaurant.logoInitial}
    </div>
  );
}
