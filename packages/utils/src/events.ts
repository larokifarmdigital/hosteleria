// Agenda en las webs: textos, fechas por idioma y el destino del botón de cada evento.
import type { Evento } from '@hosteleria/content-client';
import { resolveBookingAction } from './booking.ts';

type EventDates = Pick<Evento, 'fechaInicio' | 'horaInicio' | 'fechaFin' | 'horaFin' | 'todoElDia'>;
type BookingContact = Parameters<typeof resolveBookingAction>[0];

export interface EventCopy {
  eyebrow: string;
  title: string;
  allDay: string;
  ongoing: string;
  book: string;
  info: string;
  tickets: string;
  call: string;
  /** «Más eventos» / navegación. */
  nav: string;
}

const COPY: Record<string, EventCopy> = {
  es: { eyebrow: 'Agenda', title: 'Próximos eventos', allDay: 'Todo el día', ongoing: 'Ahora', book: 'Reservar', info: 'Más información', tickets: 'Entradas', call: 'Llamar', nav: 'Agenda' },
  ca: { eyebrow: 'Agenda', title: 'Propers esdeveniments', allDay: 'Tot el dia', ongoing: 'Ara', book: 'Reservar', info: 'Més informació', tickets: 'Entrades', call: 'Trucar', nav: 'Agenda' },
  en: { eyebrow: "What's on", title: 'Upcoming events', allDay: 'All day', ongoing: 'Now on', book: 'Book', info: 'More info', tickets: 'Tickets', call: 'Call', nav: 'Events' },
  fr: { eyebrow: 'Agenda', title: 'Prochains événements', allDay: 'Toute la journée', ongoing: 'En ce moment', book: 'Réserver', info: "Plus d'infos", tickets: 'Billets', call: 'Appeler', nav: 'Agenda' },
  it: { eyebrow: 'Agenda', title: 'Prossimi eventi', allDay: 'Tutto il giorno', ongoing: 'Adesso', book: 'Prenota', info: 'Più informazioni', tickets: 'Biglietti', call: 'Chiama', nav: 'Agenda' },
  de: { eyebrow: 'Programm', title: 'Nächste Veranstaltungen', allDay: 'Ganztägig', ongoing: 'Jetzt', book: 'Reservieren', info: 'Mehr Infos', tickets: 'Tickets', call: 'Anrufen', nav: 'Programm' },
  pt: { eyebrow: 'Agenda', title: 'Próximos eventos', allDay: 'Todo o dia', ongoing: 'Agora', book: 'Reservar', info: 'Mais informação', tickets: 'Bilhetes', call: 'Ligar', nav: 'Agenda' }
};

export function eventCopy(locale: string): EventCopy {
  return COPY[locale] ?? COPY.es;
}

// Fechas de pared: se formatean en UTC a mediodía para que no cambien de día.
const at = (date: string) => new Date(`${date}T12:00:00Z`);
// Inglés británico: «10 Jul», no «Jul 10».
const fmt = (locale: string, opts: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : locale, { ...opts, timeZone: 'UTC' });
const clean = (s: string) => s.replace(/\.$/, '');

/** Para una «hoja de calendario»: `{ day: '10', month: 'jul', weekday: 'vie' }`. */
export function eventDateParts(date: string, locale: string) {
  return {
    day: fmt(locale, { day: 'numeric' }).format(at(date)),
    month: clean(fmt(locale, { month: 'short' }).format(at(date))),
    weekday: clean(fmt(locale, { weekday: 'short' }).format(at(date)))
  };
}

const nextDay = (date: string) => {
  const d = at(date);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
};

/** Acaba de madrugada al día siguiente: sigue siendo «de una noche». */
export const isOvernight = (e: EventDates) =>
  !e.todoElDia && e.fechaFin === nextDay(e.fechaInicio) && !!e.horaInicio && !!e.horaFin && e.horaFin <= e.horaInicio;

/** Horas del evento: «21:00–23:30» o «Todo el día». */
export function eventHours(e: EventDates, locale: string): string {
  if (e.todoElDia || !e.horaInicio) return eventCopy(locale).allDay;
  return e.horaFin ? `${e.horaInicio}–${e.horaFin}` : e.horaInicio;
}

/** Día o días: «viernes, 10 de julio» o «1 – 3 ago». */
export function eventDays(e: EventDates, locale: string): string {
  const single = e.fechaFin === e.fechaInicio || isOvernight(e);
  if (single) return fmt(locale, { weekday: 'long', day: 'numeric', month: 'long' }).format(at(e.fechaInicio));
  const short = fmt(locale, { day: 'numeric', month: 'short' });
  return `${short.format(at(e.fechaInicio))} – ${short.format(at(e.fechaFin))}`;
}

/** Todo junto, para una línea: «viernes, 10 de julio · 21:00–23:30». */
export function eventWhen(e: EventDates, locale: string): string {
  return `${eventDays(e, locale)} · ${eventHours(e, locale)}`;
}

/**
 * Momento de fin comparable con la hora de pared de Madrid (`YYYY-MM-DDTHH:MM`).
 * Va en `data-event-end` para que el navegador esconda lo que ya terminó.
 */
export function eventEndKey(e: EventDates): string {
  return `${e.fechaFin}T${e.todoElDia || !e.horaFin ? '24:00' : e.horaFin}`;
}

/** `datetime` de `<time>`: fecha sola o fecha y hora. */
export const eventStartDatetime = (e: EventDates) => (e.todoElDia || !e.horaInicio ? e.fechaInicio : `${e.fechaInicio}T${e.horaInicio}`);

/** Los de un espacio (y, con `withGeneral`, también los de todo el restaurante). */
export function eventsForSpace(events: Evento[] | undefined, spaceId: string | undefined, { withGeneral = true } = {}): Evento[] {
  return (events ?? []).filter(e => (spaceId && e.espacioId === spaceId) || (withGeneral && !e.espacioId));
}

export type EventButton = { href: string; label: string; external: boolean };

/**
 * Destino del botón. «Reservar» sin enlace propio usa la forma de reservar del local
 * (enlace, formulario, WhatsApp o teléfono); si el local no acepta reservas, no hay botón.
 */
export function resolveEventButton(e: Evento, restaurant: BookingContact, locale: string, hrefPrefix = ''): EventButton | null {
  const copy = eventCopy(locale);
  const b = e.boton;
  if (!b) return null;
  const https = (u?: string) => (u && /^https:\/\//i.test(u) ? u : undefined);
  if (b.tipo === 'info' || b.tipo === 'entradas') {
    const url = https(b.url);
    return url ? { href: url, label: b.tipo === 'info' ? copy.info : copy.tickets, external: true } : null;
  }
  if (b.tipo === 'llamar') {
    const tel = restaurant.contacto?.telefono?.trim();
    return tel ? { href: `tel:${tel.replace(/\s/g, '')}`, label: copy.call, external: false } : null;
  }
  // Un local sin reservas no dice «Reservar»: como mucho, «Llamar».
  if (restaurant.aceptaReservas === false) {
    const tel = restaurant.contacto?.telefono?.trim();
    return tel ? { href: `tel:${tel.replace(/\s/g, '')}`, label: copy.call, external: false } : null;
  }
  const own = https(b.url);
  if (own) return { href: own, label: copy.book, external: true };
  const action = resolveBookingAction(restaurant, locale, hrefPrefix);
  if (!action) return null;
  return { href: action.href, label: action.kind === 'tel' ? copy.call : copy.book, external: Boolean(action.external) };
}
