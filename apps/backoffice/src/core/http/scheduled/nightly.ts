import { getContainer } from '../compositionRoot';
import { runBackup } from './backup';
import { runCleanup } from './cleanup';

const reason = (err: unknown) => (err instanceof Error ? err.message : String(err));

/**
 * Las tareas de la noche juntas: cada vez que algo consulta Neon, la BD se despierta y se queda
 * encendida unos 5 minutos, así que una sola ejecución gasta la mitad que dos separadas.
 * Una tarea que falla no impide las demás.
 */
export async function runNightly() {
  const backup = await runBackup().catch(err => ({ error: reason(err) }));
  const cleanup = await runCleanup().catch(err => ({ error: reason(err) }));
  // Red de seguridad: si algún cambio de la web no reescribió su archivo en R2, queda al día cada noche.
  const siteFiles = await getContainer().public.refreshSiteFile.all().catch(err => ({ error: reason(err) }));
  const result = { backup, cleanup, siteFiles };
  console.log('[cron:nightly]', JSON.stringify(result));
  return result;
}
