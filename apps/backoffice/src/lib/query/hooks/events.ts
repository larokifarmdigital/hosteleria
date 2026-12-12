'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { SiteEvent, SiteEventInput } from '@hosteleria/api-client';
import { api } from '../../api/browser';
import { useErrorToast } from '../../api/errorHandling';
import { qk } from '../keys';

// La agenda no pasa por «Publicar cambios»: sus escrituras no cambian lo que queda por publicar.
// Un evento publicado cambia la web al momento (sin «Publicar cambios»).
const meta = { keepsSiteChanges: true, changesWeb: true };

export function useEvents(restaurantSlug: string) {
  return useQuery({
    queryKey: qk.events.byRestaurant(restaurantSlug),
    queryFn: () => api.events.list(restaurantSlug),
    enabled: Boolean(restaurantSlug)
  });
}

function useEventMutation<T>(restaurantSlug: string, fn: (vars: T) => Promise<unknown>, { toast = true } = {}) {
  const qc = useQueryClient();
  const toastError = useErrorToast();
  return useMutation({
    mutationFn: fn,
    meta,
    onSettled: () => qc.invalidateQueries({ queryKey: qk.events.byRestaurant(restaurantSlug) }),
    // El diálogo enseña él mismo lo que falta para publicar.
    onError: toast ? toastError : undefined
  });
}

export function useCreateEvent(restaurantSlug: string) {
  return useEventMutation(restaurantSlug, (body: SiteEventInput) => api.events.create(restaurantSlug, body) as Promise<SiteEvent>, { toast: false });
}

export function useUpdateEvent(restaurantSlug: string, { toast = true } = {}) {
  return useEventMutation(restaurantSlug, ({ id, body }: { id: string; body: SiteEventInput }) => api.events.patch(restaurantSlug, id, body) as Promise<SiteEvent>, { toast });
}

export function useDeleteEvent(restaurantSlug: string) {
  return useEventMutation(restaurantSlug, (id: string) => api.events.delete(restaurantSlug, id));
}
