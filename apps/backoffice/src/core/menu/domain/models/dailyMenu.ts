import type { I18nValue } from '@/core/shared/domain';
import { normalizeAllergens, type Allergen } from './allergens';

/**
 * Menú del día de un espacio: una semana (lunes… domingo) con los platos de
 * cada día. Guardar deja el borrador; sale en la web con «Publicar cambios», como
 * la carta (va en la copia publicada). Horas «de pared» de Madrid (`HH:MM`).
 */
export const DAILY_MENU_DAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'] as const;
export type DailyMenuDay = (typeof DAILY_MENU_DAYS)[number];

export const DAILY_MENU_COURSE_KINDS = ['first', 'second', 'dessert', 'drink', 'custom'] as const;
export type DailyMenuCourseKind = (typeof DAILY_MENU_COURSE_KINDS)[number];

export const DAILY_MENU_LIMITS = { courses: 6, items: 12 } as const;

export interface DailyMenuItem { name: I18nValue; note?: I18nValue; allergens: Allergen[] | null }
export interface DailyMenuCourse { kind: DailyMenuCourseKind; name?: I18nValue; items: DailyMenuItem[] }
export interface DailyMenuDayContent { price: number | null; courses: DailyMenuCourse[] }

export interface DailyMenuContent {
  enabled: boolean;
  name: I18nValue;
  price: number | null;
  includes: I18nValue;
  note: I18nValue;
  serveFrom: string | null;
  serveTo: string | null;
  days: Partial<Record<DailyMenuDay, DailyMenuDayContent | null>>;
}

export interface DailyMenu extends DailyMenuContent {
  readonly spaceId: string;
  readonly restaurantId: string;
  updatedAt: Date | null;
}

export const EMPTY_DAILY_MENU: DailyMenuContent = {
  enabled: false, name: {}, price: null, includes: {}, note: {}, serveFrom: null, serveTo: null, days: {}
};

const hasText = (v: I18nValue | undefined) => Object.values(v ?? {}).some(s => typeof s === 'string' && s.trim().length > 0);

/** Quita filas y grupos vacíos y los días sin platos. */
export function normalizeDailyMenu(content: DailyMenuContent): DailyMenuContent {
  const days: DailyMenuContent['days'] = {};
  for (const day of DAILY_MENU_DAYS) {
    const d = content.days[day];
    if (!d) continue;
    const courses = d.courses
      .map(c => ({
        kind: c.kind,
        ...(c.kind === 'custom' ? { name: c.name ?? {} } : {}),
        items: c.items.filter(i => hasText(i.name)).map(i => ({
          name: i.name,
          ...(hasText(i.note) ? { note: i.note } : {}),
          allergens: normalizeAllergens(i.allergens)
        }))
      }))
      .filter(c => c.items.length > 0);
    if (courses.length > 0) days[day] = { price: d.price ?? null, courses };
  }
  return { ...content, days };
}

/** Lo que la web enseña: nada si está apagado o no tiene ningún día con platos. */
export function dailyMenuOnWeb(menu: DailyMenu | null): Omit<DailyMenuContent, 'enabled'> | null {
  if (!menu?.enabled) return null;
  const { enabled: _enabled, ...rest } = normalizeDailyMenu(menu);
  return Object.keys(rest.days).length > 0 ? rest : null;
}
