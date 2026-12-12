import { type I18nValue, DomainError } from '@/core/shared/domain';

export type MediaUsage = 'hero' | 'gallery' | 'dish' | 'unused';

export interface MediaAsset {
  readonly id: string;
  /** Null tras borrar el restaurant (FK ON DELETE SET NULL — el asset sobrevive huérfano). */
  readonly restaurantId: string | null;
  name: string;
  sizeKb: number;
  width: number | null;
  height: number | null;
  mimeType: string;
  /** Path completo en el bucket, p.ej. `casabella/2026/hero-01.webp`. */
  r2Key: string;
  usage: MediaUsage;
  hasAltText: boolean;
  altText: I18nValue;
  readonly createdAt: Date;
  /** Null mientras la subida no se ha confirmado: el objeto puede no existir en R2. */
  confirmedAt: Date | null;
  readonly uploadedBy: string | null;
}

export class MediaNotFoundError extends DomainError {
  readonly code = 'MEDIA_NOT_FOUND';
  readonly status = 404;
  constructor(_id: string) {
    super('El archivo no existe.');
    this.name = 'MediaNotFoundError';
  }
}
export class MediaHasReferencesError extends DomainError {
  readonly code = 'MEDIA_IN_USE';
  readonly status = 400;
  readonly dishesCount: number;
  readonly spacesCount: number;
  constructor(dishesCount: number, spacesCount: number, inRestaurant = false, inPublishedSite = false, eventsCount = 0) {
    const parts: string[] = [];
    if (dishesCount > 0) parts.push(`${dishesCount} plato${dishesCount === 1 ? '' : 's'}`);
    if (spacesCount > 0) parts.push(`${spacesCount} espacio${spacesCount === 1 ? '' : 's'}`);
    if (eventsCount > 0) parts.push(`${eventsCount} evento${eventsCount === 1 ? '' : 's'} de la agenda`);
    if (inRestaurant) parts.push('la ficha del restaurante');
    if (inPublishedSite) parts.push('la web publicada');
    const list = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} y ${parts[parts.length - 1]}` : parts[0];
    super(`No puedes borrar este archivo: lo usa${dishesCount + spacesCount + eventsCount > 1 || parts.length > 1 ? 'n' : ''} ${list}.`);
    this.name = 'MediaHasReferencesError';
    this.dishesCount = dishesCount;
    this.spacesCount = spacesCount;
  }
}
/** El PUT firmado nunca completó: R2 no tiene el objeto. */
export class MediaUploadMissingError extends DomainError {
  readonly code = 'UPLOAD_NOT_FOUND_IN_R2';
  readonly status = 400;
  constructor() {
    super('No se recibió el archivo en el bucket. Vuelve a intentarlo.');
    this.name = 'MediaUploadMissingError';
  }
}
/** El tamaño real en R2 difiere demasiado del declarado (truncado o manipulado). */
export class MediaUploadSizeMismatchError extends DomainError {
  readonly code = 'UPLOAD_SIZE_MISMATCH';
  readonly status = 400;
  constructor() {
    super('El archivo subido no coincide en tamaño o tipo con el que se pidió subir. Vuelve a intentarlo.');
    this.name = 'MediaUploadSizeMismatchError';
  }
}
/** Se intenta asignar a un plato o portada una imagen de otro restaurante. */
export class MediaNotInRestaurantError extends DomainError {
  readonly code = 'MEDIA_NOT_IN_RESTAURANT';
  readonly status = 400;
  constructor() {
    super('Esa imagen es de otro restaurante. Elige una de este.');
    this.name = 'MediaNotInRestaurantError';
  }
}

/** Dónde se usa una imagen. `use` solo viene cuando la usa la ficha del restaurante. */
export interface MediaReference {
  kind: 'hero' | 'gallery' | 'dish' | 'restaurant' | 'event';
  refId: string;
  use?: import('@/core/restaurants/domain').RestaurantMediaUse;
}

export const isVideoType = (mimeType: string) => mimeType.startsWith('video/');

/** La carátula de un vídeo vive junto a él en el bucket: `<nombre>.poster.jpg`. */
export function posterKeyOf(asset: Pick<MediaAsset, 'r2Key' | 'mimeType'>): string | null {
  return isVideoType(asset.mimeType) ? asset.r2Key.replace(/\.[^./]+$/, '') + '.poster.jpg' : null;
}

export function objectKeysOf(asset: Pick<MediaAsset, 'r2Key' | 'mimeType'>): string[] {
  const poster = posterKeyOf(asset);
  return poster ? [asset.r2Key, poster] : [asset.r2Key];
}

export class StorageQuotaExceededError extends DomainError {
  readonly code = 'STORAGE_QUOTA_EXCEEDED';
  readonly status = 409;
  constructor(usedMb: number, quotaMb: number) {
    super(`No queda espacio: este restaurante usa ${formatMb(usedMb)} de ${formatMb(quotaMb)}. Borra fotos o vídeos que ya no uses.`);
    this.name = 'StorageQuotaExceededError';
  }
}

function formatMb(mb: number): string {
  return mb >= 1024 ? `${(mb / 1024).toLocaleString('es-ES', { maximumFractionDigits: 1 })} GB` : `${Math.round(mb)} MB`;
}

export class VideoNotAllowedError extends DomainError {
  readonly code = 'VIDEO_NOT_ALLOWED';
  readonly status = 400;
  constructor() {
    super('Aquí solo va una foto. Los vídeos se ponen en la portada o en la galería de un espacio.');
    this.name = 'VideoNotAllowedError';
  }
}

export class AiNotConfiguredError extends DomainError {
  readonly code = 'AI_NOT_CONFIGURED';
  readonly status = 400;
  constructor() {
    super('La propuesta con IA no está configurada en este backoffice.');
    this.name = 'AiNotConfiguredError';
  }
}

export class AiFailedError extends DomainError {
  readonly code = 'AI_FAILED';
  readonly status = 400;
  constructor() {
    super('La IA no ha podido proponer una descripción. Vuelve a intentarlo o escríbela tú.');
    this.name = 'AiFailedError';
  }
}
