export const SLOT_MINUTES = 30;
export const LAST_BOOKING_BEFORE_CLOSE_MIN = 60;
export const SAME_DAY_MARGIN_MIN = 30;
/** Hasta cuántos días por delante se busca el próximo día abierto. */
export const LOOKAHEAD_DAYS = 60;

/** Índice = getDay() (0 = domingo); turnos [apertura, cierre] en horas decimales. */
export type HoursByDay = Record<number, number[][]> | number[][][];

export type Slot = {
  time: string;
  /** El turno pasa de medianoche y esta hora ya es del día siguiente. */
  nextDay: boolean;
};

export type SlotGroup = { range: string; slots: Slot[] };

/** Fecha y hora en Europe/Madrid, no las del navegador. */
export type Now = { iso: string; minutes: number };

const pad = (n: number) => String(n).padStart(2, '0');

export const minutesToHHMM = (total: number) => {
  const m = ((total % 1440) + 1440) % 1440;
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
};

export const isoDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const parseISO = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};

export const addDays = (iso: string, days: number) => {
  const d = parseISO(iso);
  d.setDate(d.getDate() + days);
  return isoDate(d);
};

export function nowInMadrid(date = new Date()): Now {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  }).formatToParts(date);
  const get = (type: string) => parts.find(p => p.type === type)?.value ?? '00';
  return { iso: `${get('year')}-${get('month')}-${get('day')}`, minutes: Number(get('hour')) * 60 + Number(get('minute')) };
}

const shiftsOf = (hoursByDay: HoursByDay, iso: string): number[][] =>
  (hoursByDay as Record<number, number[][]>)[parseISO(iso).getDay()] ?? [];

/** Un turno con cierre ≤ apertura termina al día siguiente. */
export function slotsForDate(hoursByDay: HoursByDay, iso: string, now: Now): SlotGroup[] {
  if (iso < now.iso) return [];
  const earliest = iso === now.iso ? now.minutes + SAME_DAY_MARGIN_MIN : -Infinity;
  return shiftsOf(hoursByDay, iso)
    .map(([open, close]) => {
      const start = Math.round(open * 60);
      let end = Math.round(close * 60);
      if (end <= start) end += 1440;
      const last = end - LAST_BOOKING_BEFORE_CLOSE_MIN;
      const first = Math.ceil(start / SLOT_MINUTES) * SLOT_MINUTES;
      const slots: Slot[] = [];
      for (let m = first; m <= last; m += SLOT_MINUTES) {
        if (m < earliest) continue;
        slots.push({ time: minutesToHHMM(m), nextDay: m >= 1440 });
      }
      return { range: `${minutesToHHMM(start)}–${minutesToHHMM(end)}`, slots };
    })
    .filter(group => group.slots.length > 0);
}

export const isBookable = (hoursByDay: HoursByDay, iso: string, now: Now) =>
  slotsForDate(hoursByDay, iso, now).length > 0;

/** Incluye `fromIso`. */
export function nextBookableDate(hoursByDay: HoursByDay, fromIso: string, now: Now): string | null {
  let iso = fromIso < now.iso ? now.iso : fromIso;
  for (let i = 0; i <= LOOKAHEAD_DAYS; i++, iso = addDays(iso, 1)) {
    if (isBookable(hoursByDay, iso, now)) return iso;
  }
  return null;
}
