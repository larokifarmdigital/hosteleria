import type { SiteEvent, SiteEventButtonKind } from '@hosteleria/api-client';

export const BUTTON_LABELS: Record<SiteEventButtonKind, string> = {
  book: 'Reservar',
  info: 'Más información',
  tickets: 'Comprar entradas',
  call: 'Llamar'
};

// Fechas de pared: se formatean en UTC a mediodía para que no cambien de día.
const at = (date: string) => new Date(`${date}T12:00:00Z`);
const dayFormat = new Intl.DateTimeFormat('es-ES', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const yearFormat = new Intl.DateTimeFormat('es-ES', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

function day(date: string, withYear: boolean): string {
  return (withYear ? yearFormat : dayFormat).format(at(date)).replace(/\./g, '');
}

/** «vie 10 jul · 21:00–23:30», «sáb 1 – dom 2 ago», «sin fecha». */
export function eventWhen(e: Pick<SiteEvent, 'startDate' | 'startTime' | 'endDate' | 'endTime' | 'allDay'>, thisYear = new Date().getFullYear()): string {
  if (!e.startDate) return 'Sin fecha';
  const withYear = Number(e.startDate.slice(0, 4)) !== thisYear;
  const start = day(e.startDate, withYear);
  const end = e.endDate ?? e.startDate;
  const hours = e.allDay ? 'todo el día' : e.startTime ? `${e.startTime}${e.endTime ? `–${e.endTime}` : ''}` : '';
  // Un evento que acaba de madrugada al día siguiente sigue siendo «de un día».
  const overnight = !e.allDay && end !== e.startDate && e.endTime && e.startTime && e.endTime <= e.startTime
    && end === nextDay(e.startDate);
  if (end === e.startDate || overnight) return hours ? `${start} · ${hours}` : start;
  return `${start} – ${day(end, withYear)}${hours && !e.allDay ? ` · ${hours}` : ''}`;
}

function nextDay(date: string): string {
  const d = at(date);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

export const eventTitle = (e: Pick<SiteEvent, 'title'>, defaultLocale: string) =>
  e.title[defaultLocale]?.trim() || Object.values(e.title).find(v => v?.trim()) || 'Sin título';
