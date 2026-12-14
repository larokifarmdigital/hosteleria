import type { Env } from '@/core/shared';
import { R2Client } from '@/core/media';
import type { PublishedSite, PublishedSiteFiles } from '../domain';

/** Fuera de las carpetas de fotos de cada restaurante (`<slug>/…`). */
const keyOf = (slug: string) => `_sites/${slug}.json`;

/** `PublishedSiteFiles` en el bucket de las fotos: es contenido ya público. */
export class R2PublishedSiteFiles implements PublishedSiteFiles {
  private readonly r2: R2Client;

  constructor(env: Pick<Env, 'R2_ACCOUNT_ID' | 'R2_ACCESS_KEY_ID' | 'R2_SECRET_ACCESS_KEY' | 'R2_BUCKET'>) {
    this.r2 = new R2Client(env);
  }

  async read(slug: string): Promise<PublishedSite | null> {
    const bytes = await this.r2.getIfExists(keyOf(slug));
    return bytes ? (JSON.parse(new TextDecoder().decode(bytes)) as PublishedSite) : null;
  }

  async write(slug: string, site: PublishedSite): Promise<void> {
    await this.r2.put(keyOf(slug), JSON.stringify(site), { contentType: 'application/json' });
  }

  async remove(slug: string): Promise<void> {
    await this.r2.delete(keyOf(slug));
  }
}
