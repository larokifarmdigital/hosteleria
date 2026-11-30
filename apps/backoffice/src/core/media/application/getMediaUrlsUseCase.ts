import type { MediaRepository } from '../domain/repositories/mediaRepository';

/** Las fotos sin confirmar no salen. */
export class GetMediaUrlsUseCase {
  constructor(private readonly media: MediaRepository, private readonly publicBaseUrl: string) {}

  async execute(ids: string[]): Promise<Record<string, string>> {
    const unique = [...new Set(ids.filter(Boolean))];
    if (unique.length === 0) return {};
    const base = this.publicBaseUrl.replace(/\/$/, '');
    const assets = await this.media.findByIds(unique);
    return Object.fromEntries(assets.filter(a => a.confirmedAt).map(a => [a.id, `${base}/${a.r2Key}`]));
  }
}
