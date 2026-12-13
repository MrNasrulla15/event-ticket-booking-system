import { CookieOptions } from 'express';
import { env } from '../config/env';

export const ACCESS_TOKEN_COOKIE_NAME = 'access_token';

const ACCESS_TOKEN_MAX_AGE_MS = 24 * 60 * 60 * 1000;

/**
 * Returns base cookie options shared when setting or clearing the auth cookie.
 */
export function getAuthCookieClearOptions(): CookieOptions {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    path: '/',
  };
}

/**
 * Returns full cookie options (including expiration) used when issuing a JWT cookie.
 */
export function getAuthCookieOptions(): CookieOptions {
  return {
    ...getAuthCookieClearOptions(),
    maxAge: ACCESS_TOKEN_MAX_AGE_MS,
  };
}
