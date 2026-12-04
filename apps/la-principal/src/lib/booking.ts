import { resolveBookingAction } from '@hosteleria/utils';
import type { Restaurant } from './queries';

export type Booking = { href: string; external: boolean };

export function bookingOf(restaurant: Restaurant, locale: string, hrefPrefix = ''): Booking | null {
  if (restaurant.aceptaReservas === false) return null;
  const action = resolveBookingAction(restaurant, locale, hrefPrefix);
  if (action?.kind === 'link') return { href: action.href, external: true };
  if (action?.kind === 'form') return { href: action.href, external: false };
  return null;
}
