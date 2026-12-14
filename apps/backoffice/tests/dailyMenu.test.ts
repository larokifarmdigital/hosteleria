import { describe, it, expect } from 'vitest';
import { ALLERGENS as CORE_ALLERGENS, normalizeAllergens } from '@/core/menu/domain/models/allergens';
import { dailyMenuOnWeb, normalizeDailyMenu, EMPTY_DAILY_MENU, type DailyMenu } from '@/core/menu/domain/models/dailyMenu';
import { ALLERGENS as WEB_ALLERGENS, allergenName } from '../../../packages/utils/src/allergens.js';
import { dailyMenuCopy, madridWeekDay, servedDays, weekDayName } from '../../../packages/utils/src/dailyMenu.js';
import { toSpaceData } from '../../../packages/content-client/src/fromApi.js';
import { computeSiteChanges } from '@/core/site/domain';

const menu = (patch: Partial<DailyMenu> = {}): DailyMenu => ({
  ...EMPTY_DAILY_MENU, spaceId: 's1', restaurantId: 'r1', updatedAt: null, enabled: true, price: 14.5,
  days: {
    Mo: { price: null, courses: [
      { kind: 'first', items: [{ name: { es: 'Sopa' }, allergens: ['gluten', 'celery'] }, { name: { es: '  ' }, allergens: null }] },
      { kind: 'second', items: [] }
    ] },
    Tu: { price: 16, courses: [{ kind: 'first', items: [{ name: {}, allergens: null }] }] }
  },
  ...patch
});

describe('Alérgenos', () => {
  it('el backoffice y las webs usan la misma lista', () => {
    expect([...CORE_ALLERGENS]).toEqual([...WEB_ALLERGENS]);
  });

  it('null es «sin informar» y se conserva; el resto sale sin repetir y en el orden oficial', () => {
    expect(normalizeAllergens(null)).toBeNull();
    expect(normalizeAllergens([])).toEqual([]);
    expect(normalizeAllergens(['milk', 'gluten', 'milk', 'nada'])).toEqual(['gluten', 'milk']);
  });

  it('tiene nombre en cada idioma y cae al castellano', () => {
    expect(allergenName('nuts', 'ca')).toBe('Fruits de closca');
    expect(allergenName('nuts', 'xx')).toBe('Frutos de cáscara');
  });
});

describe('Menú del día', () => {
  it('quita platos sin nombre, grupos vacíos y días sin platos', () => {
    const n = normalizeDailyMenu(menu());
    expect(Object.keys(n.days)).toEqual(['Mo']);
    expect(n.days.Mo!.courses).toEqual([{ kind: 'first', items: [{ name: { es: 'Sopa' }, allergens: ['gluten', 'celery'] }] }]);
  });

  it('la web no lo enseña apagado ni sin ningún día con platos', () => {
    expect(dailyMenuOnWeb(menu({ enabled: false }))).toBeNull();
    expect(dailyMenuOnWeb(menu({ days: {} }))).toBeNull();
    expect(dailyMenuOnWeb(null)).toBeNull();
    expect(dailyMenuOnWeb(menu())).toMatchObject({ price: 14.5, days: { Mo: { price: null } } });
  });

  it('llega a las webs con la forma de sus componentes, solo con los días servidos', () => {
    const onWeb = dailyMenuOnWeb(menu({ serveFrom: '13:00', serveTo: '16:00', includes: { es: 'Pan y postre', en: 'Bread' } }))!;
    const site = {
      restaurant: { slug: 'x', name: 'X', defaultLocale: 'es', activeLocales: ['es', 'en'], locales: [], publishedAt: null },
      spaces: [{
        id: 's1', slug: 'sala', type: 'restaurant', isDefault: true, name: 'Sala', schedule: [],
        dishCategories: [{ id: 'c1', name: { es: 'Entrantes' }, dishes: [{ id: 'd1', name: { es: 'Croqueta' }, note: {}, price: 3, imageAssetId: null, allergens: ['gluten', 'milk'] }] }],
        drinkCategories: [], wineCategories: [], menuParts: [], dailyMenu: onWeb
      }],
      legalPages: [], media: {}
    };
    const data = toSpaceData(site as never, 'sala')!;
    expect(data.dishes[0].alergenos).toEqual(['gluten', 'milk']);
    expect(data.menuDelDia).toEqual({
      precio: 14.5,
      incluye: [{ _key: 'es', value: 'Pan y postre' }, { _key: 'en', value: 'Bread' }],
      desde: '13:00', hasta: '16:00',
      dias: [{ dia: 'Mo', grupos: [{ tipo: 'first', platos: [{ nombre: [{ _key: 'es', value: 'Sopa' }], alergenos: ['gluten', 'celery'] }] }] }]
    });
    expect(servedDays(data.menuDelDia).map(d => d.dia)).toEqual(['Mo']);
  });

  it('textos y días por idioma; el día de hoy, en hora de Madrid', () => {
    expect(dailyMenuCopy('ca').courses.second).toBe('Segons');
    expect(dailyMenuCopy('xx').title).toBe('Menú del día');
    expect(weekDayName('We', 'es')).toBe('Miércoles');
    expect(weekDayName('Mo', 'en')).toBe('Monday');
    // Domingo 23:30 UTC ya es lunes en Madrid (invierno, UTC+1).
    expect(madridWeekDay(new Date('2026-12-13T23:30:00Z'))).toBe('Mo');
  });
});

describe('menú del día y «Publicar cambios»', () => {
  const menu = (over: Record<string, unknown> = {}) => ({
    spaceId: 's1', restaurantId: 'r', updatedAt: null, enabled: true, name: {}, price: 14.9, includes: {}, note: {},
    serveFrom: null, serveTo: null,
    days: { Mo: { price: null, courses: [{ kind: 'first', items: [{ name: { es: 'Sopa' }, allergens: null }] }] } },
    ...over
  });
  const sources = (dailyMenus?: unknown[]) => ({
    spaces: [{ id: 's1', name: 's1', order: 0, isDefault: true, visible: true }],
    dishCategories: [], dishes: [], wineCategories: [], wines: [], legalPages: [],
    ...(dailyMenus ? { dailyMenus } : {})
  }) as never as Parameters<typeof computeSiteChanges>[0];

  it('guardar un menú nuevo es un cambio por publicar', () => {
    expect(computeSiteChanges(sources([menu()]), sources()).dailyMenuSpaceIds).toEqual(['s1']);
  });

  it('igual que lo publicado, o apagado en los dos, no es un cambio', () => {
    expect(computeSiteChanges(sources([menu()]), sources([menu()])).dailyMenuSpaceIds).toEqual([]);
    expect(computeSiteChanges(sources([menu({ enabled: false })]), sources()).dailyMenuSpaceIds).toEqual([]);
  });

  it('cambiar un plato o apagarlo cambia la web', () => {
    const otro = menu({ days: { Mo: { price: null, courses: [{ kind: 'first', items: [{ name: { es: 'Crema' }, allergens: null }] }] } } });
    expect(computeSiteChanges(sources([otro]), sources([menu()])).dailyMenuSpaceIds).toEqual(['s1']);
    expect(computeSiteChanges(sources([menu({ enabled: false })]), sources([menu()])).dailyMenuSpaceIds).toEqual(['s1']);
  });
});
