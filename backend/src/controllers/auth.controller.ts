import { NextFunction, Request, Response } from 'express';
import { getCurrentUser, loginUser, registerUser } from '../services/auth.service';
import {
  ACCESS_TOKEN_COOKIE_NAME,
  getAuthCookieClearOptions,
  getAuthCookieOptions,
} from '../utils/cookies';
import { UnauthorizedError } from '../utils/errors';
import { loginSchema, registerSchema } from '../validators/auth.validator';

/**
 * Handles HTTP user registration requests and delegates business logic to auth.service.
 */
export async function registerController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const input = registerSchema.parse(req.body);
    const user = await registerUser(input);

    res.status(201).json({ user });
  } catch (error) {
    next(error);
  }
}

/**
 * Authenticates a user and sets the signed JWT in an HttpOnly cookie.
 */
export async function loginController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const input = loginSchema.parse(req.body);
    const { user, accessToken } = await loginUser(input);

    res.cookie(ACCESS_TOKEN_COOKIE_NAME, accessToken, getAuthCookieOptions());
    res.status(200).json({ user });
  } catch (error) {
    next(error);
  }
}

/**
 * Returns the currently authenticated user's profile.
 */
export async function meController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new UnauthorizedError('Authentication required');
    }

    const user = await getCurrentUser(req.user.id);
    res.status(200).json({ user });
  } catch (error) {
    next(error);
  }
}

/**
 * Clears the HttpOnly access_token cookie to log the user out.
 */
export function logoutController(_req: Request, res: Response): void {
  res.clearCookie(ACCESS_TOKEN_COOKIE_NAME, getAuthCookieClearOptions());
  res.status(200).json({ message: 'Logged out successfully' });
}
