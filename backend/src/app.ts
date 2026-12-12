import express, { Express, NextFunction, Request, Response } from 'express';
import { createAuthRouter } from './routes/auth.routes';
import { AppError } from './utils/errors';

/**
 * Creates the Express application instance for HTTP serving and integration tests.
 */
export function createApp(): Express {
  const app = express();

  app.use(express.json());
  app.use('/api/auth', createAuthRouter());

  app.use(
    (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
      if (err instanceof AppError) {
        res.status(err.statusCode).json({ message: err.message });
        return;
      }

      res.status(500).json({ message: 'Internal server error' });
    }
  );

  return app;
}
