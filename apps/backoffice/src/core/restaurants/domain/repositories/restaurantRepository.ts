import type { Restaurant, RestaurantSnapshot } from '../models/restaurant';

export interface RestaurantRepository {
  findBySlug(slug: string): Promise<Restaurant | null>;
  /** Solo el id (la fila entera lleva las copias publicadas). */
  findIdBySlug(slug: string): Promise<string | null>;
  /** Marca de «algo cambió» del restaurante (`content_changed_at`, la mueven triggers). `null` si no existe. */
  contentStamp(slug: string): Promise<string | null>;
  findById(id: string): Promise<Restaurant | null>;

  /** `null` = admin (sin filtro); `string[]` = ids explícitos del editor. */
  listAccessibleBy(allowedIds: string[] | null): Promise<Restaurant[]>;

  /** INSERT atómico del restaurant + sus locales. Lanza `SlugTakenError`. */
  createWithLocales(input: {
    slug: string;
    name: string;
    domain: string;
    logoInitial: string;
    defaultLocaleId: string;
    activeLocaleIds: string[];
  }): Promise<Restaurant>;

  update(id: string, patch: Partial<Restaurant>, actorId: string): Promise<void>;

  /** Reemplaza TODA la lista de locales activos (delete + insert atómico). */
  replaceLocales(id: string, languageIds: string[]): Promise<void>;

  saveSnapshot(id: string, snapshot: RestaurantSnapshot, publishedAt: Date): Promise<void>;

  /** Apunta que se pidió regenerar la web y si el hook aceptó la petición. */
  recordRebuild(id: string, at: Date, ok: boolean): Promise<void>;

  /** Hard delete; FKs encadenan a spaces/dishes/wines. */
  deleteBySlug(slug: string): Promise<void>;
}
