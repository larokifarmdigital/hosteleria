import { forwardRef } from 'react';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { cva, type VariantProps } from 'class-variance-authority';

const buttonVariants = cva(
  'inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-full px-[18px] py-2 text-[14px] font-medium leading-none transition-[background,border-color,color,box-shadow,scale] duration-200 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 motion-reduce:active:scale-100 sm:min-h-10',
  {
    variants: {
      variant: {
        primary: 'border border-transparent bg-[color:var(--color-accent)] text-[color:var(--color-on-accent)] hover:bg-[color:var(--color-accent-hover)]',
        secondary:
          'border border-[color:var(--color-border-strong)] bg-transparent text-[color:var(--color-ink)] hover:bg-[color:var(--color-surface-2)]',
        ghost:
          'border border-transparent bg-transparent text-[color:var(--color-ink-soft)] hover:bg-[color:var(--color-surface-2)] hover:text-[color:var(--color-ink)]'
      },
      size: {
        default: '',
        sm: 'px-3.5 text-[13px] sm:min-h-8'
      }
    },
    defaultVariants: { variant: 'secondary', size: 'default' }
  }
);

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof buttonVariants>;

// `type="button"` por defecto: el de HTML es `submit`, y un botón cualquiera
// dentro de un `<form>` (p. ej. Publicar) enviaría el formulario al pulsarlo.
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', size, className, type = 'button', ...props },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      {...props}
      className={cn(buttonVariants({ variant, size }), className)}
    />
  );
});

type LinkButtonProps = React.ComponentProps<typeof Link> &
  VariantProps<typeof buttonVariants>;

export function LinkButton({ variant = 'secondary', size, className, ...props }: LinkButtonProps) {
  return (
    <Link
      {...props}
      className={cn(buttonVariants({ variant, size }), className)}
    />
  );
}

/** «Añadir» como «+» redondo con su nombre accesible; va junto al título. */
export const AddButton = forwardRef<HTMLButtonElement, Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & { label: string }>(function AddButton(
  { label, className, type = 'button', ...props },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={label}
      {...props}
      className={cn(
        'relative grid h-10 w-10 flex-shrink-0 cursor-pointer place-items-center rounded-full border border-transparent bg-[color:var(--color-accent-soft)] text-[color:var(--color-accent-fg)] transition-[background,scale] duration-200 hover:bg-[color:color-mix(in_srgb,var(--color-accent-soft)_70%,var(--color-accent)_12%)] active:scale-[0.94] disabled:pointer-events-none disabled:opacity-50',
        className
      )}
    >
      <Plus aria-hidden className="h-[19px] w-[19px]" />
    </button>
  );
});
