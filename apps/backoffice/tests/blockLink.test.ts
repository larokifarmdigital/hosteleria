import { describe, it, expect } from 'vitest';
import { resolveBlockLink } from '../../../packages/utils/src/blockLink.js';

const base = { locale: 'es', defaultLocale: 'es', anchors: { menu: 'today', gallery: 'gallery', groups: 'groups', visit: 'visit', hours: 'visit' } };

describe('enlace de los bloques destacados', () => {
  it('con un solo espacio, toda sección es un ancla de la portada', () => {
    expect(resolveBlockLink('section:menu', { ...base, single: true })).toEqual({ href: '/#today', external: false });
    expect(resolveBlockLink('section:groups', { ...base, single: true, locale: 'ca' })).toEqual({ href: '/ca/#groups', external: false });
  });

  it('con varios espacios, la carta y la galería están en la página del principal', () => {
    const multi = { ...base, single: false, mainSpace: 'principal', spaces: ['principal', 'terraza'], spaceSections: ['menu', 'gallery'] as const };
    expect(resolveBlockLink('section:menu', { ...multi, spaceSections: [...multi.spaceSections] })).toEqual({ href: '/principal#today', external: false });
    expect(resolveBlockLink('section:groups', { ...multi, spaceSections: [...multi.spaceSections] })).toEqual({ href: '/#groups', external: false });
    expect(resolveBlockLink('section:menu', { ...multi, locale: 'en', spaceSections: [...multi.spaceSections] })).toEqual({ href: '/en/principal#today', external: false });
  });

  it('espacio: su página si la tiene; si no, la portada', () => {
    const multi = { ...base, single: false, spaces: ['principal', 'terraza'] };
    expect(resolveBlockLink('space:terraza', multi)).toEqual({ href: '/terraza', external: false });
    expect(resolveBlockLink('space:oculto', multi)).toEqual({ href: '/', external: false });
    expect(resolveBlockLink('space:terraza', { ...base, single: true })).toEqual({ href: '/', external: false });
  });

  it('sección sin ancla en esta web, vacío o antiguo', () => {
    expect(resolveBlockLink('section:faq', { ...base, single: true })).toBeNull();
    expect(resolveBlockLink('  ', { ...base, single: true })).toBeNull();
    expect(resolveBlockLink('/principal#today', { ...base, single: true })).toEqual({ href: '/principal#today', external: false });
    expect(resolveBlockLink('https://restoo.me/x', { ...base, single: true })).toEqual({ href: 'https://restoo.me/x', external: true });
  });
});
