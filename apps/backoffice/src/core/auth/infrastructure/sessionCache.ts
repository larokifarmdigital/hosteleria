import type { Session } from '../domain/models/session';
import type { SessionUser } from '../domain/models/user';

/**
 * Sesiones ya validadas, unos segundos: cada petición al api validaba la sesión con dos consultas,
 * y una página del backoffice hace varias peticiones seguidas. Vive en la memoria de cada instancia;
 * cerrar sesión, suspender, cambiar el rol o los datos de una persona la borra en esa instancia, y
 * en las demás caduca sola en `TTL_MS`.
 */
const TTL_MS = 30_000;
const MAX = 500;
const entries = new Map<string, { at: number; user: SessionUser; session: Session }>();

export function readSession(sessionId: string): { user: SessionUser; session: Session } | null {
  const hit = entries.get(sessionId);
  if (!hit) return null;
  if (Date.now() - hit.at > TTL_MS || hit.session.expiresAt.getTime() <= Date.now()) {
    entries.delete(sessionId);
    return null;
  }
  return hit;
}

export function rememberSession(sessionId: string, user: SessionUser, session: Session): void {
  if (entries.size >= MAX) entries.delete(entries.keys().next().value!);
  entries.set(sessionId, { at: Date.now(), user, session });
}

export function forgetSession(sessionId: string): void {
  entries.delete(sessionId);
}

export function forgetUserSessions(userId: string): void {
  for (const [id, entry] of entries) if (entry.user.id === userId) entries.delete(id);
}
