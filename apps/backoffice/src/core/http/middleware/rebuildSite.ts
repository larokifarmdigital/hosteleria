import { createMiddleware } from 'hono/factory';
import type { Context } from 'hono';
import type { AppBindings } from '../types';

/**
 * Pide regenerar la landing. La petición queda apuntada antes de responder; el
 * aviso al proveedor, que puede tardar segundos, sale después si la app se montó
 * con `defer`. Sin él (pruebas) se espera a la llamada.
 */
export async function requestSiteRebuild(c: Context<AppBindings>, scope: { spaceId?: string; restaurantSlug?: string }): Promise<void> {
  const { requestRebuild: rebuild, refreshSiteFile } = c.get('container').public;
  const pending = scope.spaceId
    ? await rebuild.prepareForSpace(scope.spaceId)
    : scope.restaurantSlug ? await rebuild.prepareForRestaurant(scope.restaurantSlug) : null;

  // Primero el archivo que lee la web (R2) y después el aviso: la compilación debe leer lo nuevo.
  // Aunque no haya aviso (sin hook), el archivo se pone al día.
  const run = async () => {
    await (scope.spaceId ? refreshSiteFile.forSpace(scope.spaceId) : scope.restaurantSlug ? refreshSiteFile.forRestaurant(scope.restaurantSlug) : undefined)
      ?.catch(err => console.error('[rebuild] no se pudo guardar lo publicado:', err instanceof Error ? err.message : err));
    if (pending) await rebuild.deliver(pending);
  };

  const defer = c.get('defer');
  if (!defer) return run();
  defer(() => run().catch(err => console.error('[rebuild] no se pudo avisar a la web:', err instanceof Error ? err.message : err)));
}

/**
 * Tras una escritura que ha ido bien, pide regenerar la landing si la ruta lo
 * marcó con `c.set('rebuild', …)`. Un fallo aquí no rompe la escritura, que ya está hecha.
 */
export const rebuildSiteAfterWrite = createMiddleware<AppBindings>(async (c, next) => {
  await next();
  const scope = c.get('rebuild');
  if (!scope || c.req.method === 'GET' || !c.res.ok) return;
  try {
    await requestSiteRebuild(c, scope);
  } catch (err) {
    console.error('[rebuild] no se pudo pedir el rebuild:', err instanceof Error ? err.message : err);
  }
});
