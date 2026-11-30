'use client';

import { MB, MEDIA_LIMITS } from '@/core/shared/domain';
import { formatFileSize, type ImageSize } from './imageChecks';

const LIMITS = MEDIA_LIMITS.video;
const STORED_TYPES: readonly string[] = LIMITS.storedTypes;

export interface PreparedVideo {
  file: File;
  poster: Blob;
  size: ImageSize;
  seconds: number;
  /** Peso original en bytes, si se ha comprimido. */
  reducedFrom?: number;
}

export type VideoResult = { ok: true; video: PreparedVideo } | { ok: false; blocker: string };

const fail = (blocker: string): VideoResult => ({ ok: false, blocker });

/** Comprime a MP4 H.264, saca la carátula y valida duración y peso; sin compresión solo sube si ya cumple. */
export async function prepareVideo(
  file: File,
  { onProgress, signal }: { onProgress?: (fraction: number) => void; signal?: AbortSignal } = {}
): Promise<VideoResult> {
  if (file.size > LIMITS.maxInputMb * MB) {
    return fail(`Pesa ${formatFileSize(file.size / 1024)} y el máximo son ${LIMITS.maxInputMb} MB.`);
  }

  const mb = await import('mediabunny');
  const input = new mb.Input({ source: new mb.BlobSource(file), formats: mb.ALL_FORMATS });
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track) return fail('No se encuentra la imagen de este vídeo. Prueba a exportarlo de nuevo en MP4.');
    const seconds = await input.computeDuration();
    if (seconds > LIMITS.maxSeconds + 0.5) {
      return fail(`Dura ${formatSeconds(seconds)} y el máximo es ${formatSeconds(LIMITS.maxSeconds)}. Recórtalo antes de subirlo.`);
    }

    const source = { width: track.displayWidth, height: track.displayHeight };
    const target = fitShortSide(source, LIMITS.maxShortSidePx);
    const poster = await posterOf(mb, track, seconds);
    if (!poster) return fail('No se ha podido leer este vídeo. Prueba a exportarlo de nuevo en MP4.');

    const canCompress = typeof VideoEncoder !== 'undefined'
      && await mb.canEncodeVideo('avc', { ...target, quality: new mb.Quality({ bitrate: LIMITS.videoBitrate }) }).catch(() => false);

    if (canCompress) {
      const output = new mb.Output({ format: new mb.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new mb.BufferTarget() });
      const conversion = await mb.Conversion.init({
        input,
        output,
        video: { codec: 'avc', ...target, fit: 'fill', quality: new mb.Quality({ bitrate: LIMITS.videoBitrate, bitrateMode: 'variable' }), forceTranscode: true },
        audio: { codec: 'aac', quality: new mb.Quality({ bitrate: LIMITS.audioBitrate }) },
        showWarnings: false
      });
      if (conversion.isValid) {
        conversion.onProgress = p => onProgress?.(p);
        const abort = () => void conversion.cancel();
        signal?.addEventListener('abort', abort, { once: true });
        try {
          await conversion.execute();
        } finally {
          signal?.removeEventListener('abort', abort);
        }
        const buffer = output.target.buffer;
        if (buffer && buffer.byteLength < file.size) {
          const name = `${file.name.replace(/\.[^.]+$/, '')}.mp4`;
          return checkStored({ file: new File([buffer], name, { type: 'video/mp4' }), poster, size: target, seconds, reducedFrom: file.size });
        }
      }
    }

    // Sin compresión: vale si ya es un formato de la web y pesa lo permitido.
    if (!STORED_TYPES.includes(file.type)) {
      return fail('Este navegador no puede preparar este vídeo. Ábrelo en Chrome o exporta el vídeo en MP4.');
    }
    return checkStored({ file, poster, size: source, seconds });
  } catch (err) {
    if (signal?.aborted) return fail('Cancelado.');
    console.error('[video] prepare failed', err);
    return fail('No se ha podido preparar este vídeo. Prueba a exportarlo de nuevo en MP4.');
  } finally {
    input.dispose();
  }
}

function checkStored(video: PreparedVideo): VideoResult {
  if (video.file.size > LIMITS.maxStoredMb * MB) {
    return fail(`Aun comprimido pesa ${formatFileSize(video.file.size / 1024)} y el máximo son ${LIMITS.maxStoredMb} MB. Súbelo más corto.`);
  }
  return { ok: true, video };
}

/** Reduce manteniendo la proporción; medidas pares, que es lo que pide H.264. */
function fitShortSide({ width, height }: ImageSize, maxShort: number): ImageSize {
  const scale = Math.min(1, maxShort / Math.min(width, height));
  const even = (n: number) => Math.max(2, Math.round((n * scale) / 2) * 2);
  return { width: even(width), height: even(height) };
}

/** La carátula: un fotograma a un segundo del inicio (el primero suele salir negro). */
async function posterOf(mb: typeof import('mediabunny'), track: import('mediabunny').InputVideoTrack, seconds: number): Promise<Blob | null> {
  const sink = new mb.CanvasSink(track, { width: Math.min(LIMITS.posterWidthPx, track.displayWidth), poolSize: 1 });
  const frame = await sink.getCanvas(Math.min(1, seconds / 2));
  if (!frame) return null;
  const canvas = frame.canvas;
  if ('convertToBlob' in canvas) return canvas.convertToBlob({ type: 'image/jpeg', quality: MEDIA_LIMITS.image.quality });
  return new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', MEDIA_LIMITS.image.quality));
}

export function formatSeconds(seconds: number): string {
  const s = Math.round(seconds);
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min${s % 60 ? ` ${s % 60} s` : ''}`;
}
