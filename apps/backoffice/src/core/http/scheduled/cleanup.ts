import { lt } from 'drizzle-orm';
import { getDb, getEnv } from '@/core/shared';
import { sessions } from '@/core/shared/infrastructure/drizzle/schema';
import { cleanupStaleRateLimits } from '../middleware/rate-limit';
import { DrizzleMediaRepository, R2MediaStorage, CleanupUnconfirmedMediaUseCase } from '@/core/media';
import { addDays, wallClock } from '@/core/events';
import { getContainer } from '../compositionRoot';

/**
 * Las webs son estáticas: un evento que terminó sigue en el HTML hasta el siguiente
 * build (el navegador ya lo esconde). Se regenera la web de quien tuvo uno ayer o hoy de madrugada.
 */
async function rebuildSitesWithEndedEvents(now: Date): Promise<number> {
  const container = getContainer();
  const today = wallClock(now).date;
  const ids = await container.repos.eventsRepo.restaurantIdsWithEventsEndedBetween(addDays(today, -1), today);
  let requested = 0;
  for (const id of ids) {
    const r = await container.repos.restaurantsRepo.findById(id);
    if (!r) continue;
    const pending = await container.public.requestRebuild.prepareForRestaurant(r.slug);
    // El archivo que lee la web, antes del aviso: así la agenda ya sale sin el evento terminado.
    await container.public.refreshSiteFile.forRestaurant(r.slug);
    if (!pending) continue;
    await container.public.requestRebuild.deliver(pending);
    requested++;
  }
  return requested;
}

export async function runCleanup() {
  const env = getEnv();
  const db = getDb(env.DATABASE_URL);
  const now = new Date();

  const deletedSessions = await db
    .delete(sessions)
    .where(lt(sessions.expiresAt, now))
    .returning({ id: sessions.id });

  const deletedRateLimits = await cleanupStaleRateLimits();

  const deletedUploads = await new CleanupUnconfirmedMediaUseCase(
    new DrizzleMediaRepository(env),
    new R2MediaStorage(env)
  ).execute(now);

  // Un fallo aquí no debe impedir el resto de la limpieza.
  const rebuiltForEvents = await rebuildSitesWithEndedEvents(now).catch(err => {
    console.error('[cron:cleanup] eventos:', err instanceof Error ? err.message : err);
    return -1;
  });

  const result = {
    rebuiltForEvents,
    deletedSessions: deletedSessions.length,
    deletedRateLimits,
    deletedUploads,
    ranAt: now.toISOString()
  };
  console.log('[cron:cleanup]', result);
  return result;
}
