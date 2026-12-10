import type { Appearance } from '@hosteleria/api-client';

export type { Appearance };

export type Theme = NonNullable<Appearance['theme']>;

export const BRAND = {
  plum: '#2b0e42',
  plumAction: '#4a1d6b',
  orange: '#fe791a',
  lilac: '#f3ecf7'
} as const;

export const THEME_COOKIE = 'bo-theme';

export function themeOf(a: Appearance | null | undefined): Theme {
  return a?.theme === 'dark' || a?.theme === 'system' ? a.theme : 'light';
}

const rgb = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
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

const WHITE = '#ffffff';

/** En claro el naranja solo va de detalle: con texto blanco no llega a 4,5:1. En oscuro la acción es naranja con texto ciruela. */
export function tokensFor(dark: boolean): Record<string, string> {
  const { plum, plumAction, orange, lilac } = BRAND;
  if (dark) {
    const bg = '#150f1a', surface = '#1e1626', surface2 = '#281e31';
    const accentSoft = mix(surface, orange, 0.16);
    return {
      '--color-bg': bg,
      '--color-surface': surface,
      '--color-surface-2': surface2,
      '--color-well': '#1a1320',
      '--color-border': '#352a40',
      '--color-border-strong': '#4a3d57',
      '--color-control': '#85769a',
      '--color-ink': lilac,
      '--color-ink-soft': '#ddd1e6',
      '--color-muted': '#b8aac3',
      '--color-dim': '#b3a5be',
      '--color-accent': orange,
      '--color-accent-hover': '#ff8d3a',
      '--color-accent-active': '#e96c12',
      '--color-on-accent': plum,
      '--color-accent-soft': accentSoft,
      '--color-accent-fg': '#ffa25c',
      '--color-focus': '#ffa25c',
      '--color-secondary': '#2e2139',
      '--color-on-secondary': lilac,
      '--color-brand': orange,
      '--color-on-brand': plum,
      '--color-ok': '#5fbf7f',
      '--color-ok-fg': '#8fd6a5',
      '--color-ok-soft': mix(bg, '#2e6b3f', 0.35),
      '--color-warn': '#e0a038',
      '--color-warn-fg': '#e9b45c',
      '--color-warn-soft': mix(bg, '#b7791f', 0.3),
      '--color-danger': '#f19b8f',
      '--color-danger-soft': mix(bg, '#b42318', 0.3),
      '--color-on-danger': plum,
      '--accent-ring': 'rgb(254 121 26 / 0.25)',
      '--gradient-copper': `linear-gradient(135deg, ${orange} 0%, ${orange} 100%)`,
      '--shadow-sm': '0 1px 2px rgb(0 0 0 / 0.4)',
      '--shadow-md': '0 8px 24px -10px rgb(0 0 0 / 0.6)',
      '--shadow-lg': '0 18px 40px -18px rgb(0 0 0 / 0.7)',
      '--logo-on-light': 'none',
      '--logo-on-dark': 'block',
      'color-scheme': 'dark'
    };
  }
  const bg = '#f7f4f8';
  return {
    '--color-bg': bg,
    '--color-surface': WHITE,
    '--color-surface-2': '#f1ecf3',
    '--color-well': '#ebe4ee',
    '--color-border': '#e5dcea',
    '--color-border-strong': '#cfc2d8',
    '--color-control': '#8a7b96',
    '--color-ink': plum,
    '--color-ink-soft': '#45305a',
    '--color-muted': '#65566f',
    '--color-dim': '#65566f',
    '--color-accent': plumAction,
    '--color-accent-hover': '#5c2885',
    '--color-accent-active': '#3b1557',
    '--color-on-accent': WHITE,
    '--color-accent-soft': '#f1e7f7',
    '--color-accent-fg': plumAction,
    '--color-focus': plumAction,
    '--color-secondary': plum,
    '--color-on-secondary': WHITE,
    '--color-brand': orange,
    '--color-on-brand': plum,
    '--color-ok': '#2e6b3f',
    '--color-ok-fg': '#2e6b3f',
    '--color-ok-soft': '#e7f2ea',
    '--color-warn': '#b7791f',
    '--color-warn-fg': '#8a5a00',
    '--color-warn-soft': '#fbf1dc',
    '--color-danger': '#b42318',
    '--color-danger-soft': '#fdecea',
    '--color-on-danger': WHITE,
    '--accent-ring': 'rgb(74 29 107 / 0.2)',
    '--gradient-copper': `linear-gradient(135deg, ${plumAction} 0%, ${plumAction} 100%)`,
    '--shadow-sm': '0 1px 2px rgb(43 14 66 / 0.06)',
    '--shadow-md': '0 8px 24px -10px rgb(43 14 66 / 0.18)',
    '--shadow-lg': '0 18px 40px -18px rgb(43 14 66 / 0.3)',
    '--logo-on-light': 'block',
    '--logo-on-dark': 'none',
    'color-scheme': 'light'
  };
}

const block = (sel: string, vars: Record<string, string>) =>
  `${sel}{${Object.entries(vars).map(([k, v]) => `${k}:${v}`).join(';')}}`;

/** «Del sistema» emite los dos temas con media query: sin destello al cargar. */
export function appearanceCss(input: Appearance | null | undefined): string {
  const theme = themeOf(input);
  if (theme === 'light') return block(':root', tokensFor(false));
  if (theme === 'dark') return block(':root', tokensFor(true));
  return block(':root', tokensFor(false)) + `@media (prefers-color-scheme: dark){${block(':root', tokensFor(true))}}`;
}

export function prefersDark(theme: Theme): boolean {
  if (theme === 'dark') return true;
  if (theme === 'light') return false;
  return typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches;
}
