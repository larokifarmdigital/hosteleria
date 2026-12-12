'use client';

import { useState, type ReactNode } from 'react';
import { MutationCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { ApiError } from '../api';
import { qk } from './keys';

const PENDING_REFRESH_MS = 2500;

/** staleTime 60s y sin refetch al volver a la ventana: un refetch en medio de un formulario confunde al editor. El 401 → /login y el reporte de 5xx van en lib/api/browser.ts. */
export function QueryProvider({ children }: { children: ReactNode }) {
  const [client] = useState(() => {
    // Cualquier cambio guardado (un plato, un texto legal, el orden de los espacios…) puede
    // cambiar lo que queda por publicar: las marcas «Sin publicar» se vuelven a pedir.
    // Las tareas pendientes cuestan muchas consultas: tras una racha de guardados (el automático
    // guarda cada vez que se deja de escribir un segundo) se piden una sola vez, al acabar la racha.
    let pendingTimer: ReturnType<typeof setTimeout> | null = null;
    const refreshPendingSoon = () => {
      if (pendingTimer) clearTimeout(pendingTimer);
      pendingTimer = setTimeout(() => {
        pendingTimer = null;
        void client.invalidateQueries({ queryKey: qk.pendingTasks.all });
      }, PENDING_REFRESH_MS);
    };
    const mutationCache = new MutationCache({
      // El guardado automático de la ficha y del espacio no toca carta, legales ni espacios: no cuenta
      // (`meta.keepsSiteChanges`), y así no se gasta una petición por cada guardado.
      onSuccess: (_data, _vars, _ctx, mutation) => {
        refreshPendingSoon();
        if (mutation.meta?.keepsSiteChanges) return;
        void client.invalidateQueries({ queryKey: qk.siteChanges.all });
      }
    });
    const client: QueryClient =
      new QueryClient({
        mutationCache,
        defaultOptions: {
          queries: {
            staleTime: 60_000,
            gcTime: 10 * 60_000,
            refetchOnWindowFocus: false,
            retry: (failureCount, error) => {
              // Un 4xx no cambia por reintentar.
              if (ApiError.is(error) && error.status >= 400 && error.status < 500) {
                return false;
              }
              return failureCount < 2;
            }
          },
          mutations: {
            retry: false
          }
        }
      });
    return client;
  });

  return (
    <QueryClientProvider client={client}>
      {children}
      {process.env.NODE_ENV === 'development' && <ReactQueryDevtools initialIsOpen={false} />}
    </QueryClientProvider>
  );
}
