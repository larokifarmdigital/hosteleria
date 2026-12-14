import type { Restaurant, RestaurantRepository } from '@/core/restaurants';
import type { SpaceRepository } from '@/core/spaces';
import type { PublishedSite, PublishedSiteFiles } from '../domain';
import type { GetPublishedSiteUseCase } from './getPublishedSiteUseCase';

const reason = (err: unknown) => (err instanceof Error ? err.message : String(err));

/**
 * Lo que lee una web al compilar: el archivo de R2 y, solo si falta (o R2 falla), la BD.
 * Lo calculado de la BD se guarda para la próxima vez. Así compilar no despierta Neon.
 */
export class ReadPublicSiteUseCase {
  constructor(
    private readonly files: PublishedSiteFiles,
    private readonly compute: Pick<GetPublishedSiteUseCase, 'execute'>
  ) {}

  async execute(slug: string): Promise<PublishedSite> {
    const stored = await this.files.read(slug).catch(err => {
      console.warn('[public-site] no se pudo leer el archivo de', slug, reason(err));
      return null;
    });
    if (stored) return stored;
    const site = await this.compute.execute(slug);
    await this.files.write(slug, site).catch(err => console.warn('[public-site] no se pudo guardar', slug, reason(err)));
    return site;
  }
}

/**
 * Vuelve a escribir el archivo cuando cambia lo que la web enseña: va junto a cada aviso de
 * rebuild (publicar, la agenda, «Actualizar ahora», el cron) y siempre ANTES del aviso, para que
 * la compilación lea lo nuevo. Un restaurante sin publicar se queda sin archivo.
 */
export class RefreshPublicSiteFileUseCase {
  constructor(
    private readonly restaurants: RestaurantRepository,
    private readonly spaces: SpaceRepository,
    private readonly compute: Pick<GetPublishedSiteUseCase, 'execute'>,
    private readonly files: PublishedSiteFiles
  ) {}

  async forRestaurant(slug: string): Promise<void> {
    await this.refresh(await this.restaurants.findBySlug(slug));
  }

  async forSpace(spaceId: string): Promise<void> {
    const space = await this.spaces.findById(spaceId);
    if (space) await this.refresh(await this.restaurants.findById(space.restaurantId));
  }

  /** Red de seguridad del cron de la noche: reescribe los de todos los restaurantes. */
  async all(): Promise<{ written: number; failed: number }> {
    let written = 0, failed = 0;
    for (const r of await this.restaurants.listAccessibleBy(null)) {
      try { await this.refresh(r); if (r.publishedSnapshot) written++; }
      catch (err) { failed++; console.error('[public-site] no se pudo reescribir', r.slug, reason(err)); }
    }
    return { written, failed };
  }

  async remove(slug: string): Promise<void> {
    await this.files.remove(slug);
  }

  private async refresh(r: Restaurant | null): Promise<void> {
    if (!r) return;
    if (!r.publishedSnapshot) return this.files.remove(r.slug);
    await this.files.write(r.slug, await this.compute.execute(r.slug));
  }
}
