import type { MediaRepository } from '../domain/repositories/mediaRepository';
import type { MediaStorage } from '../domain/services/mediaStorage';
import type { AltTextSuggester } from '../domain/services/altTextSuggester';
import { AiFailedError, AiNotConfiguredError, MediaNotFoundError, posterKeyOf } from '../domain/models/media';

/** Solo propone: quien describe la foto la revisa y la guarda. */
export class SuggestAltTextUseCase {
  constructor(
    private readonly media: MediaRepository,
    private readonly storage: MediaStorage,
    private readonly suggester: AltTextSuggester | null
  ) {}

  get available(): boolean {
    return this.suggester !== null;
  }

  async execute(mediaId: string, locales: string[]): Promise<Record<string, string>> {
    if (!this.suggester) throw new AiNotConfiguredError();
    const asset = await this.media.findById(mediaId);
    if (!asset || !asset.confirmedAt) throw new MediaNotFoundError(mediaId);

    // De un vídeo se describe su carátula.
    const poster = posterKeyOf(asset);
    const bytes = await this.storage.get(poster ?? asset.r2Key);
    const mimeType = poster ? 'image/jpeg' : asset.mimeType;

    let proposal: Record<string, string>;
    try {
      proposal = await this.suggester.suggest({ bytes, mimeType }, locales);
    } catch (err) {
      console.error('[media] alt suggestion failed:', mediaId, err);
      throw new AiFailedError();
    }
    const result = Object.fromEntries(locales.map(code => [code, proposal[code]?.trim() ?? '']));
    if (Object.values(result).every(text => !text)) throw new AiFailedError();
    return result;
  }
}
