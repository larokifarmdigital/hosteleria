// Recomprime las fotos ya subidas de un restaurante (las que llegaron sin reducir,
// p. ej. cargadas por script). Cada foto se reescribe en el MISMO archivo y formato:
// su URL no cambia, así que la web publicada sigue funcionando sin volver a publicar.
//   pnpm media:optimize <slug>           → solo dice cuánto se ahorraría
//   pnpm media:optimize <slug> --apply   → lo hace (va contra el bucket y la BD de producción)
import { config } from 'dotenv';
config({ path: '.env.local' });

import { getEnv } from '@/core/shared';
import { DrizzleMediaRepository, R2MediaStorage, SharpImageOptimizer } from '@/core/media';

const slug = process.argv[2];
const apply = process.argv.includes('--apply');
if (!slug) {
  console.error('Uso: pnpm media:optimize <slug> [--apply]');
  process.exit(1);
}

const kb = (n: number) => `${Math.round(n).toLocaleString('es-ES')} KB`;

async function main() {
  const env = getEnv();
  const media = new DrizzleMediaRepository(env);
  const storage = new R2MediaStorage(env);
  const optimizer = new SharpImageOptimizer();

  const assets = (await media.list({ restaurantSlug: slug })).filter(m => m.mimeType.startsWith('image/'));
  let before = 0;
  let after = 0;
  for (const asset of assets) {
    const result = await optimizer.optimize(await storage.get(asset.r2Key), asset.mimeType, { keepFormat: true });
    if (!result) {
      console.log(`=  ${asset.name}: ${kb(asset.sizeKb)} (ya está bien)`);
      continue;
    }
    const newKb = Math.ceil(result.bytes.byteLength / 1024);
    before += asset.sizeKb;
    after += newKb;
    console.log(`${apply ? '✓' : '→'}  ${asset.name}: ${kb(asset.sizeKb)} → ${kb(newKb)} (${result.width}×${result.height})`);
    if (!apply) continue;
    await storage.put(asset.r2Key, result.bytes, result.mimeType);
    await media.replaceObject(asset.id, {
      r2Key: asset.r2Key, name: asset.name, mimeType: asset.mimeType,
      sizeKb: newKb, width: result.width, height: result.height
    });
  }
  const saved = before - after;
  console.log(`\n${assets.length} fotos; ${apply ? 'ahorrado' : 'se ahorrarían'} ${kb(saved)} (${kb(before)} → ${kb(after)}).`);
  if (!apply && saved > 0) console.log('Para hacerlo: pnpm media:optimize ' + slug + ' --apply');
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
