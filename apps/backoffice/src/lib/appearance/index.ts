import type { Appearance } from '@hosteleria/api-client';

export type { Appearance };

export const PALETTES = [
  { id: 'vino', name: 'Vino', primary: '#8a2d3b', secondary: '#1c1a19' },
  { id: 'bosque', name: 'Bosque', primary: '#2f6b4f', secondary: '#18231e' },
  { id: 'mar', name: 'Mar', primary: '#1f5f8b', secondary: '#16202c' },
  { id: 'ambar', name: 'Ámbar', primary: '#9a5b0f', secondary: '#2a211a' },
  { id: 'tinta', name: 'Tinta', primary: '#1c1a19', secondary: '#8a2d3b' }
] as const;

export const BACKGROUNDS = [
  { id: 'piedra', name: 'Piedra', light: '#f6f6f5', dark: '#161314' },
  { id: 'niebla', name: 'Niebla', light: '#eef1f4', dark: '#12161b' },
  { id: 'arena', name: 'Arena', light: '#f5f1ea', dark: '#17140f' },
  { id: 'salvia', name: 'Salvia', light: '#eff3ee', dark: '#121612' },
  { id: 'pizarra', name: 'Pizarra', light: '#e8ebef', dark: '#1b1e24' }
] as const;

export const TEXT_SCALE = { sm: 0.93, md: 1, lg: 1.08, xl: 1.16 } as const;

export type ResolvedAppearance = Required<Omit<Appearance, 'customBackground'>> & { customBackground: string | null };

export const DEFAULT_APPEARANCE: ResolvedAppearance = {
  theme: 'light',
  palette: 'vino',
  primary: '#8a2d3b',
  secondary: '#1c1a19',
  background: 'piedra',
  customBackground: null,
  textSize: 'md',
  glow: 0,
  headingFont: 'urbanist',
  style: 'solid',
  radius: 20,
  density: 'comfortable',
  focusRing: 2,
  motion: 'full'
};

export function resolveAppearance(a: Appearance | null | undefined): ResolvedAppearance {
  return { ...DEFAULT_APPEARANCE, ...(a ?? {}) } as ResolvedAppearance;
}

const HEX = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i;
export const isHex = (h: string | null | undefined): h is string => !!h && HEX.test(h);
export const normHex = (h: string) => {
  let x = h.replace('#', '').toLowerCase();
  if (x.length === 3) x = [...x].map(c => c + c).join('');
  return `#${x}`;
};
const rgb = (h: string) => { const x = normHex(h).slice(1); return [0, 2, 4].map(i => parseInt(x.slice(i, i + 2), 16)); };
const toHex = (a: number[]) => '#' + a.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
export function luminance(h: string): number {
  const c = rgb(h).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
export function contrast(a: string, b: string): number {
  const x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
export function mix(a: string, b: string, t: number): string {
  const x = rgb(a), y = rgb(b);
  return toHex(x.map((v, i) => v + (y[i] - v) * t));
}
export function readable(fg: string, bg: string, toward: string, min = 4.5): string {
  let c = fg;
  for (let t = 0; t <= 1.001 && contrast(c, bg) < min; t += 0.05) c = mix(fg, toward, t);
  return c;
}
const WHITE = '#ffffff';
const INK = '#1c1a19';
const onColor = (c: string) => (contrast(WHITE, c) >= contrast(INK, c) ? WHITE : INK);

/** Colores del backoffice para un tema; los nombres son los de globals.css. */
export function tokensFor(a: ResolvedAppearance, dark: boolean): Record<string, string> {
  const preset = BACKGROUNDS.find(b => b.id === a.background) ?? BACKGROUNDS[0];
  const bg = isHex(a.customBackground) ? normHex(a.customBackground) : dark ? preset.dark : preset.light;
  const d = luminance(bg) < 0.2;
  const ink = d ? '#f1eeec' : INK;
  const surface = d ? mix(bg, WHITE, 0.05) : mix(bg, WHITE, 0.8);
  const surface2 = d ? mix(bg, WHITE, 0.09) : mix(bg, INK, 0.04);
  const primary = normHex(isHex(a.primary) ? a.primary : DEFAULT_APPEARANCE.primary);
  const secondaryRaw = normHex(isHex(a.secondary) ? a.secondary : DEFAULT_APPEARANCE.secondary);
  // Un secundario casi igual al fondo no se distinguiría: se usa un tono que sí.
  const secondary = contrast(secondaryRaw, bg) < 1.6 ? (d ? mix(bg, WHITE, 0.13) : mix(bg, INK, 0.85)) : secondaryRaw;
  const onPrimary = onColor(primary);
  const accentSoft = mix(surface, primary, d ? 0.2 : 0.09);
  const toward = d ? WHITE : INK;
  const towardPress = onPrimary === WHITE ? INK : WHITE;
  return {
    '--color-bg': bg,
    '--color-surface': surface,
    '--color-surface-2': surface2,
    '--color-well': d ? mix(bg, WHITE, 0.03) : mix(bg, INK, 0.07),
    '--color-border': d ? mix(bg, WHITE, 0.12) : mix(bg, INK, 0.09),
    '--color-border-strong': d ? mix(bg, WHITE, 0.2) : mix(bg, INK, 0.16),
    // Bordes de campos, interruptores y casillas: 3:1 sobre la tarjeta.
    '--color-control': readable(d ? mix(bg, WHITE, 0.42) : mix(bg, INK, 0.52), surface, d ? WHITE : INK, 3),
    '--color-ink': ink,
    '--color-ink-soft': d ? mix(ink, bg, 0.15) : '#3d3936',
    '--color-muted': readable(d ? '#aaa39e' : '#5e5955', surface2, ink),
    '--color-dim': readable(d ? '#a39c97' : '#625d59', surface2, ink),
    '--color-accent': primary,
    '--color-accent-hover': mix(primary, towardPress, 0.14),
    '--color-accent-active': mix(primary, towardPress, 0.26),
    '--color-on-accent': onPrimary,
    '--color-accent-soft': accentSoft,
    // Se lee sobre la tarjeta, sobre el gris de las filas y sobre su propio fondo suave.
    '--color-accent-fg': readable(readable(readable(primary, accentSoft, toward), surface2, toward), surface, toward),
    // El anillo de foco necesita 3:1 contra el fondo y la tarjeta (un granate se funde con el oscuro).
    '--color-focus': readable(readable(primary, bg, toward, 3), surface, toward, 3),
    '--color-secondary': secondary,
    '--color-on-secondary': onColor(secondary),
    '--color-ok': d ? '#5fbf7f' : '#2e6b3f',
    '--color-ok-fg': d ? '#8fd6a5' : '#2e6b3f',
    '--color-ok-soft': d ? mix(bg, '#2e6b3f', 0.35) : '#e7f2ea',
    '--color-warn': '#b7791f',
    '--color-warn-fg': d ? '#e9b45c' : '#8a5a00',
    '--color-warn-soft': d ? mix(bg, '#b7791f', 0.3) : '#fbf1dc',
    '--color-danger': d ? '#f19b8f' : '#b42318',
    '--color-danger-soft': d ? mix(bg, '#b42318', 0.3) : '#fdecea',
    '--color-on-danger': d ? INK : WHITE,
    '--accent-ring': `${primary}33`,
    '--gradient-copper': `linear-gradient(135deg, ${primary} 0%, ${primary} 100%)`,
    '--shadow-sm': d ? '0 1px 2px rgb(0 0 0 / 0.4)' : '0 1px 2px rgb(28 26 25 / 0.05)',
    '--shadow-md': d ? '0 8px 24px -10px rgb(0 0 0 / 0.6)' : '0 8px 24px -10px rgb(28 26 25 / 0.16)',
    '--shadow-lg': d ? '0 18px 40px -18px rgb(0 0 0 / 0.7)' : '0 18px 40px -18px rgb(28 26 25 / 0.28)',
    'color-scheme': d ? 'dark' : 'light'
  };
}

function shapeVars(a: ResolvedAppearance): Record<string, string> {
  const r = Math.max(4, Math.min(28, a.radius));
  return {
    '--text-scale': String(TEXT_SCALE[a.textSize] ?? 1),
    '--radius-lg': `${r}px`,
    '--radius': `${Math.round(r * 0.7)}px`,
    '--radius-sm': `${Math.round(r / 2)}px`,
    '--focus-ring': `${Math.max(2, Math.min(5, a.focusRing))}px`,
    '--glow': String(Math.max(0, Math.min(100, a.glow)) / 100),
    '--font-heading': a.headingFont === 'oswald' ? 'var(--font-oswald), Oswald, var(--font-sans)' : 'var(--font-sans)'
  };
}

const block = (sel: string, vars: Record<string, string>) =>
  `${sel}{${Object.entries(vars).map(([k, v]) => `${k}:${v}`).join(';')}}`;

/** «Del sistema» lleva las dos paletas y la media query: el servidor la manda ya resuelta, sin destello. */
export function appearanceCss(input: Appearance | null | undefined): string {
  const a = resolveAppearance(input);
  const shape = block(':root', shapeVars(a));
  const light = tokensFor(a, false);
  const dark = tokensFor(a, true);
  if (a.theme === 'light') return shape + block(':root', light);
  if (a.theme === 'dark') return shape + block(':root', dark);
  return shape + block(':root', light) + `@media (prefers-color-scheme: dark){${block(':root', dark)}}`;
}

export function appearanceAttrs(input: Appearance | null | undefined): Record<string, string> {
  const a = resolveAppearance(input);
  return { 'data-density': a.density, 'data-style': a.style, 'data-motion': a.motion };
}

export function prefersDark(a: ResolvedAppearance): boolean {
  if (a.theme === 'dark') return true;
  if (a.theme === 'light') return false;
  return typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function contrastReport(input: Appearance) {
  const a = resolveAppearance(input);
  const t = tokensFor(a, prefersDark(a));
  const primary = t['--color-accent'];
  const secondary = normHex(a.secondary);
  return {
    onPrimary: { color: t['--color-on-accent'] === WHITE ? 'blanco' : 'negro', ratio: contrast(t['--color-on-accent'], primary) },
    primaryVsBg: contrast(primary, t['--color-bg']),
    onSecondary: { color: onColor(secondary) === WHITE ? 'blanco' : 'negro', ratio: contrast(onColor(secondary), secondary) },
    secondaryAdjusted: t['--color-secondary'] !== secondary,
    darkBackground: luminance(t['--color-bg']) < 0.2
  };
}

function primaryFits(c: string, bg: string): boolean {
  return contrast(onColor(c), c) >= 4.5 && contrast(c, bg) >= 3;
}

/** Tono más cercano que cumple (aclara u oscurece alejándose del fondo); null si ya cumple o no hay. */
export function suggestPrimary(input: Appearance): string | null {
  const a = resolveAppearance(input);
  const t = tokensFor(a, prefersDark(a));
  const bg = t['--color-bg'];
  const primary = t['--color-accent'];
  if (primaryFits(primary, bg)) return null;
  const order = luminance(bg) < 0.2 ? [WHITE, INK] : [INK, WHITE];
  for (let step = 1; step <= 20; step++) {
    for (const toward of order) {
      const c = mix(primary, toward, step * 0.05);
      if (primaryFits(c, bg)) return c;
    }
  }
  return null;
}

export function palettesThatFit(input: Appearance) {
  const a = resolveAppearance(input);
  const bg = tokensFor(a, prefersDark(a))['--color-bg'];
  return PALETTES.filter(p => primaryFits(p.primary, bg));
}
