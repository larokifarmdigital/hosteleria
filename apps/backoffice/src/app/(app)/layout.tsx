import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import { AppHeader } from '@/components/layout/AppHeader';
import { AppSidebar } from '@/components/layout/AppSidebar';
import { requireUser } from '@/lib/auth/guards';
import { getServerApi } from '@/lib/api/server';
import { getQueryClient } from '@/lib/query/server';
import { prefetchRestaurants } from '@/lib/query/prefetch';
import { qk } from '@/lib/query/keys';
import { appearanceCss } from '@/lib/appearance';
import { AppearanceProvider } from '@/components/appearance/AppearanceProvider';
import { PageEnter } from '@/components/motion/PageEnter';

export const dynamic = 'force-dynamic';

export default async function AppLayout({
  children
}: {
  children: React.ReactNode;
}) {
  const user = await requireUser();

  // Sesión y restaurantes van hidratados: la cabecera depende del rol y de
  // cuántos restaurantes tiene el usuario, y no debe parpadear al cargar.
  const qc = getQueryClient();
  qc.setQueryData(qk.auth.session(), user);
  await prefetchRestaurants(qc, await getServerApi());

  return (
    <HydrationBoundary state={dehydrate(qc)}>
      <style id="appearance-css" dangerouslySetInnerHTML={{ __html: appearanceCss(user.appearance) }} />
      <AppearanceProvider initial={user.appearance}>
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-[10px] focus:bg-[color:var(--color-surface)] focus:px-4 focus:py-3 focus:text-[14px] focus:font-semibold focus:text-[color:var(--color-accent)] focus:shadow-[var(--shadow-md)]"
      >
        Saltar al contenido
      </a>
      <div className="flex min-h-screen">
        <AppSidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <AppHeader />
          <main id="contenido" tabIndex={-1} className="min-w-0 flex-1 p-4 outline-none md:p-6 lg:p-8">
            <PageEnter>{children}</PageEnter>
          </main>
        </div>
      </div>
      </AppearanceProvider>
    </HydrationBoundary>
  );
}
