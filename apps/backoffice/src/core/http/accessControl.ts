import { HTTPException } from 'hono/http-exception';
import { MediaNotFoundError, MediaNotInRestaurantError, VideoNotAllowedError, isVideoType } from '@/core/media';
import type { Context } from 'hono';
import type { AppBindings } from './types';

/** Para rutas sin `:slug` en la URL (dishes/wines/media). `null` = admin. */
export async function allowedSpaceIds(c: Context<AppBindings>): Promise<Set<string> | null> {
  const user = c.get('user')!;
  if (user.role === 'admin') return null;

  const { usersRepo, spacesRepo } = c.get('container').repos;
  const restaurantIds = await usersRepo.listRestaurantIds(user.id);
  // Solo los ids de los espacios: leer espacios con horario por cada petición a la carta costaba mucho.
  return new Set(await spacesRepo.listIdsByRestaurantIds(restaurantIds));
}

export async function assertSpaceAccess(c: Context<AppBindings>, spaceId: string): Promise<void> {
  const allowed = await allowedSpaceIds(c);
  if (allowed === null) return;
  if (!allowed.has(spaceId)) throw new HTTPException(403, { message: 'SPACE_FORBIDDEN' });
}

/** Los vídeos solo van en portada y galería de un espacio: es lo único que la web sabe pintar. */
export async function assertMediaInRestaurant(
  c: Context<AppBindings>, mediaId: string, restaurantId: string, { allowVideo = false }: { allowVideo?: boolean } = {}
): Promise<void> {
  const media = await c.get('container').repos.mediaRepo.findById(mediaId);
  if (!media || !media.confirmedAt) throw new MediaNotFoundError(mediaId);
  if (media.restaurantId !== restaurantId) throw new MediaNotInRestaurantError();
  if (!allowVideo && isVideoType(media.mimeType)) throw new VideoNotAllowedError();
}
