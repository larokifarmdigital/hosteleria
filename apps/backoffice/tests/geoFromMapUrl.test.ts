import { describe, expect, it } from 'vitest';
import { geoFromMapUrl } from '../../../packages/seo/src/geo';

describe('coordenadas desde la URL del mapa', () => {
  it('lee ll=, @lat,lng y !3d…!4d…', () => {
    expect(geoFromMapUrl('https://maps.google.com/maps?q=Casa&ll=41.3770946,2.1751912&z=17&output=embed')).toEqual({ latitude: 41.3770946, longitude: 2.1751912 });
    expect(geoFromMapUrl('https://www.google.com/maps/place/X/@41.38,2.17,17z')).toEqual({ latitude: 41.38, longitude: 2.17 });
    expect(geoFromMapUrl('https://www.google.com/maps/embed?pb=!1m18!2d2.1751!3d41.3770!4f13')).toEqual({ latitude: 41.377, longitude: 2.1751 });
  });

  it('una búsqueda por nombre no trae coordenadas', () => {
    expect(geoFromMapUrl('https://maps.google.com/maps?q=Oca%C3%B1a%2C%20Pla%C3%A7a%20Reial&z=17&output=embed')).toBeNull();
    expect(geoFromMapUrl(undefined)).toBeNull();
  });
});
