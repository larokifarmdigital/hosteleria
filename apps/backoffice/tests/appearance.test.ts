import { describe, expect, it } from 'vitest';
import { BACKGROUNDS, PALETTES, appearanceCss, contrast, palettesThatFit, resolveAppearance, suggestPrimary, tokensFor } from '@/lib/appearance';

const combos = PALETTES.flatMap(p => BACKGROUNDS.flatMap(b => [false, true].map(dark => ({ p, b, dark }))));

describe('apariencia: contraste de los tokens', () => {
  it.each(combos)('$p.id sobre $b.id (oscuro: $dark) se lee', ({ p, b, dark }) => {
    const t = tokensFor(resolveAppearance({ primary: p.primary, secondary: p.secondary, background: b.id }), dark);
    expect(contrast(t['--color-ink'], t['--color-bg'])).toBeGreaterThanOrEqual(7);
    expect(contrast(t['--color-muted'], t['--color-surface-2'])).toBeGreaterThanOrEqual(4.5);
    expect(contrast(t['--color-accent-fg'], t['--color-surface'])).toBeGreaterThanOrEqual(4.5);
    expect(contrast(t['--color-on-accent'], t['--color-accent'])).toBeGreaterThanOrEqual(4.5);
    expect(contrast(t['--color-on-secondary'], t['--color-secondary'])).toBeGreaterThanOrEqual(4.5);
    expect(contrast(t['--color-control'], t['--color-surface'])).toBeGreaterThanOrEqual(3);
    expect(contrast(t['--color-accent-fg'], t['--color-accent-soft'])).toBeGreaterThanOrEqual(4.5);
    expect(contrast(t['--color-accent-fg'], t['--color-surface-2'])).toBeGreaterThanOrEqual(4.5);
    expect(contrast(t['--color-focus'], t['--color-bg'])).toBeGreaterThanOrEqual(3);
    expect(contrast(t['--color-focus'], t['--color-surface'])).toBeGreaterThanOrEqual(3);
  });

  it('un principal claro lleva texto negro encima', () => {
    const t = tokensFor(resolveAppearance({ primary: '#ffd400' }), false);
    expect(t['--color-on-accent']).toBe('#1c1a19');
    expect(contrast(t['--color-accent-fg'], t['--color-surface'])).toBeGreaterThanOrEqual(4.5);
  });

  it('un fondo propio oscuro pasa el texto a claro', () => {
    const t = tokensFor(resolveAppearance({ customBackground: '#101010' }), false);
    expect(t['color-scheme']).toBe('dark');
    expect(contrast(t['--color-ink'], t['--color-bg'])).toBeGreaterThanOrEqual(7);
  });

  it('«del sistema» manda los dos temas con la media query', () => {
    const css = appearanceCss({ theme: 'system' });
    expect(css).toContain('@media (prefers-color-scheme: dark)');
    expect(appearanceCss({ theme: 'dark' })).not.toContain('@media');
  });
});

describe('sugerencia para el color principal', () => {
  const fits = (primary: string, bg: string) => {
    const on = contrast('#ffffff', primary) >= contrast('#1c1a19', primary) ? '#ffffff' : '#1c1a19';
    return contrast(on, primary) >= 4.5 && contrast(primary, bg) >= 3;
  };

  it('Vino en tema oscuro: propone un tono que se distingue del fondo y deja leer el texto', () => {
    const a = { theme: 'dark' as const, palette: 'vino', primary: '#8a2d3b', secondary: '#1c1a19', background: 'piedra' };
    const tone = suggestPrimary(a);
    expect(tone).not.toBeNull();
    expect(fits(tone!, tokensFor(resolveAppearance(a), true)['--color-bg'])).toBe(true);
    expect(palettesThatFit(a).length).toBeGreaterThan(0);
  });

  it('si el principal ya cumple, no sugiere nada', () => {
    expect(suggestPrimary({ theme: 'light', palette: 'vino', primary: '#8a2d3b', background: 'piedra' })).toBeNull();
  });

  it('cada paleta propuesta cumple con su fondo', () => {
    for (const theme of ['light', 'dark'] as const) {
      for (const b of BACKGROUNDS) {
        const a = { theme, background: b.id, primary: '#8a2d3b' };
        const bg = tokensFor(resolveAppearance(a), theme === 'dark')['--color-bg'];
        for (const p of palettesThatFit(a)) expect(fits(p.primary, bg)).toBe(true);
      }
    }
  });
});
