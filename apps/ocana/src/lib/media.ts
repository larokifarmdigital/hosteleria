import type { ContentImage } from './queries';

export interface ImageVideo {
  url: string;
  mimeType: string;
}

/** Si la imagen es un vídeo, `asset.url` es su carátula y el vídeo viene aquí. */
export function videoOf(image: ContentImage | undefined): ImageVideo | undefined {
  const video = (image as { video?: Partial<ImageVideo> } | undefined)?.video;
  return video?.url ? { url: video.url, mimeType: video.mimeType ?? 'video/mp4' } : undefined;
}
