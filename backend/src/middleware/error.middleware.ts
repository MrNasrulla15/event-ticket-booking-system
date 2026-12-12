import { NextFunction, Request, Response } from 'express';
import { AppError } from '../utils/errors';

/**
 * Centralized Express error handler mapping operational errors to safe JSON responses.
 */
export function errorMiddleware(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({ message: err.message });
    return;
  }

  res.status(500).json({ message: 'Internal server error' });
}
