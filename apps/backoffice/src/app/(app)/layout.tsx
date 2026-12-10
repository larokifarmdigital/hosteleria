import { cookies } from 'next/headers';
import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import { AppHeader, BottomNav } from '@/components/layout/AppHeader';
import { requireUser } from '@/lib/auth/guards';
import { getServerApi } from '@/lib/api/server';
import { getQueryClient } from '@/lib/query/server';
import { prefetchRestaurants } from '@/lib/query/prefetch';
import { qk } from '@/lib/query/keys';
import { THEME_COOKIE, appearanceCss, themeOf } from '@/lib/appearance';
import { AppearanceProvider } from '@/components/appearance/AppearanceProvider';
import { PageEnter } from '@/components/motion/PageEnter';
import { NavProgress } from '@/components/layout/NavProgress';
import { NavWarmup } from '@/components/layout/NavWarmup';

export const dynamic = 'force-dynamic';

export default async function AppLayout({
  children
}: {
  children: React.ReactNode;
}) {
  const user = await requireUser();
  const saved = (await cookies()).get(THEME_COOKIE)?.value;
  const appearance = { theme: themeOf(saved ? { theme: saved as never } : user.appearance) };

  // Sesión y restaurantes van hidratados: la cabecera depende del rol y de
  // cuántos restaurantes tiene el usuario, y no debe parpadear al cargar.
  const qc = getQueryClient();
  qc.setQueryData(qk.auth.session(), user);
  await prefetchRestaurants(qc, await getServerApi());

  return (
    <HydrationBoundary state={dehydrate(qc)}>
      <style id="appearance-css" dangerouslySetInnerHTML={{ __html: appearanceCss(appearance) }} />
      <AppearanceProvider initial={appearance}>
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-[10px] focus:bg-[color:var(--color-surface)] focus:px-4 focus:py-3 focus:text-[14px] focus:font-semibold focus:text-[color:var(--color-accent-fg)] focus:shadow-[var(--shadow-md)]"
      >
        Saltar al contenido
      </a>
      <NavProgress />
      <NavWarmup />
      <div className="flex min-h-screen flex-col">
        <AppHeader />
        <main id="contenido" tabIndex={-1} className="mx-auto w-full min-w-0 max-w-[1480px] flex-1 p-4 pb-[calc(84px+env(safe-area-inset-bottom))] outline-none sm:pb-4 md:p-6 lg:p-8">
          <PageEnter>{children}</PageEnter>
        </main>
        <BottomNav />
      </div>
      </AppearanceProvider>
    </HydrationBoundary>
  );
}
