import playIcon from '@/assets/icons/play.svg';
import { SvgIcon } from '@/components/ui/SvgIcon';

export function VideoBadge() {
  return (
    <span aria-hidden className="absolute bottom-2 right-2 grid size-8 place-items-center rounded-full bg-[color:var(--color-ink)]/80 text-white">
      <SvgIcon src={playIcon} size={16} tint />
    </span>
  );
}
