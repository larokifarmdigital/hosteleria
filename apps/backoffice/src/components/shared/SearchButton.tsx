'use client';

import { Search } from 'lucide-react';
import { Button } from './Button';

/** Dispara el evento `open-search` (lo escucha la cabecera). */
export function SearchButton() {
  return (
    <Button onClick={() => window.dispatchEvent(new Event('open-search'))}>
      <Search aria-hidden className="h-4 w-4" />Buscar
      <kbd className="rounded-[6px] border border-[color:var(--color-border-strong)] px-1.5 font-sans text-[12px] text-[color:var(--color-muted)]">⌘K</kbd>
    </Button>
  );
}
