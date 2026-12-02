import { buildWhatsAppHref } from './whatsapp.ts';

export type BookingAction =
  | { kind: 'form'; href: string; external?: false; label?: undefined }
  | { kind: 'link'; href: string; external: true; label?: undefined }
  | { kind: 'whatsapp'; href: string; external: true; label?: undefined }
  | { kind: 'tel'; href: string; external?: false; label: string }
  | null;

type BookingContact = {
  aceptaReservas?: boolean;
  contacto?: { whatsapp?: string; telefono?: string; email?: string; reservasUrl?: string };
  nombre: string;
};

// Idiomas que admiten los servicios de reserva habituales (Restoo, CoverManager…); otro cae a español.
const BOOKING_LANGS = ['es', 'ca', 'en', 'fr', 'it', 'de', 'pt'];

/** `{lang}` en el enlace de reservas se cambia por el idioma de la página. */
export function localizeBookingUrl(url: string, locale: string): string {
  const lang = BOOKING_LANGS.includes(locale) ? locale : 'es';
  return url.replace(/\{lang\}/g, lang);
}

/** El formulario solo vale si acepta reservas, no reserva fuera y hay email. */
export function showsBookingForm(restaurant: BookingContact): boolean {
  return restaurant.aceptaReservas !== false
    && !restaurant.contacto?.reservasUrl?.trim()
    && Boolean(restaurant.contacto?.email?.trim());
}

// Label localizado para el CTA cuando la acción es una llamada.
// UX: al mostrar "Llamar" el usuario sabe que va a abrirse el marcador,
// evitamos sorpresas de pulsar "Reservar" y que arranque una llamada.
const CALL_LABEL: Record<string, string> = {
  es: 'Llamar',
  en: 'Call',
  ca: 'Trucar'
};

/** Destino de «Reservar»: enlace → formulario → WhatsApp → llamada → null. */
export function resolveBookingAction(
  restaurant: BookingContact,
  locale: string,
  hrefPrefix: string = ''
): BookingAction {
  const link = restaurant.contacto?.reservasUrl?.trim();
  if (restaurant.aceptaReservas !== false && link) {
    return { kind: 'link', href: localizeBookingUrl(link, locale), external: true };
  }
  if (showsBookingForm(restaurant)) {
    return { kind: 'form', href: `${hrefPrefix}#book` };
  }

  const wa = restaurant.contacto?.whatsapp?.trim();
  if (wa) {
    return {
      kind: 'whatsapp',
      href: buildWhatsAppHref(wa, restaurant.nombre, locale),
      external: true
    };
  }

  const tel = restaurant.contacto?.telefono?.trim();
  if (tel) {
    return {
      kind: 'tel',
      href: `tel:${tel.replace(/\s/g, '')}`,
      label: CALL_LABEL[locale] ?? CALL_LABEL.es
    };
  }

  return null;
}
