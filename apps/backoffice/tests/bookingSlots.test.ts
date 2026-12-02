import { describe, it, expect } from 'vitest';
import { nextBookableDate, nowInMadrid, slotsForDate } from '../../../packages/booking-form/src/slots.ts';

// 2026-12-04 es viernes (getDay 5); 2026-12-06, domingo (0).
const FRIDAY = '2026-12-04';
const hours = { 0: [], 1: [], 2: [], 3: [], 4: [[13, 16]], 5: [[13, 16], [20.5, 23.5]], 6: [[8.5, 3]] };
const morning = { iso: '2026-12-01', minutes: 9 * 60 };
const times = (iso: string, now = morning) => slotsForDate(hours, iso, now).flatMap(g => g.slots.map(s => s.time));

describe('horas de reserva', () => {
  it('cada 30 min y la última una hora antes del cierre', () => {
    expect(times(FRIDAY)).toEqual(['13:00', '13:30', '14:00', '14:30', '15:00', '20:30', '21:00', '21:30', '22:00', '22:30']);
  });

  it('un turno que pasa de medianoche llega hasta el cierre del día siguiente', () => {
    const groups = slotsForDate(hours, '2026-12-05', morning);
    expect(groups[0].range).toBe('08:30–03:00');
    const late = groups[0].slots.filter(s => s.nextDay).map(s => s.time);
    expect(late).toEqual(['00:00', '00:30', '01:00', '01:30', '02:00']);
    expect(groups[0].slots.at(-1)).toEqual({ time: '02:00', nextDay: true });
  });

  it('hoy no ofrece horas pasadas ni las de dentro de media hora', () => {
    const now = { iso: FRIDAY, minutes: 14 * 60 + 10 };
    expect(times(FRIDAY, now)).toEqual(['15:00', '20:30', '21:00', '21:30', '22:00', '22:30']);
  });

  it('días cerrados y pasados no tienen horas, y se sugiere el próximo abierto', () => {
    expect(times('2026-12-06')).toEqual([]);
    expect(times('2026-11-27')).toEqual([]);
    expect(nextBookableDate(hours, '2026-12-06', morning)).toBe('2026-12-10');
    const lateFriday = { iso: FRIDAY, minutes: 23 * 60 };
    expect(nextBookableDate(hours, FRIDAY, lateFriday)).toBe('2026-12-05');
  });

  it('la hora de Madrid no depende de la zona del navegador', () => {
    expect(nowInMadrid(new Date('2026-12-04T23:30:00Z'))).toEqual({ iso: '2026-12-05', minutes: 30 });
  });
});
