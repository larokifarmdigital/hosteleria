// Menú del día en las webs: textos fijos, nombres de los platos del menú y qué día toca.
import type { MenuDelDia, MenuDelDiaDia } from '@hosteleria/content-client';

export type CourseKind = 'first' | 'second' | 'dessert' | 'drink' | 'custom';
export const WEEK_DAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'] as const;
export type WeekDay = (typeof WEEK_DAYS)[number];

export interface DailyMenuCopy {
  title: string;
  today: string;
  courses: Record<Exclude<CourseKind, 'custom'>, string>;
  /** «Se sirve de 13:00 a 16:00». */
  served: (from: string, to: string) => string;
  /** «Desde las 13:00». */
  from: (time: string) => string;
  /** «Hasta las 16:00». */
  until: (time: string) => string;
  /** Hoy ya pasó la hora. */
  over: string;
  /** Hoy no hay menú (se ven los demás días). */
  notToday: string;
  /** Sin JS: título de la lista de días. */
  week: string;
}

const COPY: Record<string, DailyMenuCopy> = {
  es: { title: 'Menú del día', today: 'Hoy', courses: { first: 'Primeros', second: 'Segundos', dessert: 'Postres', drink: 'Bebida' }, served: (a, b) => `Se sirve de ${a} a ${b}`, from: t => `Desde las ${t}`, until: t => `Hasta las ${t}`, over: 'Hoy ya no se sirve', notToday: 'Hoy no hay menú del día', week: 'Menú de cada día' },
  ca: { title: 'Menú del dia', today: 'Avui', courses: { first: 'Primers', second: 'Segons', dessert: 'Postres', drink: 'Beguda' }, served: (a, b) => `Se serveix de ${a} a ${b}`, from: t => `Des de les ${t}`, until: t => `Fins a les ${t}`, over: 'Avui ja no se serveix', notToday: 'Avui no hi ha menú del dia', week: 'Menú de cada dia' },
  en: { title: 'Set menu of the day', today: 'Today', courses: { first: 'Starters', second: 'Mains', dessert: 'Desserts', drink: 'Drink' }, served: (a, b) => `Served from ${a} to ${b}`, from: t => `From ${t}`, until: t => `Until ${t}`, over: 'No longer served today', notToday: 'No set menu today', week: 'Set menu by day' },
  fr: { title: 'Menu du jour', today: "Aujourd'hui", courses: { first: 'Entrées', second: 'Plats', dessert: 'Desserts', drink: 'Boisson' }, served: (a, b) => `Servi de ${a} à ${b}`, from: t => `À partir de ${t}`, until: t => `Jusqu'à ${t}`, over: "N'est plus servi aujourd'hui", notToday: "Pas de menu du jour aujourd'hui", week: 'Menu de chaque jour' },
  it: { title: 'Menù del giorno', today: 'Oggi', courses: { first: 'Primi', second: 'Secondi', dessert: 'Dolci', drink: 'Bevanda' }, served: (a, b) => `Servito dalle ${a} alle ${b}`, from: t => `Dalle ${t}`, until: t => `Fino alle ${t}`, over: 'Oggi non è più servito', notToday: 'Oggi niente menù del giorno', week: 'Menù di ogni giorno' },
  de: { title: 'Tagesmenü', today: 'Heute', courses: { first: 'Vorspeisen', second: 'Hauptgerichte', dessert: 'Desserts', drink: 'Getränk' }, served: (a, b) => `Serviert von ${a} bis ${b} Uhr`, from: t => `Ab ${t} Uhr`, until: t => `Bis ${t} Uhr`, over: 'Heute nicht mehr erhältlich', notToday: 'Heute kein Tagesmenü', week: 'Tagesmenü pro Tag' },
  pt: { title: 'Menu do dia', today: 'Hoje', courses: { first: 'Entradas', second: 'Pratos principais', dessert: 'Sobremesas', drink: 'Bebida' }, served: (a, b) => `Servido das ${a} às ${b}`, from: t => `A partir das ${t}`, until: t => `Até às ${t}`, over: 'Hoje já não é servido', notToday: 'Hoje não há menu do dia', week: 'Menu de cada dia' }
};

export function dailyMenuCopy(locale: string): DailyMenuCopy {
  return COPY[locale] ?? COPY.es;
}

/** Nombre del día de la semana en el idioma («lunes», «dilluns», «Monday»), con mayúscula. */
export function weekDayName(day: WeekDay, locale: string): string {
  // 2024-01-01 fue lunes.
  const date = new Date(Date.UTC(2024, 0, 1 + WEEK_DAYS.indexOf(day), 12));
  const name = new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' }).format(date);
  return name.charAt(0).toLocaleUpperCase(locale) + name.slice(1);
}

/** Día de la semana en Madrid (las webs son estáticas: esto corre también en el navegador). */
export function madridWeekDay(now: Date = new Date()): WeekDay {
  const short = new Intl.DateTimeFormat('en-GB', { weekday: 'short', timeZone: 'Europe/Madrid' }).format(now);
  return short.slice(0, 2) as WeekDay;
}

/** Los días con platos, de lunes a domingo. */
export function servedDays(menu: MenuDelDia | null | undefined): MenuDelDiaDia[] {
  if (!menu) return [];
  return WEEK_DAYS.flatMap(day => menu.dias.filter(d => d.dia === day && d.grupos.some(g => g.platos.length > 0)));
}
