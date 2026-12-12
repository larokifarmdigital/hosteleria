import { sql, eq, inArray } from 'drizzle-orm';
import { getDb, type Env } from '@/core/shared';
import { restaurants, restaurantLocales, languages, spaces, dishes, wines } from '@/core/shared/infrastructure/drizzle/schema';
import type { Restaurant, RestaurantSnapshot } from '../domain/models/restaurant';
import { UnknownLocaleError, RESTAURANT_CONTENT_KEYS } from '../domain/models/restaurant';
import { SlugTakenError } from '../domain/models/restaurant';
import type { RestaurantRepository } from '../domain/repositories/restaurantRepository';
import { rowToRestaurant, type RestaurantRow } from './restaurantMapper';

/**
 * `findBySlug` / `findById` / `listAccessibleBy` comparten una SQL cruda
 * con `array_agg` para locales y subqueries de COUNT para counts, para
 * resolver el dashboard entero en 1 query (evita N+1 con 60+ restaurantes).
 */
export class DrizzleRestaurantRepository implements RestaurantRepository {
  constructor(private env: Env) {}

  private get db() { return getDb(this.env.DATABASE_URL); }

  private buildSelectQuery(whereClause: ReturnType<typeof sql> = sql``) {
    return sql`
      SELECT
        r.id, r.slug, r.name, r.domain,
        r.logo_initial AS "logoInitial",
        r.cover_gradient AS "coverGradient",
        r.state, r.timezone,
        r.rebuild_hook_url AS "rebuildHookUrl",
        r.accepts_bookings AS "acceptsBookings",
        r.show_socials AS "showSocials",
        r.address, r.contact, r.socials, r.seo,
        r.founded_year AS "foundedYear",
        r.branding, r.about, r.groups, r.faq, r.business,
        r.home_blocks AS "homeBlocks",
        r.map_url AS "mapUrl",
        r.show_reviews AS "showReviews",
        r.ui_texts AS "uiTexts",
        r.ai_summary AS "aiSummary",
        r.analytics_token AS "analyticsToken",
        r.last_published_at AS "lastPublishedAt",
        r.last_rebuild_at AS "lastRebuildAt",
        r.last_rebuild_ok AS "lastRebuildOk",
        r.published_snapshot AS "publishedSnapshot",
        dl.code AS "defaultLocaleCode",
        COALESCE(
          (SELECT array_agg(l.code ORDER BY l.code)
           FROM restaurant_locales rl
           JOIN languages l ON l.id = rl.language_id
           WHERE rl.restaurant_id = r.id),
          ARRAY[]::text[]
        ) AS "activeLocaleCodes",
        (SELECT COUNT(*)::int FROM spaces s WHERE s.restaurant_id = r.id) AS "spacesCount",
        (SELECT COUNT(*)::int FROM spaces s WHERE s.restaurant_id = r.id
          AND (s.state <> 'published' OR s.published_snapshot IS NULL)) AS "unpublishedSpacesCount",
        -- Platos y bebidas comparten tabla: la categoría dice de qué carta son.
        (SELECT COUNT(*)::int FROM dishes d JOIN spaces s ON s.id = d.space_id JOIN dish_categories c ON c.id = d.category_id
          WHERE s.restaurant_id = r.id AND c.kind = 'dish') AS "dishesCount",
        (SELECT COUNT(*)::int FROM dishes d JOIN spaces s ON s.id = d.space_id JOIN dish_categories c ON c.id = d.category_id
          WHERE s.restaurant_id = r.id AND c.kind = 'drink') AS "drinksCount",
        (SELECT COUNT(*)::int FROM wines w JOIN spaces s ON s.id = w.space_id WHERE s.restaurant_id = r.id) AS "winesCount"
      FROM restaurants r
      LEFT JOIN languages dl ON dl.id = r.default_locale_id
      ${whereClause}
      ORDER BY r.name ASC
    `;
  }

  async findBySlug(slug: string): Promise<Restaurant | null> {
    const result = await this.db.execute(this.buildSelectQuery(sql`WHERE r.slug = ${slug}`));
    const row = (result as any).rows[0] as RestaurantRow | undefined;
    return row ? rowToRestaurant(row) : null;
  }

  async findIdBySlug(slug: string): Promise<string | null> {
    const [row] = await this.db.select({ id: restaurants.id }).from(restaurants).where(eq(restaurants.slug, slug)).limit(1);
    return row?.id ?? null;
  }

  async contentStamp(slug: string): Promise<string | null> {
    const [row] = await this.db.select({ at: restaurants.contentChangedAt }).from(restaurants).where(eq(restaurants.slug, slug)).limit(1);
    return row ? row.at.toISOString() : null;
  }

  async findById(id: string): Promise<Restaurant | null> {
    const result = await this.db.execute(this.buildSelectQuery(sql`WHERE r.id = ${id}`));
    const row = (result as any).rows[0] as RestaurantRow | undefined;
    return row ? rowToRestaurant(row) : null;
  }

  async listAccessibleBy(allowedIds: string[] | null): Promise<Restaurant[]> {
    if (allowedIds?.length === 0) return [];
    // No `= ANY(${allowedIds})`: drizzle expande un array JS a `($1, $2)`, que
    // no es un array de Postgres y la consulta falla.
    const where = allowedIds
      ? sql`WHERE r.id IN (${sql.join(allowedIds.map(id => sql`${id}`), sql`, `)})`
      : sql``;
    const result = await this.db.execute(this.buildSelectQuery(where));
    return ((result as any).rows as RestaurantRow[]).map(rowToRestaurant);
  }

  async createWithLocales(input: {
    slug: string;
    name: string;
    domain: string;
    logoInitial: string;
    defaultLocaleId: string;
    activeLocaleIds: string[];
  }): Promise<Restaurant> {
    const [existing] = await this.db.select({ id: restaurants.id }).from(restaurants).where(eq(restaurants.slug, input.slug)).limit(1);
    if (existing) throw new SlugTakenError(input.slug);

    // Invariante del dominio: el default siempre está en los activos.
    const activeIds = input.activeLocaleIds.includes(input.defaultLocaleId)
      ? input.activeLocaleIds
      : [...input.activeLocaleIds, input.defaultLocaleId];

    const { slug } = await this.db.transaction(async (tx) => {
      const [row] = await tx.insert(restaurants).values({
        slug: input.slug,
        name: input.name,
        domain: input.domain,
        logoInitial: input.logoInitial || input.name.charAt(0).toUpperCase(),
        defaultLocaleId: input.defaultLocaleId,
        state: 'draft'
      }).returning({ id: restaurants.id, slug: restaurants.slug });

      await tx.insert(restaurantLocales).values(
        activeIds.map(languageId => ({ restaurantId: row.id, languageId }))
      );
      return row;
    });

    return (await this.findBySlug(slug))!;
  }

  async update(id: string, patch: Partial<Restaurant>, actorId: string): Promise<void> {
    const updates: Partial<typeof restaurants.$inferInsert> = {
      updatedAt: new Date(),
      updatedBy: actorId
    };
    // Las columnas de contenido se llaman igual que en el dominio.
    for (const key of RESTAURANT_CONTENT_KEYS) {
      if (patch[key] !== undefined) (updates as Record<string, unknown>)[key] = patch[key];
    }
    if (patch.state !== undefined) updates.state = patch.state;
    if (patch.rebuildHookUrl !== undefined) updates.rebuildHookUrl = patch.rebuildHookUrl;
    if (patch.lastPublishedAt !== undefined) updates.lastPublishedAt = patch.lastPublishedAt;

    // El puerto trabaja con `defaultLocaleCode`; aquí lo traducimos al id FK.
    if (patch.defaultLocaleCode !== undefined) {
      const lang = await this.db.query.languages.findFirst({ where: eq(languages.code, patch.defaultLocaleCode) });
      if (!lang) throw new UnknownLocaleError(patch.defaultLocaleCode);
      updates.defaultLocaleId = lang.id;
    }

    await this.db.update(restaurants).set(updates).where(eq(restaurants.id, id));
  }

  async replaceLocales(id: string, languageIds: string[]): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.delete(restaurantLocales).where(eq(restaurantLocales.restaurantId, id));
      if (languageIds.length > 0) {
        await tx.insert(restaurantLocales).values(
          languageIds.map(languageId => ({ restaurantId: id, languageId }))
        );
      }
    });
  }

  async saveSnapshot(id: string, snapshot: RestaurantSnapshot, publishedAt: Date): Promise<void> {
    await this.db.update(restaurants).set({
      publishedSnapshot: snapshot,
      lastPublishedAt: publishedAt
    }).where(eq(restaurants.id, id));
  }

  async recordRebuild(id: string, at: Date, ok: boolean): Promise<void> {
    await this.db.update(restaurants).set({ lastRebuildAt: at, lastRebuildOk: ok }).where(eq(restaurants.id, id));
  }

  async deleteBySlug(slug: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      const [r] = await tx.select({ id: restaurants.id }).from(restaurants).where(eq(restaurants.slug, slug));
      if (!r) return;
      // Platos y vinos primero: apuntan a su categoría con `restrict`, y en la cascada
      // desde el espacio la categoría podría borrarse antes que ellos.
      const ofRestaurant = tx.select({ id: spaces.id }).from(spaces).where(eq(spaces.restaurantId, r.id));
      await tx.delete(dishes).where(inArray(dishes.spaceId, ofRestaurant));
      await tx.delete(wines).where(inArray(wines.spaceId, ofRestaurant));
      await tx.delete(restaurants).where(eq(restaurants.id, r.id));
    });
  }
}
