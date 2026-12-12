import { t, stripEmphasis, type CodigoIdioma } from '@hosteleria/i18n-utils';
import { eventWhen } from '@hosteleria/utils/events';
import type { Evento, ImageBuilder, Restaurant } from '@hosteleria/content-client';

/** Desfase de Madrid en una fecha y hora de pared: «+02:00» en verano, «+01:00» en invierno. */
export function madridOffset(date: string, time = '12:00'): string {
  const [y, m, d] = date.split('-').map(Number);
  const [h, mi] = time.split(':').map(Number);
  const guess = Date.UTC(y, m - 1, d, h, mi);
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
    }).formatToParts(new Date(guess)).map(x => [x.type, x.value])
  );
  const asWall = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute);
  const minutes = Math.round((asWall - guess) / 60000);
  const sign = minutes >= 0 ? '+' : '-';
  const abs = Math.abs(minutes);
  return `${sign}${String(Math.floor(abs / 60)).padStart(2, '0')}:${String(abs % 60).padStart(2, '0')}`;
}

const stamp = (date: string, time?: string) => (time ? `${date}T${time}:00${madridOffset(date, time)}` : date);

export type BuildEventsJsonLdOpts = {
  events: Evento[];
  restaurant: Restaurant;
  locale: CodigoIdioma;
  defaultLocale: CodigoIdioma;
  /** URL de la página donde salen (lleva al ancla de la agenda). */
  pageUrl: string;
  img: ImageBuilder;
  /** Nombre del sitio de cada evento si es de un espacio. */
  spaceName?: (spaceId: string) => string | undefined;
};

/**
 * schema.org `Event` por evento: Google puede enseñarlos en sus resultados de eventos.
 * El sitio es el propio restaurante (o su espacio), con su dirección.
 */
export function buildEventsJsonLd({ events, restaurant, locale, defaultLocale, pageUrl, img, spaceName }: BuildEventsJsonLdOpts) {
  const dir = restaurant.direccion ?? {};
  const address = {
    '@type': 'PostalAddress',
    ...(dir.calle && { streetAddress: dir.calle }),
    ...(dir.ciudad && { addressLocality: dir.ciudad }),
    ...(dir.provincia && { addressRegion: dir.provincia }),
    ...(dir.codigoPostal && { postalCode: dir.codigoPostal }),
    ...(dir.pais && { addressCountry: dir.pais })
  };
  return events.flatMap(e => {
    const name = stripEmphasis(t(e.titulo, locale, defaultLocale));
    if (!name) return [];
    const description = stripEmphasis(t(e.descripcion, locale, defaultLocale));
    const image = img.url(e.imagen);
    const where = e.espacioId ? spaceName?.(e.espacioId) : undefined;
    const ticketUrl = e.boton?.tipo === 'entradas' && e.boton.url ? e.boton.url : undefined;
    return [{
      '@context': 'https://schema.org',
      '@type': 'Event',
      '@id': `${pageUrl}#evento-${e._id}`,
      name,
      ...(description && { description }),
      ...(image && { image: [image] }),
      startDate: stamp(e.fechaInicio, e.todoElDia ? undefined : e.horaInicio),
      endDate: stamp(e.fechaFin, e.todoElDia ? undefined : e.horaFin),
      eventStatus: 'https://schema.org/EventScheduled',
      eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
      location: {
        '@type': 'Place',
        name: where ? `${restaurant.nombre} · ${where}` : restaurant.nombre,
        address
      },
      organizer: { '@type': 'Organization', name: restaurant.nombre, ...(restaurant.dominio && { url: restaurant.dominio }) },
      url: pageUrl,
      ...(ticketUrl && { offers: { '@type': 'Offer', url: ticketUrl, availability: 'https://schema.org/InStock' } })
    }];
  });
}

/** Bloque de llms.txt: un evento por línea, en el idioma principal. */
export function eventsLlmsBlock(events: Evento[] | undefined, locale: CodigoIdioma): string {
  return (events ?? [])
    .map(e => {
      const name = stripEmphasis(t(e.titulo, locale, locale));
      if (!name) return null;
      const description = stripEmphasis(t(e.descripcion, locale, locale));
      return `- **${name}** — ${eventWhen(e, locale)}${description ? `. ${description.replace(/\s+/g, ' ')}` : ''}`;
    })
    .filter(Boolean)
    .join('\n');
}
