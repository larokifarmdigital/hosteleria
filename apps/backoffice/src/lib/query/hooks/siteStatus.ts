'use client';

import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/browser';
import { useErrorToast } from '../../api/errorHandling';
import { qk } from '../keys';

/**
 * ¿Enseña la web lo último publicado? Se vuelve a preguntar tras lo que cambia la web
 * (mutaciones con `meta.changesWeb`) y, mientras la web se está actualizando, cada 15 s.
 */
export function useSiteStatus(restaurantSlug: string) {
  const query = useQuery({
    queryKey: qk.siteStatus.byRestaurant(restaurantSlug),
    queryFn: () => api.siteStatus(restaurantSlug),
    enabled: Boolean(restaurantSlug),
    staleTime: 30_000,
    refetchInterval: q => (q.state.data?.state === 'updating' ? 15_000 : false)
  });
  const { refetch } = query;
  // Solo lo que cambia la web (publicar, un evento publicado) la vuelve a preguntar: cada pregunta
  // monta la web publicada entera, y el guardado automático no la cambia.
  const qc = useQueryClient();
  useEffect(() => {
    if (!restaurantSlug) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const unsubscribe = qc.getMutationCache().subscribe(event => {
      if (event.type !== 'updated' || event.mutation.state.status !== 'success' || !event.mutation.meta?.changesWeb) return;
      // El aviso a la web sale al guardar: se espera un momento antes de mirar.
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => { void refetch(); }, 1500);
    });
    return () => { unsubscribe(); if (timer) clearTimeout(timer); };
  }, [qc, restaurantSlug, refetch]);
  return query;
}

export function useRebuildSite(restaurantSlug: string) {
  const qc = useQueryClient();
  const toastError = useErrorToast();
  return useMutation({
    mutationFn: () => api.rebuildSite(restaurantSlug),
    onSuccess: site => qc.setQueryData(qk.siteStatus.byRestaurant(restaurantSlug), site),
    onError: toastError
  });
}
