import { NextFunction, Request, Response } from 'express';
import { env } from '../config/env';
import { ForbiddenError } from '../utils/errors';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const trustedOrigin = new URL(env.FRONTEND_URL).origin;

function parseOrigin(headerValue: string): string | null {
  try {
    return new URL(headerValue).origin;
  } catch {
    return null;
  }
}

/**
 * Rejects browser state-changing requests whose Origin or Referer does not match FRONTEND_URL.
 */
export function verifyTrustedOrigin(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  if (!MUTATING_METHODS.has(req.method.toUpperCase())) {
    next();
    return;
  }

  const originHeader = req.get('origin');
  if (originHeader) {
    if (parseOrigin(originHeader) !== trustedOrigin) {
      next(new ForbiddenError('Untrusted request origin'));
      return;
    }
    next();
    return;
  }

  const refererHeader = req.get('referer');
  if (refererHeader && parseOrigin(refererHeader) !== trustedOrigin) {
    next(new ForbiddenError('Untrusted request origin'));
    return;
  }

  next();
}
