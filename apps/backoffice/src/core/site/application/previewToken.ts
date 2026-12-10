import { createHmac, timingSafeEqual } from 'node:crypto';

/** Firmado con una clave derivada de `SESSION_SECRET`: rotarlo invalida todos los enlaces. */
export const PREVIEW_TOKEN_HOURS = 24;

const keyOf = (secret: string) => createHmac('sha256', secret).update('site-preview-v1').digest();
const sign = (payload: string, secret: string) => createHmac('sha256', keyOf(secret)).update(payload).digest('base64url');

export function signPreviewToken(slug: string, expiresAt: Date, secret: string): string {
  const payload = `${slug}.${Math.floor(expiresAt.getTime() / 1000)}`;
  return `${Buffer.from(payload).toString('base64url')}.${sign(payload, secret)}`;
}

export function verifyPreviewToken(token: string | undefined, slug: string, secret: string, now = new Date()): boolean {
  if (!token) return false;
  const [encoded, signature] = token.split('.');
  if (!encoded || !signature) return false;
  const payload = Buffer.from(encoded, 'base64url').toString();
  const expected = Buffer.from(sign(payload, secret));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return false;
  const cut = payload.lastIndexOf('.');
  const tokenSlug = payload.slice(0, cut);
  const expires = Number(payload.slice(cut + 1));
  return tokenSlug === slug && Number.isFinite(expires) && expires * 1000 > now.getTime();
}
