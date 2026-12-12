import { NextFunction, Request, Response } from 'express';
import { registerUser } from '../services/auth.service';

interface RegisterRequestBody {
  name: string;
  email: string;
  password: string;
}

/**
 * Handles HTTP user registration requests and delegates business logic to auth.service.
 */
export async function registerController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { name, email, password } = req.body as RegisterRequestBody;
    const user = await registerUser({ name, email, password });

    res.status(201).json({ user });
  } catch (error) {
    next(error);
  }
}
