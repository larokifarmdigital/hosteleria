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

const slug = process.argv[2];
const serve = process.argv.includes('--serve');
if (!slug) {
  console.error('Uso: pnpm preview:site <slug> [--serve]');
  process.exit(1);
}

const container = buildContainer(getEnv());
const build = () => container.public.getDraftSite.execute(slug);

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
