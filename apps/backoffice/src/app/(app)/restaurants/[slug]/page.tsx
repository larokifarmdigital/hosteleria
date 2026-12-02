import { notFound } from 'next/navigation';
import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import { ApiError } from '@hosteleria/api-client';
import { getQueryClient } from '@/lib/query/server';
import { getServerApi } from '@/lib/api/server';
import { requireUser } from '@/lib/auth/guards';
import { prefetchLanguages, prefetchMedia } from '@/lib/query/prefetch';
import { qk } from '@/lib/query/keys';
import { RestaurantHubPageClient } from './RestaurantHubPageClient';

interface Props {
  params: Promise<{ slug: string }>;
}

export const dynamic = 'force-dynamic';

export default async function RestaurantHubPage({ params }: Props) {
  const { slug } = await params;
  await requireUser();
  const qc = getQueryClient();
  const api = await getServerApi();

  // fetchQuery (no prefetch) para que el 404/403 propague a notFound() server-side.
  try {
    await Promise.all([
      prefetchLanguages(qc, api),
      qc.fetchQuery({ queryKey: qk.restaurants.detail(slug), queryFn: () => api.restaurants.get(slug) }),
      qc.fetchQuery({ queryKey: qk.spaces.byRestaurant(slug), queryFn: () => api.spaces.list(slug) }),
      // El estado de la web («Publicar cambios» o «Ver mi web») se ve nada más entrar.
      qc.prefetchQuery({ queryKey: qk.pendingTasks.byRestaurant(slug), queryFn: () => api.pendingTasks(slug) }),
      // La carta (sección por defecto) y los campos de foto los usan nada más entrar.
      prefetchMedia(qc, api, { restaurantSlug: slug }),
      qc.prefetchQuery({ queryKey: qk.siteChanges.byRestaurant(slug), queryFn: () => api.restaurants.changes(slug) })
    ]);
  } catch (err) {
    if (err instanceof ApiError && (err.status === 404 || err.status === 403)) notFound();
    throw err;
  }

  return (
    <HydrationBoundary state={dehydrate(qc)}>
      <RestaurantHubPageClient slug={slug} />
    </HydrationBoundary>
  );
}
