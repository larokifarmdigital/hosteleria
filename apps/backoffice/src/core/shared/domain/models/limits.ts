/** Límites del producto: los leen el editor y el api; se cambian solo aquí. */

export const MEDIA_LIMITS = {
  storagePerRestaurantMb: 1536,

  image: {
    types: ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif'],
    // Lo que se puede elegir; antes de subirla se reduce y se guarda como mucho `maxStoredMb`.
    maxInputMb: 40,
    maxStoredMb: 10,
    // 2400 px: de sobra para una portada retina.
    maxSidePx: 2400,
    quality: 0.82,
    skipBelowKb: 500,
    heavyKb: 2000
  },

  video: {
    types: ['video/mp4', 'video/quicktime', 'video/webm'],
    // QuickTime se recomprime a MP4; solo estos dos se guardan.
    storedTypes: ['video/mp4', 'video/webm'],
    maxSeconds: 60,
    maxInputMb: 150,
    // 60 s a `videoBitrate` son unos 30 MB.
    maxStoredMb: 50,
    // 1080 = Full HD, también en vídeos verticales.
    maxShortSidePx: 1080,
    videoBitrate: 4_000_000,
    audioBitrate: 128_000,
    posterWidthPx: 1280
  }
} as const;

export const CONTENT_LIMITS = {
  aboutPhotos: 3,
  groupFeatures: 6,
  groupHighlights: 12,
  faqItems: 40,
  homeBlocks: 12,
  galleryItems: 60,
  shiftsPerDay: 3
} as const;

export const MB = 1024 * 1024;
