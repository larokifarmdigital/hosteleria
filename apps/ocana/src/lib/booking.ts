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

export function resolveBooking(restaurant: Restaurant, formHref: string): Booking {
  const url = restaurant.contacto?.reservasUrl?.trim();
  if (url) return { kind: 'external', href: url };
  if (restaurant.aceptaReservas !== false && restaurant.contacto?.email) return { kind: 'form', href: formHref };
  if (restaurant.contacto?.telefono) return { kind: 'phone', href: telHref(restaurant.contacto.telefono) };
  return null;
}
