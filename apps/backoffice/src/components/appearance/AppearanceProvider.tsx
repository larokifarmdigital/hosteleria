'use client';

import { createContext, useCallback, useContext, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useQueryClient } from '@tanstack/react-query';
import type { SessionUser } from '@hosteleria/api-client';
import { api, reportError } from '@/lib/api';
import { qk } from '@/lib/query/keys';
import {
  DEFAULT_APPEARANCE, appearanceAttrs, appearanceCss, prefersDark, resolveAppearance,
  type Appearance, type ResolvedAppearance
} from '@/lib/appearance';
import { setCalm, themeTransition } from '@/lib/motion';

interface AppearanceContextValue {
  appearance: ResolvedAppearance;
  /** `origin`: botón pulsado; el tema nuevo se abre en círculo desde ahí. */
  update: (patch: Appearance, origin?: Element | null) => void;
  reset: (origin?: Element | null) => void;
}

const AppearanceContext = createContext<AppearanceContextValue | null>(null);

/** La hoja `#appearance-css` la manda el servidor; aquí solo se reescribe al cambiar algo. */
function applyToDocument(a: ResolvedAppearance) {
  let el = document.getElementById('appearance-css') as HTMLStyleElement | null;
  if (!el) {
    el = document.createElement('style');
    el.id = 'appearance-css';
    document.head.appendChild(el);
  }
  el.textContent = appearanceCss(a);
  const attrs = appearanceAttrs(a);
  for (const [k, v] of Object.entries(attrs)) document.documentElement.setAttribute(k, v);
  setCalm(a.motion === 'calm');
  // Copia para pintar la pantalla de acceso (sin sesión) con la misma apariencia.
  try { localStorage.setItem('bo-appearance', JSON.stringify({ css: el.textContent, attrs })); } catch { /* sin almacenamiento: no pasa nada */ }
}

export function AppearanceProvider({ initial, children }: { initial: Appearance | null | undefined; children: React.ReactNode }) {
  const [appearance, setAppearance] = useState(() => resolveAppearance(initial));
  const current = useRef(appearance);
  const saveTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const qc = useQueryClient();

  useLayoutEffect(() => { applyToDocument(current.current); }, []);

  const commit = useCallback((next: ResolvedAppearance, origin?: Element | null) => {
    const changesTheme = prefersDark(current.current) !== prefersDark(next);
    current.current = next;
    const apply = () => { flushSync(() => setAppearance(next)); applyToDocument(next); };
    if (changesTheme && origin) themeTransition(origin, apply);
    else apply();
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      api.auth.updateMe({ appearance: next })
        .then(r => qc.setQueryData<SessionUser>(qk.auth.session(), r.user))
        .catch(reportError);
    }, 600);
  }, [qc]);

  const value = useMemo<AppearanceContextValue>(() => ({
    appearance,
    update: (patch, origin) => commit({ ...current.current, ...patch } as ResolvedAppearance, origin),
    reset: origin => commit(DEFAULT_APPEARANCE, origin)
  }), [appearance, commit]);

  return <AppearanceContext.Provider value={value}>{children}</AppearanceContext.Provider>;
}

export function useAppearance(): AppearanceContextValue {
  const ctx = useContext(AppearanceContext);
  if (!ctx) throw new Error('useAppearance fuera de AppearanceProvider');
  return ctx;
}
