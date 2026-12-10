// Las `HTTPException` de los middlewares llevan el code en `message`; aquí
// se traduce a texto humano. Lo que no sea `DomainError` ni `HTTPException`
// sale como 500 genérico.
import { HTTPException } from 'hono/http-exception';
import type { Context } from 'hono';
import { DomainError } from '@/core/shared';

const HTTP_EXCEPTION_MESSAGES: Record<string, string> = {
  UNAUTHORIZED: 'Debes iniciar sesión para hacer esto.',
  ADMIN_REQUIRED: 'Solo los administradores pueden hacer esto.',
  RESTAURANT_FORBIDDEN: 'No tienes acceso a este restaurante.',
  SPACE_FORBIDDEN: 'No tienes acceso a este espacio.',
  MISSING_SLUG: 'Falta el identificador del restaurante en la URL.',
  RESTAURANT_NOT_FOUND: 'El restaurante no existe.',
  RATE_LIMITED: 'Demasiadas peticiones en poco tiempo. Espera un momento e inténtalo de nuevo.',
  PREVIEW_TOKEN_INVALID: 'El enlace de vista previa no vale o ha caducado. Pide uno nuevo desde el backoffice.',
  PREVIEW_NOT_DEPLOYED: 'Esta web aún no tiene la vista previa publicada: hay que desplegar su última versión.',
  PREVIEW_UNREACHABLE: 'No se ha podido llegar a la web para abrir la vista previa. Comprueba que está en marcha y vuelve a intentarlo.',
  PREVIEW_NO_DOMAIN: 'Este restaurante aún no tiene dominio: pon el de su web en «Contacto y reservas» para abrir la vista previa.'
};

export interface ErrorBody {
  code: string;
  message: string;
  details?: unknown;
}

export function globalErrorHandler(err: Error, c: Context): Response {
  if (err instanceof DomainError) {
    const details = (err as { details?: unknown }).details;
    return c.json<ErrorBody>({ code: err.code, message: err.message, ...(details !== undefined ? { details } : {}) }, err.status);
  }

  if (err instanceof HTTPException) {
    const code = err.message || 'HTTP_ERROR';
    const message = HTTP_EXCEPTION_MESSAGES[code] ?? err.message;
    return c.json<ErrorBody>({ code, message }, err.status);
  }

  console.error('[unhandled]', err);
  return c.json<ErrorBody>({ code: 'INTERNAL_ERROR', message: 'Error inesperado. Inténtalo de nuevo.' }, 500);
}
