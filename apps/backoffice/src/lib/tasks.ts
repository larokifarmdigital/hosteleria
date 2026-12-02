import type { PendingTask } from '@hosteleria/api-client';
import { localeList } from '@/lib/forms/translations';
import { restaurantSectionOf, spaceSectionOf } from '@/components/site-editor/sections';

export interface TaskLine {
  /** Estable entre recargas: sirve de `key`. */
  id: string;
  text: string;
  /** Ejemplos de lo que falta, cuando ayudan a encontrarlo. */
  detail?: string;
  href: string;
}

const AREA = {
  content: { label: 'el contenido de la web', tab: 'about' },
  uiTexts: { label: 'los títulos de la web', tab: 'menu' },
  search: { label: '«Google y buscadores»', tab: 'search' }
} as const;

const MENU = {
  dishes: { label: 'los platos', tipo: null },
  drinks: { label: 'las bebidas', tipo: 'bebidas' },
  wines: { label: 'los vinos', tipo: 'vinos' }
} as const;

const LEGAL: Record<string, string> = {
  'legal-notice': 'el aviso legal', privacy: 'la política de privacidad', cookies: 'la política de cookies'
};

/** Sección donde se edita un título de la plantilla, por su nombre en el aviso («Galería: título»). */
function uiTextsTab(label: string | undefined): string {
  if (label?.startsWith('Galería')) return 'photos';
  if (label?.startsWith('Reservas') || label?.startsWith('Pie')) return 'contact';
  return 'menu';
}

export function requirementSection(field: string, inSpace: boolean): string {
  if (field === 'spaces') return 'spaces';
  if (field.startsWith('legal.')) return 'legal';
  return inSpace ? spaceSectionOf(field) : restaurantSectionOf(field);
}

/** Una tarea pendiente dicha con las palabras del editor, con el enlace al sitio donde se arregla. */
export function describeTask(task: PendingTask, slug: string, localeNames: Record<string, string>): TaskLine {
  const ficha = `/restaurants/${slug}`;
  // Cada aviso abre la sección del editor donde se arregla.
  const section = (key: string, extra: Record<string, string> = {}) => `${ficha}?${new URLSearchParams({ s: key, ...extra })}`;
  const spaceHref = (spaceId: string) => section('cover', { e: spaceId });

  if (task.type === 'unpublished') {
    const isSpace = task.target.kind === 'space';
    const subject = task.target.kind === 'space' ? `El espacio «${task.target.spaceName}»` : 'La ficha del restaurante';
    return {
      id: `unpublished:${task.target.kind === 'space' ? task.target.spaceId : 'ficha'}`,
      text: task.neverPublished ? `${subject} aún no se ha publicado` : `${subject} tiene cambios sin publicar`,
      detail: task.neverPublished ? (isSpace ? 'Hasta entonces no sale en la web, ni su carta.' : 'Hasta entonces la web no enseña nada de este restaurante.') : undefined,
      href: task.target.kind === 'space' ? spaceHref(task.target.spaceId) : ficha
    };
  }

  if (task.type === 'required') {
    const first = task.items[0];
    const n = task.items.length;
    return {
      id: 'required',
      text: n === 1 ? 'Falta 1 dato para poder publicar' : `Faltan ${n} datos para poder publicar`,
      detail: `${task.items.slice(0, 3).map(i => i.label).join(', ')}${n > 3 ? '…' : '.'}`,
      href: first.space ? section(requirementSection(first.field, true), { e: first.space.id }) : section(requirementSection(first.field, false), first.field.startsWith('legal.') ? { p: first.field.slice(6) } : {})
    };
  }

  if (task.type === 'no_schedule') {
    return {
      id: `no_schedule:${task.target.spaceId}`,
      text: `El espacio «${task.target.spaceName}» no tiene horario`,
      detail: 'La web lo enseña como cerrado toda la semana.',
      href: section('hours', { e: task.target.spaceId })
    };
  }

  const languages = localeList(task.locales, localeNames);

  if (task.type === 'image_descriptions') {
    return {
      id: 'image_descriptions',
      text: `${task.count === 1 ? 'Hay 1 foto en uso' : `Hay ${task.count} fotos en uso`} sin descripción`,
      detail: `${task.count === 1 ? 'Falta' : 'Faltan'} en ${languages}. La descripción es lo que oye quien no puede ver la foto.`,
      href: section('media', { ver: 'sin-descripcion' })
    };
  }

  // Los idiomas se nombran como en el resto del backoffice: «Falta en català y english».
  const amount = task.count === 1 ? '1 texto sin traducir' : `${task.count} textos sin traducir`;
  const examples = [
    `${task.count === 1 ? 'Falta' : 'Faltan'} en ${languages}.`,
    ...(task.examples.length > 0 ? [`Por ejemplo: ${task.examples.join(', ')}${task.count > task.examples.length ? '…' : '.'}`] : [])
  ].join(' ');
  const t = task.target;
  if (t.kind === 'restaurant') {
    const area = AREA[t.area ?? 'content'];
    // Los títulos de la plantilla están repartidos: se va a la sección del primero que falta.
    const tab = t.area === 'uiTexts' ? uiTextsTab(task.examples[0]) : area.tab;
    return { id: `translations:ficha:${area.tab}`, text: `${amount} en ${area.label}`, detail: examples, href: section(tab) };
  }
  if (t.kind === 'space') {
    return { id: `translations:space:${t.spaceId}`, text: `${amount} en el espacio «${t.spaceName}»`, detail: examples, href: spaceHref(t.spaceId) };
  }
  if (t.kind === 'menu') {
    const menu = MENU[t.menu];
    const href = section('menu', { e: t.spaceId, ...(menu.tipo ? { tipo: menu.tipo } : {}), ver: 'sin-traducir' });
    return { id: `translations:${t.menu}:${t.spaceId}`, text: `${amount} en ${menu.label} de «${t.spaceName}»`, detail: examples, href };
  }
  if (t.kind === 'legal') {
    return { id: `translations:legal:${t.legalType}`, text: `${amount} en ${LEGAL[t.legalType] ?? 'una página legal'}`, detail: examples, href: section('legal', { p: t.legalType }) };
  }
  return { id: 'translations:otros', text: amount, detail: examples, href: ficha };
}
