'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import type { Restaurant } from '@hosteleria/api-client';
import { useRestaurants, useSession } from '@/lib/query/hooks';
import type { SectionKey } from '@/components/site-editor/sections';

/** Partes del restaurante en la cápsula y secciones del editor que abre cada una. */
export type PartId = 'resumen' | 'carta' | 'web' | 'negocio' | 'fotos';

export const RESUMEN = { id: 'resumen' as const, label: 'Resumen', first: 'overview' as SectionKey, keys: ['overview'] as SectionKey[] };

export const PARTS: { id: PartId; label: string; first: SectionKey; keys: SectionKey[] }[] = [
  { id: 'carta', label: 'Carta', first: 'menu', keys: ['menu'] },
  { id: 'web', label: 'Web', first: 'cover', keys: ['cover', 'home', 'photos', 'about', 'groups', 'faq'] },
  { id: 'negocio', label: 'Negocio', first: 'contact', keys: ['contact', 'hours', 'languages', 'search', 'legal', 'spaces'] },
  { id: 'fotos', label: 'Fotos', first: 'media', keys: ['media'] }
];

export const PAGE_MAP: { part: PartId; label: string; pages: { key: SectionKey; label: string }[] }[] = [
  { part: 'resumen', label: 'Resumen', pages: [{ key: 'overview', label: 'Resumen' }] },
  { part: 'carta', label: 'Carta', pages: [{ key: 'menu', label: 'Platos, vinos y bebidas' }] },
  { part: 'web', label: 'Web', pages: [
    { key: 'cover', label: 'Portada' }, { key: 'photos', label: 'Galería' }, { key: 'home', label: 'Bloques destacados' },
    { key: 'about', label: 'Sobre nosotros' }, { key: 'groups', label: 'Grupos' }, { key: 'faq', label: 'Preguntas' }
  ] },
  { part: 'negocio', label: 'Negocio', pages: [
    { key: 'contact', label: 'Contacto y reservas' }, { key: 'hours', label: 'Horario' }, { key: 'languages', label: 'Idiomas' },
    { key: 'search', label: 'Google y buscadores' }, { key: 'legal', label: 'Textos legales' }, { key: 'spaces', label: 'Espacios' }
  ] },
  { part: 'fotos', label: 'Fotos', pages: [{ key: 'media', label: 'Todas las fotos' }] }
];

export const sectionHref = (slug: string, key: SectionKey) => `/restaurants/${slug}?s=${key}`;

export function partOf(section: string | null): PartId | null {
  const key = (section || 'overview') as SectionKey;
  if (key === 'overview') return 'resumen';
  return PARTS.find(p => p.keys.includes(key))?.id ?? null;
}

export const partById = (id: PartId) => (id === 'resumen' ? RESUMEN : PARTS.find(p => p.id === id)!);

/** Dentro de un restaurante la cápsula lleva sus partes. Un gestor con un solo restaurante siempre está dentro. */
export function useScope(): {
  restaurant: Restaurant | null;
  restaurants: Restaurant[];
  admin: boolean;
  single: boolean;
  home: string;
  part: PartId | null;
} {
  const pathname = usePathname();
  const section = useSearchParams().get('s');
  const { data: user } = useSession();
  const { data: restaurants = [] } = useRestaurants();
  const admin = user?.role === 'admin';
  const single = !admin && restaurants.length === 1;
  const slug = pathname.match(/^\/restaurants\/([^/?#]+)/)?.[1];
  const restaurant = restaurants.find(r => r.slug === slug) ?? (single ? restaurants[0] : null);
  const inEditor = Boolean(slug && restaurant);
  return {
    restaurant,
    restaurants,
    admin,
    single,
    home: single ? `/restaurants/${restaurants[0].slug}` : '/dashboard',
    part: inEditor ? partOf(section) : null
  };
}
