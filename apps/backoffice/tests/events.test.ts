import { describe, it, expect } from 'vitest';
import {
  EMPTY_EVENT_CONTENT,
  addDays,
  hasEnded,
  isOngoing,
  publishIssues,
  wallClock,
  type EventContent,
  type SiteEvent
} from '../src/core/events/domain';
import { withEvents, type PublishedSite } from '../src/core/site/domain/models/publishedSite';
import type { MediaAsset } from '../src/core/media/domain';

// 2026-07-10 20:00 en Madrid (verano, UTC+2).
const SUMMER_20H = new Date('2026-07-10T18:00:00Z');
// 2026-01-10 20:00 en Madrid (invierno, UTC+1).
const WINTER_20H = new Date('2026-01-10T19:00:00Z');

const event = (over: Partial<EventContent> = {}): EventContent => ({
  ...EMPTY_EVENT_CONTENT,
  title: { es: 'Jazz en la terraza' },
  startDate: '2026-07-10', startTime: '21:00', endDate: '2026-07-10', endTime: '23:30',
  ...over
});

describe('hora de pared del restaurante', () => {
  it('sigue el cambio de hora de Madrid', () => {
    expect(wallClock(SUMMER_20H)).toEqual({ date: '2026-07-10', time: '20:00' });
    expect(wallClock(WINTER_20H)).toEqual({ date: '2026-01-10', time: '20:00' });
  });

  it('suma días sin moverse de fecha', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });
});

describe('cuándo termina un evento', () => {
  it('no ha terminado antes de su hora de fin y sí después', () => {
    expect(hasEnded(event(), SUMMER_20H)).toBe(false);
    expect(hasEnded(event({ endTime: '19:00', startTime: '18:00' }), SUMMER_20H)).toBe(true);
  });

  it('uno de todo el día dura hasta medianoche', () => {
    const allDay = event({ allDay: true, startTime: null, endTime: null });
    expect(hasEnded(allDay, SUMMER_20H)).toBe(false);
    expect(hasEnded(allDay, new Date('2026-07-10T22:30:00Z'))).toBe(true); // 00:30 del día 11
  });

  it('uno que pasa de medianoche termina al día siguiente', () => {
    const late = event({ startTime: '22:00', endDate: '2026-07-11', endTime: '02:00' });
    expect(hasEnded(late, new Date('2026-07-10T23:00:00Z'))).toBe(false); // 01:00
    expect(hasEnded(late, new Date('2026-07-11T00:30:00Z'))).toBe(true); // 02:30
  });

  it('en curso entre el inicio y el fin', () => {
    expect(isOngoing(event(), SUMMER_20H)).toBe(false);
    expect(isOngoing(event(), new Date('2026-07-10T19:30:00Z'))).toBe(true); // 21:30
  });

  it('sin fechas no ha terminado', () => {
    expect(hasEnded(EMPTY_EVENT_CONTENT, SUMMER_20H)).toBe(false);
  });
});

describe('qué hace falta para publicar', () => {
  it('uno completo y futuro se puede publicar', () => {
    expect(publishIssues(event(), 'es', SUMMER_20H)).toEqual([]);
  });

  it('pide título en el idioma principal, día y horas', () => {
    const fields = publishIssues({ ...EMPTY_EVENT_CONTENT, title: { en: 'Jazz' } }, 'es', SUMMER_20H).map(i => i.field);
    expect(fields).toEqual(['title', 'startDate', 'startTime']);
  });

  it('todo el día no pide horas', () => {
    expect(publishIssues(event({ allDay: true, startTime: null, endTime: null }), 'es', SUMMER_20H)).toEqual([]);
  });

  it('el fin tiene que ir después del inicio', () => {
    expect(publishIssues(event({ endTime: '20:30' }), 'es', SUMMER_20H).map(i => i.field)).toEqual(['endDate']);
  });

  it('no deja publicar uno que ya pasó', () => {
    const past = event({ startDate: '2026-07-01', endDate: '2026-07-01' });
    expect(publishIssues(past, 'es', SUMMER_20H)).toEqual([{ field: 'ended', message: 'Este evento ya ha pasado.' }]);
  });

  it('«Más información» y «Entradas» necesitan enlace; «Reservar» y «Llamar» no', () => {
    expect(publishIssues(event({ buttonKind: 'tickets' }), 'es', SUMMER_20H).map(i => i.field)).toEqual(['buttonUrl']);
    expect(publishIssues(event({ buttonKind: 'book' }), 'es', SUMMER_20H)).toEqual([]);
    expect(publishIssues(event({ buttonKind: 'call' }), 'es', SUMMER_20H)).toEqual([]);
  });
});

describe('la agenda en la web publicada', () => {
  const site = { restaurant: {}, spaces: [], legalPages: [], events: [], media: { other: { url: 'x' } } } as unknown as PublishedSite;
  const asset = (over: Partial<MediaAsset>): MediaAsset => ({
    id: 'img', name: 'a.webp', r2Key: 'r/a.webp', mimeType: 'image/webp', sizeKb: 10, width: 800, height: 600,
    usage: 'unused', altText: { es: 'Banda en la terraza' }, hasAltText: true, restaurantId: 'r1',
    uploadedBy: null, createdAt: new Date(), confirmedAt: new Date(), ...over
  } as MediaAsset);
  const stored = (over: Partial<SiteEvent> = {}): SiteEvent => ({
    ...event({ imageAssetId: 'img', buttonKind: 'call', buttonUrl: 'https://viejo.example' }),
    id: 'e1', restaurantId: 'r1', state: 'published', publishedAt: null, createdAt: new Date(), updatedAt: new Date(), ...over
  });

  it('añade el evento y su foto sin tocar el resto', () => {
    const out = withEvents(site, [stored()], [asset({})], 'r1', 'https://media.example/');
    expect(out.events).toHaveLength(1);
    expect(out.events[0]).toMatchObject({ id: 'e1', imageAssetId: 'img', endDate: '2026-07-10', button: { kind: 'call', url: null } });
    expect(out.media.img.url).toBe('https://media.example/r/a.webp');
    expect(out.media.other).toBeDefined();
  });

  it('no saca fotos de otro restaurante, sin confirmar ni vídeos', () => {
    for (const bad of [asset({ restaurantId: 'r2' }), asset({ confirmedAt: null }), asset({ mimeType: 'video/mp4' })]) {
      const out = withEvents(site, [stored()], [bad], 'r1', 'https://media.example');
      expect(out.events[0].imageAssetId).toBeNull();
      expect(out.media.img).toBeUndefined();
    }
  });

  it('todo el día va sin horas', () => {
    const out = withEvents(site, [stored({ allDay: true, startTime: '10:00', endTime: '12:00' })], [], 'r1', 'https://m');
    expect(out.events[0]).toMatchObject({ allDay: true, startTime: null, endTime: null });
  });
});

import { eventDays, eventEndKey, eventHours, eventsForSpace, isOvernight, resolveEventButton } from '../../../packages/utils/src/events.js';
import { madridOffset } from '../../../packages/seo/src/events.js';
import type { Evento } from '../../../packages/content-client/src/types.js';

describe('la agenda en las webs', () => {
  const web = (over: Partial<Evento> = {}): Evento => ({
    _id: 'e1', titulo: [{ _key: 'es', value: 'Jazz' }], fechaInicio: '2026-07-10', horaInicio: '21:00',
    fechaFin: '2026-07-10', horaFin: '23:30', todoElDia: false, ...over
  });
  const local = { nombre: 'Casa', aceptaReservas: true, contacto: { telefono: '+34 600 00 00 00', reservasUrl: 'https://reservas.example/{lang}' } };

  it('formatea días y horas por idioma', () => {
    expect(eventDays(web(), 'es')).toBe('viernes, 10 de julio');
    expect(eventHours(web(), 'es')).toBe('21:00–23:30');
    expect(eventHours(web({ todoElDia: true }), 'ca')).toBe('Tot el dia');
    expect(eventDays(web({ fechaFin: '2026-07-12' }), 'en')).toBe('10 Jul – 12 Jul');
  });

  it('un concierto que acaba de madrugada es de una sola noche', () => {
    const late = web({ horaInicio: '22:00', fechaFin: '2026-07-11', horaFin: '02:00' });
    expect(isOvernight(late)).toBe(true);
    expect(eventDays(late, 'es')).toBe('viernes, 10 de julio');
    expect(eventEndKey(late)).toBe('2026-07-11T02:00');
    expect(eventEndKey(web({ todoElDia: true }))).toBe('2026-07-10T24:00');
  });

  it('separa los de un espacio y los de todo el restaurante', () => {
    const list = [web({ _id: 'a' }), web({ _id: 'b', espacioId: 'club' }), web({ _id: 'c', espacioId: 'cafe' })];
    expect(eventsForSpace(list, 'club').map(e => e._id)).toEqual(['a', 'b']);
    expect(eventsForSpace(list, 'club', { withGeneral: false }).map(e => e._id)).toEqual(['b']);
  });

  it('el botón «Reservar» sin enlace usa la forma de reservar del local', () => {
    expect(resolveEventButton(web({ boton: { tipo: 'reservar' } }), local, 'ca')).toEqual({ href: 'https://reservas.example/ca', label: 'Reservar', external: true });
    expect(resolveEventButton(web({ boton: { tipo: 'reservar' } }), { ...local, aceptaReservas: false, contacto: {} }, 'es')).toBeNull();
    expect(resolveEventButton(web({ boton: { tipo: 'reservar' } }), { ...local, aceptaReservas: false, contacto: { telefono: '600 1', whatsapp: '600 2' } }, 'es'))
      .toEqual({ href: 'tel:6001', label: 'Llamar', external: false });
    expect(resolveEventButton(web({ boton: { tipo: 'reservar' } }), { nombre: 'Casa', contacto: { email: 'a@b.c' }, aceptaReservas: true }, 'es', '/cafe'))
      .toEqual({ href: '/cafe#book', label: 'Reservar', external: false });
    expect(resolveEventButton(web({ boton: { tipo: 'entradas', url: 'https://tickets.example' } }), local, 'en')).toEqual({ href: 'https://tickets.example', label: 'Tickets', external: true });
    expect(resolveEventButton(web({ boton: { tipo: 'info', url: 'javascript:alert(1)' } }), local, 'es')).toBeNull();
    expect(resolveEventButton(web({ boton: { tipo: 'llamar' } }), local, 'es')).toEqual({ href: 'tel:+34600000000', label: 'Llamar', external: false });
  });

  it('pone a cada fecha su desfase de Madrid', () => {
    expect(madridOffset('2026-07-10', '21:00')).toBe('+02:00');
    expect(madridOffset('2026-01-10', '21:00')).toBe('+01:00');
  });
});
