import { DomainError, type I18nValue } from '@/core/shared/domain';

/**
 * Un evento de la agenda del restaurante. No tiene borrador aparte ni pasa por
 * «Publicar cambios»: `published` = sale en la web (hasta que termina).
 * Fechas y horas «de pared» del restaurante (Madrid): `YYYY-MM-DD` y `HH:MM`,
 * sin convertir a UTC, para que el cambio de hora no mueva nada.
 */
export const EVENT_STATES = ['draft', 'published'] as const;
export type EventState = (typeof EVENT_STATES)[number];

/** Reservar (enlace de reservas del local si no hay otro), más información, entradas o llamar. */
export const EVENT_BUTTON_KINDS = ['book', 'info', 'tickets', 'call'] as const;
export type EventButtonKind = (typeof EVENT_BUTTON_KINDS)[number];

/** Los límites de Google para un evento: así lo escrito vale también para la ficha de Maps. */
export const EVENT_TITLE_MAX = 58;
export const EVENT_DESCRIPTION_MAX = 1500;

export interface EventContent {
  spaceId: string | null;
  title: I18nValue;
  description: I18nValue;
  imageAssetId: string | null;
  startDate: string | null;
  startTime: string | null;
  endDate: string | null;
  endTime: string | null;
  allDay: boolean;
  buttonKind: EventButtonKind | null;
  buttonUrl: string | null;
}

export const EVENT_CONTENT_KEYS = [
  'spaceId', 'title', 'description', 'imageAssetId', 'startDate', 'startTime', 'endDate', 'endTime',
  'allDay', 'buttonKind', 'buttonUrl'
] as const satisfies readonly (keyof EventContent)[];

export interface SiteEvent extends EventContent {
  readonly id: string;
  readonly restaurantId: string;
  state: EventState;
  publishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export const EMPTY_EVENT_CONTENT: EventContent = {
  spaceId: null, title: {}, description: {}, imageAssetId: null, startDate: null, startTime: null,
  endDate: null, endTime: null, allDay: false, buttonKind: null, buttonUrl: null
};

export const EVENT_TIME_ZONE = 'Europe/Madrid';

/** Fecha y hora de pared en la zona del restaurante. */
export function wallClock(now: Date = new Date(), timeZone = EVENT_TIME_ZONE): { date: string; time: string } {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
    }).formatToParts(now).map(p => [p.type, p.value])
  );
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
}

/** `YYYY-MM-DD` + n días, sin zonas: se calcula en UTC a mediodía. */
export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Momento comparable (`YYYY-MM-DD HH:MM`). Todo el día termina al acabar el día. */
const endMoment = (e: Pick<EventContent, 'startDate' | 'endDate' | 'endTime' | 'allDay'>): string | null => {
  const date = e.endDate ?? e.startDate;
  if (!date) return null;
  return `${date} ${e.allDay || !e.endTime ? '24:00' : e.endTime}`;
};

/** Ya terminó: deja de salir en la web. Sin fechas no ha terminado (es un borrador a medias). */
export function hasEnded(e: Pick<EventContent, 'startDate' | 'endDate' | 'endTime' | 'allDay'>, now: Date = new Date()): boolean {
  const end = endMoment(e);
  if (!end) return false;
  const { date, time } = wallClock(now);
  return end <= `${date} ${time}`;
}

/** Ya empezó y no ha terminado. */
export function isOngoing(e: Pick<EventContent, 'startDate' | 'startTime' | 'endDate' | 'endTime' | 'allDay'>, now: Date = new Date()): boolean {
  if (!e.startDate || hasEnded(e, now)) return false;
  const { date, time } = wallClock(now);
  return `${e.startDate} ${e.allDay || !e.startTime ? '00:00' : e.startTime}` <= `${date} ${time}`;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export const isEventDate = (v: string) => DATE_RE.test(v) && !Number.isNaN(new Date(`${v}T12:00:00Z`).getTime());
export const isEventTime = (v: string) => TIME_RE.test(v);

/** `ended`: ya terminó (lo único que no impide corregir uno que ya estaba en la web). */
export interface EventIssue { field: keyof EventContent | 'ended'; message: string }

const filled = (v: I18nValue | undefined, code: string) => Boolean(v?.[code]?.trim());

/**
 * Lo que tiene que estar bien para que el evento salga en la web. Un borrador
 * puede guardarse a medias; esto solo se exige al publicar (y al guardar uno publicado).
 */
export function publishIssues(e: EventContent, defaultLocale: string, now: Date = new Date()): EventIssue[] {
  const issues: EventIssue[] = [];
  if (!filled(e.title, defaultLocale)) issues.push({ field: 'title', message: 'Escribe el título.' });
  if (!e.startDate) issues.push({ field: 'startDate', message: 'Elige el día.' });
  if (e.startDate && !e.endDate) issues.push({ field: 'endDate', message: 'Elige el día en que termina.' });
  if (!e.allDay && (!e.startTime || !e.endTime)) issues.push({ field: 'startTime', message: 'Pon la hora de inicio y la de fin, o marca «Todo el día».' });
  if (e.startDate && e.endDate) {
    const start = `${e.startDate} ${e.allDay ? '00:00' : e.startTime ?? '00:00'}`;
    const end = `${e.endDate} ${e.allDay ? '24:00' : e.endTime ?? '24:00'}`;
    if (end <= start) issues.push({ field: 'endDate', message: 'El evento tiene que terminar después de empezar.' });
  }
  if (e.startDate && issues.length === 0 && hasEnded(e, now)) issues.push({ field: 'ended', message: 'Este evento ya ha pasado.' });
  if ((e.buttonKind === 'info' || e.buttonKind === 'tickets') && !e.buttonUrl) {
    issues.push({ field: 'buttonUrl', message: 'Pon el enlace del botón.' });
  }
  return issues;
}

export class SiteEventNotFoundError extends DomainError {
  readonly code = 'EVENT_NOT_FOUND';
  readonly status = 404;
  constructor(id: string) {
    super(`El evento «${id}» no existe.`);
    this.name = 'SiteEventNotFoundError';
  }
}

export class EventNotPublishableError extends DomainError {
  readonly code = 'EVENT_NOT_PUBLISHABLE';
  readonly status = 400;
  readonly details: EventIssue[];
  constructor(issues: EventIssue[]) {
    super(issues[0]?.message ?? 'Al evento le falta algo para salir en la web.');
    this.details = issues;
    this.name = 'EventNotPublishableError';
  }
}
