import { localizeBookingUrl } from '@hosteleria/utils';
import type { Restaurant } from './queries';
import { telHref } from './location';

/**
 * Cómo se reserva en esta web:
 * - `external`: el local reserva con otro servicio;
 *   todos los «Reservar» llevan ahí y no hay formulario propio.
 * - `form`: formulario de reserva de la web (si el local acepta reservas).
 * - `phone`: sin reservas en la web, pero con teléfono.
 * - `null`: no se enseña ningún «Reservar».
 */
export type Booking =
  | { kind: 'external'; href: string }
  | { kind: 'form'; href: string }
  | { kind: 'phone'; href: string }
  | null;

// Con «Aceptar reservas» apagado no hay ningún «Reservar», aunque haya enlace: solo llamar.
export function acceptsBookings(restaurant: Restaurant): boolean {
  return restaurant.aceptaReservas !== false;
}

/** Enlace externo de reservas en el idioma de la página, o `undefined` si no se reserva fuera. */
export function bookingUrlFor(restaurant: Restaurant, locale: string): string | undefined {
  const url = restaurant.contacto?.reservasUrl?.trim();
  return acceptsBookings(restaurant) && url ? localizeBookingUrl(url, locale) : undefined;
}

export function resolveBooking(restaurant: Restaurant, formHref: string, locale: string): Booking {
  const url = bookingUrlFor(restaurant, locale);
  if (url) return { kind: 'external', href: url };
  if (acceptsBookings(restaurant) && restaurant.contacto?.email) return { kind: 'form', href: formHref };
  if (restaurant.contacto?.telefono) return { kind: 'phone', href: telHref(restaurant.contacto.telefono) };
  return null;
}
