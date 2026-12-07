'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Dish, DishKind, ApiClient, I18nString } from '@hosteleria/api-client';
import { api } from '../../api/browser';
import { useErrorToast } from '../../api/errorHandling';
import { qk } from '../keys';

type ListFilters = { restaurantSlug?: string; categoryId?: string; missingLocale?: string; kind?: DishKind };
type CreateInput = Parameters<ApiClient['dishes']['create']>[0];
type PatchInput = Parameters<ApiClient['dishes']['patch']>[1];

export function useDishes(filters?: ListFilters) {
  return useQuery({ queryKey: qk.dishes.list(filters), queryFn: () => api.dishes.list(filters) });
}

export function useDish(id: string) {
  return useQuery({
    queryKey: qk.dishes.detail(id),
    queryFn: () => api.dishes.get(id),
    enabled: Boolean(id)
  });
}

export function useCreateDish() {
  const qc = useQueryClient();
  const toastError = useErrorToast();
  return useMutation({
    mutationFn: (body: CreateInput) => api.dishes.create(body),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.dishes.all }),
    onError: toastError
  });
}

export function usePatchDish(id: string) {
  const qc = useQueryClient();
  const toastError = useErrorToast();
  return useMutation({
    mutationFn: (body: PatchInput) => api.dishes.patch(id, body),
    onMutate: async (body) => {
      await qc.cancelQueries({ queryKey: qk.dishes.detail(id) });
      const prev = qc.getQueryData<Dish>(qk.dishes.detail(id));
      qc.setQueryData<Dish>(qk.dishes.detail(id), (old) =>
        old ? { ...old, ...body } as Dish : old
      );
      return { prev };
    },
    onError: (err, _b, ctx) => {
      if (ctx?.prev) qc.setQueryData(qk.dishes.detail(id), ctx.prev);
      toastError(err);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: qk.dishes.all })
  });
}

export function useDeleteDish() {
  const qc = useQueryClient();
  const toastError = useErrorToast();
  return useMutation({
    mutationFn: (id: string) => api.dishes.delete(id),
    onSuccess: (_data, id) => {
      qc.removeQueries({ queryKey: qk.dishes.detail(id) });
      qc.invalidateQueries({ queryKey: qk.dishes.all });
    },
    onError: toastError
  });
}

/** Con `kind: 'drink'`, las categorías de la carta de bebidas. */
export function useDishCategories(spaceId?: string, kind?: DishKind) {
  return useQuery({ queryKey: qk.dishes.categories(spaceId, kind), queryFn: () => api.dishes.categories.list(spaceId, kind) });
}

export function useCreateDishCategory() {
  const qc = useQueryClient();
  const toastError = useErrorToast();
  return useMutation({
    mutationFn: (body: { spaceId: string; name: I18nString; order?: number; kind?: DishKind; partId?: string }) =>
      api.dishes.categories.create(body),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.dishes.all }),
    onError: toastError
  });
}

export function usePatchDishCategory() {
  const qc = useQueryClient();
  const toastError = useErrorToast();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: { name?: I18nString; order?: number } }) =>
      api.dishes.categories.patch(id, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.dishes.all }),
    onError: toastError
  });
}

export function useDeleteDishCategory() {
  const qc = useQueryClient();
  const toastError = useErrorToast();
  return useMutation({
    mutationFn: ({ id, withItems }: { id: string; withItems?: boolean }) => api.dishes.categories.delete(id, { withItems }),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.dishes.all }),
    onError: toastError
  });
}

export function useMenuParts(spaceId?: string) {
  return useQuery({ queryKey: qk.dishes.parts(spaceId ?? ''), queryFn: () => api.dishes.parts.list(spaceId!), enabled: Boolean(spaceId) });
}

export function useCreateMenuPart() {
  const qc = useQueryClient();
  const toastError = useErrorToast();
  return useMutation({
    mutationFn: (body: { spaceId: string; name: I18nString }) => api.dishes.parts.create(body),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.dishes.all }),
    onError: toastError
  });
}

export function usePatchMenuPart() {
  const qc = useQueryClient();
  const toastError = useErrorToast();
  return useMutation({
    mutationFn: ({ id, name }: { id: string; name: I18nString }) => api.dishes.parts.patch(id, { name }),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.dishes.all }),
    onError: toastError
  });
}

export function useReorderMenuParts() {
  const qc = useQueryClient();
  const toastError = useErrorToast();
  return useMutation({
    mutationFn: (ids: string[]) => api.dishes.parts.reorder(ids),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.dishes.all }),
    onError: toastError
  });
}

export function useRemoveMenuPart() {
  const qc = useQueryClient();
  const toastError = useErrorToast();
  return useMutation({
    mutationFn: (target: { partId: string } | { spaceId: string; kind: 'dish' | 'drink' | 'wine' }) =>
      'partId' in target ? api.dishes.parts.delete(target.partId) : api.dishes.deleteMenu(target.spaceId, target.kind),
    onSuccess: () => Promise.all([qc.invalidateQueries({ queryKey: qk.dishes.all }), qc.invalidateQueries({ queryKey: qk.wines.all })]),
    onError: toastError
  });
}

/** Al apuntar a un espacio en el menú, ya tiene la carta cargada al abrirlo. */
export function usePrefetchSpaceMenu() {
  const qc = useQueryClient();
  return (spaceId: string, restaurantSlug?: string) => {
    if (restaurantSlug) {
      for (const filters of [{ restaurantSlug }, { restaurantSlug, kind: 'drink' as const }, { restaurantSlug, kind: 'custom' as const }]) {
        void qc.prefetchQuery({ queryKey: qk.dishes.list(filters), queryFn: () => api.dishes.list(filters) });
      }
      void qc.prefetchQuery({ queryKey: qk.wines.list({ restaurantSlug }), queryFn: () => api.wines.list({ restaurantSlug }) });
    }
    for (const kind of [undefined, 'drink', 'custom'] as const) {
      void qc.prefetchQuery({ queryKey: qk.dishes.categories(spaceId, kind), queryFn: () => api.dishes.categories.list(spaceId, kind) });
    }
    void qc.prefetchQuery({ queryKey: qk.wines.categories(spaceId), queryFn: () => api.wines.categories.list(spaceId) });
    void qc.prefetchQuery({ queryKey: qk.dishes.parts(spaceId), queryFn: () => api.dishes.parts.list(spaceId) });
  };
}
