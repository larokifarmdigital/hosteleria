import { SplitTitle } from '@/components/motion/SplitTitle';

interface Props {
  title: string;
  children?: React.ReactNode;
  action?: React.ReactNode;
}

export function PageHeader({ title, children, action }: Props) {
  return (
    <div className="mb-7 flex items-start justify-between gap-4 sm:items-end sm:gap-6">
      <div className="min-w-0 flex-1">
        <SplitTitle text={title} className="page-title m-0 text-[28px] sm:text-[clamp(32px,4vw,44px)] font-medium leading-[1.1] tracking-[-0.025em]" />
        {children && <p data-enter="fade" className="mt-1.5 text-[14.5px] leading-[1.5] text-[color:var(--color-muted)]">{children}</p>}
      </div>
      {action && <div data-enter="fade" className="flex-shrink-0">{action}</div>}
    </div>
  );
}
