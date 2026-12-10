'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useQueryClient } from '@tanstack/react-query';
import type { SessionUser } from '@hosteleria/api-client';
import { api, reportError } from '@/lib/api';
import { qk } from '@/lib/query/keys';
import { THEME_COOKIE, appearanceCss, prefersDark, themeOf, type Appearance, type Theme } from '@/lib/appearance';
import { themeTransition } from '@/lib/motion';

interface ThemeContextValue {
  theme: Theme;
  /** `origin`: botón pulsado; el tema nuevo se abre en círculo desde ahí. */
  setTheme: (theme: Theme, origin?: Element | null) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

/** El servidor manda #appearance-css; aquí solo se reescribe al cambiar. */
function applyToDocument(theme: Theme) {
  let el = document.getElementById('appearance-css') as HTMLStyleElement | null;
  if (!el) {
    el = document.createElement('style');
    el.id = 'appearance-css';
    document.head.appendChild(el);
  }
  el.textContent = appearanceCss({ theme });
  // La sesión del servidor se cachea unos segundos: la cookie hace que la próxima carga ya venga con el tema nuevo.
  document.cookie = `${THEME_COOKIE}=${theme}; path=/; max-age=31536000; samesite=lax`;
  // Copia para pintar la pantalla de acceso (sin sesión) con el mismo tema.
  try { localStorage.setItem('bo-appearance', JSON.stringify({ css: el.textContent })); } catch { /* sin almacenamiento */ }
}

export function AppearanceProvider({ initial, children }: { initial: Appearance | null | undefined; children: React.ReactNode }) {
  const [theme, setThemeState] = useState(() => themeOf(initial));
  const current = useRef(theme);
  const saveTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const qc = useQueryClient();

  useEffect(() => { applyToDocument(current.current); }, []);

  const setTheme = useCallback((next: Theme, origin?: Element | null) => {
    const changes = prefersDark(current.current) !== prefersDark(next);
    current.current = next;
    const apply = () => { flushSync(() => setThemeState(next)); applyToDocument(next); };
    if (changes && origin) themeTransition(origin, apply);
    else apply();
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      api.auth.updateMe({ appearance: { theme: next } })
        .then(r => qc.setQueryData<SessionUser>(qk.auth.session(), r.user))
        .catch(reportError);
    }, 600);
  }, [qc]);

  const value = useMemo<ThemeContextValue>(() => ({ theme, setTheme }), [theme, setTheme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme fuera de AppearanceProvider');
  return ctx;
}
