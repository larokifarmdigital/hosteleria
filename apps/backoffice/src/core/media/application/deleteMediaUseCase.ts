import type { MediaRepository } from '../domain/repositories/mediaRepository';
import type { MediaStorage } from '../domain/services/mediaStorage';
import { MediaNotFoundError, MediaHasReferencesError, objectKeysOf } from '../domain/models/media';

export class DeleteMediaUseCase {
  constructor(
    private readonly media: MediaRepository,
    private readonly storage: MediaStorage,
    /** Si la foto sale en alguna web publicada: aunque el borrador ya no la use, la web sí hasta publicar. */
    private readonly inPublishedSite: (id: string) => Promise<boolean> = async () => false
  ) {}

  async execute(id: string): Promise<void> {
    const m = await this.media.findById(id);
    if (!m) throw new MediaNotFoundError(id);

    const refs = await this.media.findReferences(id);
    const published = await this.inPublishedSite(id);
    if (refs.length > 0 || published) {
      const dishesCount = refs.filter(r => r.kind === 'dish').length;
      const spacesCount = new Set(refs.filter(r => r.kind === 'hero' || r.kind === 'gallery').map(r => r.refId)).size;
      throw new MediaHasReferencesError(
        dishesCount, spacesCount, refs.some(r => r.kind === 'restaurant'), published, refs.filter(r => r.kind === 'event').length
      );
    }

    // Primero el objeto, luego la fila: si el DELETE de R2 falla, la fila
    // queda y el admin puede reintentar. El orden inverso dejaría un
    // fantasma huérfano en R2 que ya nadie podría borrar.
    try {
      for (const key of objectKeysOf(m)) await this.storage.delete(key);
    } catch (err) {
      console.error('[media] R2 delete failed:', err);
    }
    await this.media.deleteById(id);
  }
}
