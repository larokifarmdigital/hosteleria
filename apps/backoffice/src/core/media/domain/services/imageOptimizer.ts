export interface OptimizedImage {
  bytes: Uint8Array;
  mimeType: string;
  extension: string;
  width: number;
  height: number;
}

/** Reduce y recomprime una foto. `null` si no se gana peso o no se puede leer. */
export interface ImageOptimizer {
  optimize(input: Uint8Array, mimeType: string, options?: {
    /** Recomprime en el mismo formato (para no cambiar la URL de una foto ya publicada). */
    keepFormat?: boolean;
  }): Promise<OptimizedImage | null>;
}
