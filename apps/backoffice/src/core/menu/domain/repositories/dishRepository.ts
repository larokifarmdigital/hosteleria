import type { Dish, DishCategory, DishKind, MenuPart } from '../models/dish';
import type { I18nValue } from '@/core/shared/domain';

export interface DishRepository {
  findById(id: string): Promise<Dish | null>;
  /** `missingLocale` filtra los que NO tienen `name` en ese código ISO. */
  list(filters?: {
    restaurantSlug?: string;
    /** Evita buscar los espacios por el slug cuando ya se tienen. */
    spaceIds?: string[];
    categoryId?: string;
    missingLocale?: string;
    /** Sin `kind` salen platos y bebidas. */
    kind?: DishKind;
  }): Promise<Dish[]>;

  create(input: Omit<Dish, 'id'>): Promise<Dish>;
  update(id: string, patch: Partial<Dish>, actorId: string): Promise<void>;
  deleteById(id: string): Promise<void>;
  /** Pone `order` = posición en la lista, todo de una vez. */
  reorder(ids: string[]): Promise<void>;
  reorderCategories(ids: string[]): Promise<void>;

  listCategories(spaceId?: string, kind?: DishKind): Promise<DishCategory[]>;
  /** Las de varios espacios en una sola consulta (orden: espacio y luego `order`). */
  listCategoriesForSpaces(spaceIds: string[]): Promise<DishCategory[]>;
  findCategoryById(id: string): Promise<DishCategory | null>;

  createCategory(input: { spaceId: string; name: I18nValue; order: number; kind?: DishKind; partId?: string | null }): Promise<DishCategory>;
  updateCategory(id: string, patch: { name?: I18nValue; order?: number }): Promise<void>;

  /** Recrea partes, categorías y platos con sus ids (recuperar lo publicado). */
  restore(categories: DishCategory[], dishes: Dish[], parts?: MenuPart[]): Promise<void>;

  /** Restrict: lanza `CategoryHasDishesError` si la categoría tiene platos. */
  deleteCategory(id: string): Promise<void>;
  deleteCategoryWithItems(id: string): Promise<void>;
  deleteKind(spaceId: string, kind: 'dish' | 'drink'): Promise<void>;

  listParts(spaceId?: string): Promise<MenuPart[]>;
  listPartsForSpaces(spaceIds: string[]): Promise<MenuPart[]>;
  findPartById(id: string): Promise<MenuPart | null>;
  createPart(input: { spaceId: string; name: I18nValue; order: number }): Promise<MenuPart>;
  updatePart(id: string, patch: { name?: I18nValue }): Promise<void>;
  reorderParts(ids: string[]): Promise<void>;
  deletePart(id: string): Promise<void>;
}
