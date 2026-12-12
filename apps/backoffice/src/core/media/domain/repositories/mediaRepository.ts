import type { MediaAsset, MediaReference, MediaUsage } from '../models/media';
import type { I18nValue } from '@/core/shared/domain';

/**
 * Metadata del asset. El binario vive en R2 y se maneja aparte vía
 * `MediaStorage` (en `domain/services/`) — no confundir.
 */
export interface MediaRepository {
  findById(id: string): Promise<MediaAsset | null>;
  findByIds(ids: string[]): Promise<MediaAsset[]>;
  /** Solo subidas confirmadas. */
  list(filters?: {
    restaurantSlug?: string;
    /** Si ya se tiene, evita buscar el restaurante por el slug. */
    restaurantId?: string;
    usage?: MediaUsage;
    missingAlt?: boolean;
  }): Promise<MediaAsset[]>;

  /** INSERT previo al PUT a R2 — reserva el `mediaId` que el browser usa. */
  createPending(input: {
    restaurantId: string;
    name: string;
    sizeKb: number;
    mimeType: string;
    r2Key: string;
    uploadedBy: string | null;
  }): Promise<MediaAsset>;

  confirmUpload(id: string, patch: {
    width?: number;
    height?: number;
    altText?: I18nValue;
  }): Promise<MediaAsset>;

  /** Incluye lo que aún se está subiendo. */
  usedKb(restaurantId: string): Promise<number>;

  /** Tras recomprimir: el archivo pasa a ser otro objeto del bucket. */
  replaceObject(id: string, patch: Pick<MediaAsset, 'r2Key' | 'name' | 'mimeType' | 'sizeKb' | 'width' | 'height'>): Promise<void>;

  update(id: string, patch: Partial<Pick<MediaAsset,
    'usage' | 'hasAltText' | 'altText'
  >>): Promise<void>;

  deleteById(id: string): Promise<void>;

  /** Subidas que se pidieron antes de `before` y nunca se confirmaron. */
  listUnconfirmedBefore(before: Date): Promise<MediaAsset[]>;

  /** Pre-check para delete: no borramos un asset referenciado desde ningún lado. */
  /** Cuenta también lo publicado: una foto que sigue en la web no se borra. */
  findReferences(id: string): Promise<MediaReference[]>;
}
