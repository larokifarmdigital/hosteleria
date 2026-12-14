'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { DailyMenuContent } from '@hosteleria/api-client';
import { api } from '../../api/browser';
import { useErrorToast } from '../../api/errorHandling';
import { qk } from '../keys';

export function useDailyMenu(restaurantSlug: string, spaceId: string | undefined) {
  return useQuery({
    queryKey: qk.dailyMenu.bySpace(restaurantSlug, spaceId ?? ''),
    queryFn: () => api.dailyMenu.get(restaurantSlug, spaceId!),
    enabled: Boolean(restaurantSlug && spaceId)
  });
}

export function useSaveDailyMenu(restaurantSlug: string, spaceId: string) {
  const qc = useQueryClient();
  const toastError = useErrorToast();
  return useMutation({
    mutationFn: (body: DailyMenuContent) => api.dailyMenu.put(restaurantSlug, spaceId, body),
    onSuccess: data => qc.setQueryData(qk.dailyMenu.bySpace(restaurantSlug, spaceId), data),
    onError: toastError
  });
}
