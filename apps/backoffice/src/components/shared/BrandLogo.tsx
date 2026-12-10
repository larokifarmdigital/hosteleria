import logo from '@/assets/icons/hostely-logo.svg';
import logoDark from '@/assets/icons/hostely-logo-dark.svg';
import symbol from '@/assets/icons/hostely-symbol.svg';
import symbolDark from '@/assets/icons/hostely-symbol-dark.svg';
import { cn } from '@/lib/utils';

const SOURCES = {
  logo: { light: logo, dark: logoDark, ratio: 1183 / 318 },
  symbol: { light: symbol, dark: symbolDark, ratio: 318 / 293 }
} as const;

/** Las dos versiones van en la página y el tema decide cuál se ve (`--logo-*`); `forceDark` para fondos oscuros fijos. */
export function BrandLogo({ variant = 'logo', height = 28, forceDark = false, className }: { variant?: keyof typeof SOURCES; height?: number; forceDark?: boolean; className?: string }) {
  const s = SOURCES[variant];
  const width = Math.round(height * s.ratio);
  return (
    <span className={cn('inline-flex flex-shrink-0', className)} style={{ height }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- un SVG no necesita next/image */}
      <img src={s.light.src} width={width} height={height} alt="" aria-hidden style={{ display: forceDark ? 'none' : 'var(--logo-on-light, block)' }} />
      {/* eslint-disable-next-line @next/next/no-img-element -- un SVG no necesita next/image */}
      <img src={s.dark.src} width={width} height={height} alt="" aria-hidden style={{ display: forceDark ? 'block' : 'var(--logo-on-dark, none)' }} />
    </span>
  );
}
