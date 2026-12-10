import { Hono } from 'hono';
import { cacheHeaders, noCache } from '../middleware/cache';
import { verifyPreviewToken } from '@/core/site';
import { HTTPException } from 'hono/http-exception';
import type { AppBindings } from '../types';

/**
 * Lectura pública, sin sesión: lo que una landing necesita para construirse.
 * Solo sale lo publicado. Montadas en `/public`.
 */
export function createPublicRoutes() {
  const app = new Hono<AppBindings>();

  // Borrador sin sesión: token firmado por restaurante, con caducidad; sin caché.
  app.get('/preview/restaurants/:slug', noCache, async (c) => {
    const slug = c.req.param('slug');
    const container = c.get('container');
    if (!verifyPreviewToken(c.req.query('token'), slug, container.config.previewSecret)) {
      throw new HTTPException(401, { message: 'PREVIEW_TOKEN_INVALID' });
    }
    c.header('X-Robots-Tag', 'noindex, nofollow');
    return c.json(await container.public.getDraftSite.execute(slug));
  });

  // Siempre se revalida: el build que sigue a publicar no puede recibir una
  // copia vieja. Con ETag, si nada cambió la respuesta es un 304 sin cuerpo.
  app.use('/restaurants/*', cacheHeaders({ maxAge: 0, scope: 'public' }));

  app.get('/restaurants/:slug', async (c) => {
    const site = await c.get('container').public.getSite.execute(c.req.param('slug'));
    return c.json(site);
  });

  return app;
}
