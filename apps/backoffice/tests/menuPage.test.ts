import { describe, it, expect } from 'vitest';
import { languageName, menuLanguageOffers, menuPageCopy, menuPagePath } from '../../../packages/utils/src/menuPage.js';

describe('página de carta de las mesas', () => {
  it('ruta con y sin espacio', () => {
    expect(menuPagePath()).toBe('/carta');
    expect(menuPagePath('cafe')).toBe('/cafe/carta');
  });

  it('textos por idioma, con el español de respaldo', () => {
    expect(menuPageCopy('en').title).toBe('Menu');
    expect(menuPageCopy('xx').title).toBe('Carta');
  });

  it('nombre del idioma en ese idioma', () => {
    expect(languageName('en')).toBe('English');
    expect(languageName('ca')).toBe('Català');
    expect(languageName('fr')).toBe('Français');
  });

  it('ofrece los demás idiomas, cada uno escrito en su idioma', () => {
    const offers = menuLanguageOffers('es', [
      { code: 'es', href: '/carta' },
      { code: 'en', href: '/en/carta' },
      { code: 'ca', href: '/ca/carta' }
    ]);
    expect(offers).toEqual([
      { code: 'en', href: '/en/carta', label: 'Read the menu in English' },
      { code: 'ca', href: '/ca/carta', label: 'Veure la carta en Català' }
    ]);
  });
});
