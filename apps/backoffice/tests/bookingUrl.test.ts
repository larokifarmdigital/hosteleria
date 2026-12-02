import { describe, expect, it } from 'vitest';
import { localizeBookingUrl, resolveBookingAction } from '../../../packages/utils/src/booking';

describe('enlace de reservas con {lang}', () => {
  const url = 'https://ocana.myrestoo.net/{lang}/reservar';

  it('cambia {lang} por el idioma de la página', () => {
    expect(localizeBookingUrl(url, 'ca')).toBe('https://ocana.myrestoo.net/ca/reservar');
    expect(localizeBookingUrl(url, 'fr')).toBe('https://ocana.myrestoo.net/fr/reservar');
  });

  it('un idioma desconocido cae a español; sin {lang}, el enlace no cambia', () => {
    expect(localizeBookingUrl(url, 'xx')).toBe('https://ocana.myrestoo.net/es/reservar');
    expect(localizeBookingUrl('https://reservas.example/casa', 'en')).toBe('https://reservas.example/casa');
  });

  it('el botón «Reservar» usa el enlace en el idioma de la página', () => {
    const action = resolveBookingAction({ nombre: 'Ocaña', aceptaReservas: true, contacto: { reservasUrl: url } }, 'it');
    expect(action).toEqual({ kind: 'link', href: 'https://ocana.myrestoo.net/it/reservar', external: true });
  });
});
