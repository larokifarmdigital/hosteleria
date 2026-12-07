import { afterEach, describe, expect, it, vi } from 'vitest';
import { forgetSession, forgetUserSessions, readSession, rememberSession } from '@/core/auth/infrastructure/sessionCache';

const user = (id: string) => ({ id, email: `${id}@x.es`, name: id, role: 'editor', avatarColor: '#000', initials: 'X', appearance: {} }) as never;
const session = (id: string, userId: string, inMs = 60 * 60_000) => ({ id, userId, createdAt: new Date(), expiresAt: new Date(Date.now() + inMs), userAgent: null, ipHash: null });

describe('sessionCache', () => {
  afterEach(() => { vi.useRealTimers(); forgetUserSessions('a'); forgetUserSessions('b'); });

  it('devuelve la sesión guardada y caduca a los 30 s', () => {
    vi.useFakeTimers();
    rememberSession('s1', user('a'), session('s1', 'a'));
    expect(readSession('s1')?.session.userId).toBe('a');
    vi.advanceTimersByTime(30_001);
    expect(readSession('s1')).toBeNull();
  });

  it('no devuelve una sesión que ya ha expirado', () => {
    rememberSession('s2', user('a'), session('s2', 'a', -1));
    expect(readSession('s2')).toBeNull();
  });

  it('olvida una sesión o todas las de una persona', () => {
    rememberSession('s3', user('a'), session('s3', 'a'));
    rememberSession('s4', user('a'), session('s4', 'a'));
    rememberSession('s5', user('b'), session('s5', 'b'));
    forgetSession('s3');
    expect(readSession('s3')).toBeNull();
    forgetUserSessions('a');
    expect(readSession('s4')).toBeNull();
    expect(readSession('s5')?.user.id).toBe('b');
  });
});
