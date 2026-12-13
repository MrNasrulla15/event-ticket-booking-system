import { NextFunction, Request, Response } from 'express';
import { ACCESS_TOKEN_COOKIE_NAME } from '../utils/cookies';
import { UnauthorizedError } from '../utils/errors';
import { verifyAccessToken } from '../utils/jwt';

/**
 * Verifies the HttpOnly access_token cookie and attaches req.user.
 */
export function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  const token = req.cookies?.[ACCESS_TOKEN_COOKIE_NAME] as string | undefined;

  if (!token) {
    next(new UnauthorizedError('Authentication required'));
    return;
  }

  try {
    const payload = verifyAccessToken(token);
    req.user = {
      id: payload.sub,
      role: payload.role,
    };
    next();
  } catch (error) {
    next(error);
  }
}
