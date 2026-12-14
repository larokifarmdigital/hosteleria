import { type I18nValue, DomainError } from '@/core/shared/domain';
import type { Allergen } from './allergens';

export const DISH_KINDS = ['dish', 'drink', 'custom'] as const;
/** Platos, bebidas y partes propias comparten forma; la categoría dice a qué carta pertenece. */
export type DishKind = (typeof DISH_KINDS)[number];

export interface DishCategory {
  readonly id: string;
  readonly spaceId: string;
  name: I18nValue;
  order: number;
  readonly kind: DishKind;
  readonly partId: string | null;
}

export interface MenuPart {
  readonly id: string;
  readonly spaceId: string;
  name: I18nValue;
  order: number;
}

export class MenuPartNotFoundError extends DomainError {
  readonly code = 'MENU_PART_NOT_FOUND';
  readonly status = 404;
  constructor(_id: string) {
    super('Esa parte de la carta no existe o no pertenece a este espacio.');
    this.name = 'MenuPartNotFoundError';
  }
}

export interface Dish {
  readonly id: string;
  readonly spaceId: string;
  readonly categoryId: string;
  name: I18nValue;
  note?: I18nValue;
  price: number | null;
  order: number;
  active: boolean;
  imageAssetId: string | null;
  imageGradient: string;
  /** Códigos de `ALLERGENS`. null = sin informar; [] = no contiene ninguno. Falta en copias publicadas antiguas. */
  allergens?: Allergen[] | null;
}

export class DishNotFoundError extends DomainError {
  readonly code = 'DISH_NOT_FOUND';
  readonly status = 404;
  constructor(_id: string) {
    super('El plato no existe.');
    this.name = 'DishNotFoundError';
  }
}
export class DishCategoryNotFoundError extends DomainError {
  readonly code = 'DISH_CATEGORY_NOT_FOUND';
  readonly status = 404;
  constructor(_id: string) {
    super('La categoría de platos no existe o no pertenece a este espacio.');
    this.name = 'DishCategoryNotFoundError';
  }
}
export class CategoryHasDishesError extends DomainError {
  readonly code = 'CATEGORY_HAS_DISHES';
  readonly status = 400;
  constructor() {
    super('No puedes borrar esta categoría: tiene platos. Mueve o elimina los platos primero.');
    this.name = 'CategoryHasDishesError';
  }
}
