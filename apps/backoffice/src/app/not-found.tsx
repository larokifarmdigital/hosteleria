import { NotFoundView } from '@/components/shared/NotFoundView';
import { getSessionUser } from '@/lib/api/server';

// Las direcciones que no existen fuera del backoffice llegan aquí, con sesión o sin ella.
export default async function NotFound() {
  const user = await getSessionUser().catch(() => null);
  return (
    <main className="mx-auto grid min-h-screen w-full max-w-[1100px] place-items-center p-4 sm:p-6">
      <div className="w-full"><NotFoundView signedIn={Boolean(user)} search={false} /></div>
    </main>
  );
}
