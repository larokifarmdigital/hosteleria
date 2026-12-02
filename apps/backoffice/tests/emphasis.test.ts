import { describe, expect, it } from 'vitest';
import { emphasisParts, emphasisToHtml, stripEmphasis, withLegacyAccent } from '../../../packages/i18n-utils/src/index';
import { buildAiSummary } from '../../../packages/seo/src/summary';

describe('formato *destacar* y **negrita**', () => {
  it('parte el texto en trozos', () => {
    expect(emphasisParts('Cocina *casera* y **barata**')).toEqual([
      { text: 'Cocina ' }, { text: 'casera', em: true }, { text: ' y ' }, { text: 'barata', strong: true }
    ]);
  });
  it('un asterisco suelto se queda como texto', () => {
    expect(stripEmphasis('5 * 3 = 15')).toBe('5 * 3 = 15');
  });
  it('quita las marcas para alt, títulos y JSON-LD', () => {
    expect(stripEmphasis('Elige *dónde* quedarte')).toBe('Elige dónde quedarte');
  });
  it('el HTML sale escapado', () => {
    expect(emphasisToHtml('<b>x</b> *y*', { emClass: 'acc' })).toBe('&lt;b&gt;x&lt;/b&gt; <em class="acc">y</em>');
  });
  it('compatibilidad: parte destacada antigua y «…»', () => {
    expect(withLegacyAccent('Todo lo que', 'necesitas saber')).toBe('Todo lo que *necesitas saber*');
    expect(withLegacyAccent('Antes de venir', 'venir')).toBe('Antes de *venir*');
    expect(withLegacyAccent('Un «bar» de barrio')).toBe('Un *bar* de barrio');
    expect(withLegacyAccent('Ya *marcado*', 'otra')).toBe('Ya *marcado*');
  });
});

describe('resumen para asistentes de IA', () => {
  const restaurant = {
    _id: 'r', nombre: 'Casabella',
    seoDescripcion: [{ _key: 'es', value: 'Bar de *barrio* en El Raval.' }],
    direccion: { calle: 'Carrer de Montserrat, 15', barrio: 'El Raval', ciudad: 'Barcelona' },
    contacto: { telefono: '+34 933 18 24 59' },
    aceptaReservas: false,
    serviciosExtras: ['terraza', 'menu_dia'],
    precioMedio: 16,
    espacios: [{ _id: 'a', nombre: 'Restaurante' }, { _id: 'b', nombre: 'Terraza' }],
    idiomasActivos: [{ codigo: 'es', nombre: 'Español' }, { codigo: 'ca', nombre: 'Català' }]
  } as never;

  it('se arma con el contenido, sin marcas, en el idioma pedido', () => {
    const es = buildAiSummary(restaurant, 'es', 'es');
    expect(es).toContain('Bar de barrio en El Raval.');
    expect(es).toContain('Tiene 2 espacios: Restaurante, Terraza.');
    expect(es).toContain('Servicios: terraza, menú del día.');
    expect(es).toContain('No hace reservas');
    expect(es).not.toContain('*');
    expect(buildAiSummary(restaurant, 'en', 'es')).toContain('It has 2 spaces');
  });
});
