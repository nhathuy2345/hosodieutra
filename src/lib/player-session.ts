import { createHmac, timingSafeEqual } from 'node:crypto';

const SESSION_COOKIE = 'player_session';
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;
const PLAYER_ID_PATTERN =
  /^player_([0-9a-f]{8}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/;

export interface PlayerSession {
  playerId: string;
  username: string;
  expiresAt: number;
}

export function getPlayerSessionSecret() {
  const secret = process.env.PLAYER_SESSION_SECRET;
  return secret && secret.length >= 32 ? secret : null;
}

export function createPlayerSessionToken(playerId: string, username: string) {
  const secret = getPlayerSessionSecret();
  if (!secret) {
    throw new Error('PLAYER_SESSION_SECRET must be set to at least 32 characters.');
  }

  const payload = Buffer.from(
    JSON.stringify({
      playerId,
      username,
      expiresAt: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SECONDS,
    })
  ).toString('base64url');
  const signature = createHmac('sha256', secret).update(payload).digest('base64url');

  return `${payload}.${signature}`;
}

export function readPlayerSession(token: string | undefined): PlayerSession | null {
  const secret = getPlayerSessionSecret();
  if (!secret || !token || token.length > 2048) return null;

  const [payload, signature, extra] = token.split('.');
  if (!payload || !signature || extra !== undefined) return null;

  const expected = createHmac('sha256', secret).update(payload).digest();
  let actual: Buffer;
  try {
    actual = Buffer.from(signature, 'base64url');
  } catch {
    return null;
  }
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;

  try {
    const value = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      playerId?: unknown;
      username?: unknown;
      expiresAt?: unknown;
    };

    if (
      typeof value.playerId !== 'string' ||
      !PLAYER_ID_PATTERN.test(value.playerId) ||
      typeof value.username !== 'string' ||
      !/^[a-z0-9_]{3,20}$/.test(value.username) ||
      typeof value.expiresAt !== 'number' ||
      value.expiresAt <= Math.floor(Date.now() / 1000)
    ) {
      return null;
    }

    return {
      playerId: value.playerId,
      username: value.username,
      expiresAt: value.expiresAt,
    };
  } catch {
    return null;
  }
}

export const playerSessionCookieName = SESSION_COOKIE;
export const playerSessionMaxAgeSeconds = SESSION_MAX_AGE_SECONDS;
