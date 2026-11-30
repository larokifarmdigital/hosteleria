// Solo lectura. La respuesta de `GET /public/restaurants/:slug` tal como saldría si
// se publicara ahora (borrador de la ficha, de los espacios y la carta de hoy).
// Sirve para montar una web en local antes de publicar:
//   pnpm preview:site <slug>            → escribe preview-<slug>.json
//   pnpm preview:site <slug> --serve    → además lo sirve en http://localhost:4499/api
// y en la web: CONTENT_API_URL=http://localhost:4499/api
import { config } from 'dotenv';
config({ path: '.env.local' });

import fs from 'node:fs';
import http from 'node:http';
import { buildContainer } from '@/core/http/compositionRoot';
import { getEnv } from '@/core/shared';
import { buildPublishedSite, publishedSiteMediaIds, SiteSourcesLoader, type PublishedSiteSources } from '@/core/site';
import { DrizzleLegalPageRepository } from '@/core/legal';
import { RESTAURANT_CONTENT_KEYS, type Restaurant } from '@/core/restaurants';
import { SPACE_CONTENT_KEYS, type Space } from '@/core/spaces';

const slug = process.argv[2];
const serve = process.argv.includes('--serve');
if (!slug) {
  console.error('Uso: pnpm preview:site <slug> [--serve]');
  process.exit(1);
}

const pick = <T extends object>(obj: T, keys: readonly string[]) =>
  Object.fromEntries(keys.map(k => [k, (obj as Record<string, unknown>)[k]]));

function asIfPublished(src: PublishedSiteSources): PublishedSiteSources {
  const r = src.restaurant;
  const restaurant: Restaurant = {
    ...r,
    publishedSnapshot: {
      ...pick(r, RESTAURANT_CONTENT_KEYS),
      defaultLocaleCode: r.defaultLocaleCode,
      activeLocaleCodes: r.activeLocaleCodes
    } as Restaurant['publishedSnapshot']
  };
  const spaces: Space[] = src.spaces.map(s => ({
    ...s,
    publishedSnapshot: { ...pick(s, SPACE_CONTENT_KEYS), schedule: s.schedule } as Space['publishedSnapshot']
  }));
  return { ...src, restaurant, spaces };
}

async function build() {
  const env = getEnv();
  const c = buildContainer(env);
  const restaurant = await c.repos.restaurantsRepo.findBySlug(slug);
  if (!restaurant) throw new Error(`No existe el restaurante «${slug}»`);
  const loader = new SiteSourcesLoader(
    c.repos.spacesRepo, c.repos.dishesRepo, c.repos.winesRepo,
    new DrizzleLegalPageRepository(env), c.repos.mediaRepo, c.repos.languagesRepo
  );
  const sources = asIfPublished(await loader.load(restaurant));
  const media = await c.repos.mediaRepo.findByIds(publishedSiteMediaIds(sources));
  const site = buildPublishedSite(sources, media, env.R2_PUBLIC_URL);
  if (!site) throw new Error('No se ha podido construir la web');
  return site;
}

const site = await build();
const out = `preview-${slug}.json`;
fs.writeFileSync(out, JSON.stringify(site, null, 2));
console.log(`✓ ${out}: ${site.spaces.length} espacios, ${Object.keys(site.media).length} fotos`);

if (serve) {
  http.createServer(async (req, res) => {
    if (req.url?.split('?')[0] !== `/api/public/restaurants/${slug}`) {
      res.writeHead(404).end();
      return;
    }
    // Se recalcula en cada petición: lo que cambies en el backoffice sale en el siguiente build.
    const fresh = await build().catch(err => ({ error: String(err) }));
    res.writeHead('error' in fresh ? 500 : 200, { 'content-type': 'application/json' }).end(JSON.stringify(fresh));
  }).listen(4499, () => console.log('→ http://localhost:4499/api (CONTENT_API_URL)'));
}
