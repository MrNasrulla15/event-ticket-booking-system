import { NextFunction, Request, Response } from 'express';
import { env } from '../config/env';
import { loginUser, registerUser } from '../services/auth.service';
import { loginSchema, registerSchema } from '../validators/auth.validator';

const ACCESS_TOKEN_MAX_AGE_MS = 24 * 60 * 60 * 1000;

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

    res.cookie('access_token', accessToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure: env.NODE_ENV === 'production',
      path: '/',
      maxAge: ACCESS_TOKEN_MAX_AGE_MS,
    });

    res.status(200).json({ user });
  } catch (error) {
    next(error);
  }
}
