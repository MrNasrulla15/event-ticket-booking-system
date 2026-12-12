import { NextFunction, Request, Response } from 'express';
import { registerUser } from '../services/auth.service';
import { registerSchema } from '../validators/auth.validator';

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
