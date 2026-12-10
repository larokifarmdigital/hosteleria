import { describe, expect, it } from 'vitest';
import { appearanceCss, contrast, themeOf, tokensFor } from '@/lib/appearance';

describe('tema: contraste de los tokens de Hostely', () => {
  it.each([false, true])('oscuro: %s se lee', dark => {
    const t = tokensFor(dark);
    expect(contrast(t['--color-ink'], t['--color-bg'])).toBeGreaterThanOrEqual(7);
    expect(contrast(t['--color-ink-soft'], t['--color-surface'])).toBeGreaterThanOrEqual(4.5);
    for (const bg of ['--color-bg', '--color-surface', '--color-surface-2']) {
      expect(contrast(t['--color-muted'], t[bg])).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t['--color-dim'], t[bg])).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t['--color-accent-fg'], t[bg])).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t['--color-focus'], t[bg])).toBeGreaterThanOrEqual(3);
    }
    expect(contrast(t['--color-accent-fg'], t['--color-accent-soft'])).toBeGreaterThanOrEqual(4.5);
    for (const a of ['--color-accent', '--color-accent-hover', '--color-accent-active']) {
      expect(contrast(t['--color-on-accent'], t[a])).toBeGreaterThanOrEqual(4.5);
    }
    expect(contrast(t['--color-on-secondary'], t['--color-secondary'])).toBeGreaterThanOrEqual(4.5);
    expect(contrast(t['--color-on-brand'], t['--color-brand'])).toBeGreaterThanOrEqual(4.5);
    expect(contrast(t['--color-control'], t['--color-surface'])).toBeGreaterThanOrEqual(3);
    expect(contrast(t['--color-on-danger'], t['--color-danger'])).toBeGreaterThanOrEqual(4.5);
    expect(contrast(t['--color-warn-fg'], t['--color-warn-soft'])).toBeGreaterThanOrEqual(4.5);
    expect(contrast(t['--color-ok-fg'], t['--color-ok-soft'])).toBeGreaterThanOrEqual(4.5);
  });
});

describe('tema: hoja que manda el servidor', () => {
  it('lo guardado de antes (paleta, colores…) se ignora y queda el tema', () => {
    expect(themeOf({ theme: 'dark', palette: 'bosque' } as never)).toBe('dark');
    expect(themeOf(null)).toBe('light');
  });

  it('«Del sistema» lleva los dos temas', () => {
    const css = appearanceCss({ theme: 'system' });
    expect(css).toContain('@media (prefers-color-scheme: dark)');
    expect(css).toContain('--logo-on-dark:block');
  });

  it('claro u oscuro llevan solo el suyo', () => {
    expect(appearanceCss({ theme: 'light' })).not.toContain('prefers-color-scheme');
    expect(appearanceCss({ theme: 'dark' })).toContain('color-scheme:dark');
  });
});
