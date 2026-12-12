'use client';

import { keepPreviousData, useQueries, useQuery } from '@tanstack/react-query';
import { api } from '../../api/browser';
import { qk } from '../keys';

// Cualquier guardado la invalida (MutationCache), así que no hace falta que caduque pronto: cada
// cálculo cuesta varias consultas a la base de datos. Lo que cambie otra persona llega en 5 minutos.
const options = (restaurantSlug: string, stamp = 0) => ({
  queryKey: qk.pendingTasks.byRestaurant(restaurantSlug, stamp),
  queryFn: () => api.pendingTasks(restaurantSlug),
  enabled: Boolean(restaurantSlug),
  staleTime: 5 * 60_000,
  placeholderData: keepPreviousData
});

/** `stamp`: cámbialo cuando el contenido cambie en esta misma pantalla, para volver a preguntar. */
export function usePendingTasks(restaurantSlug: string, stamp = 0) {
  return useQuery(options(restaurantSlug, stamp));
}

export function usePendingTasksOf(restaurantSlugs: string[]) {
  return useQueries({ queries: restaurantSlugs.map(slug => options(slug)) });
}
