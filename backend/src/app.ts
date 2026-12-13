import express, { Express } from 'express';
import cookieParser from 'cookie-parser';
import { errorMiddleware } from './middleware/error.middleware';
import { createAuthRouter } from './routes/auth.routes';

/**
 * Creates the Express application instance for HTTP serving and integration tests.
 */
export function createApp(): Express {
  const app = express();

  app.use(express.json());
  app.use(cookieParser());
  app.use('/api/auth', createAuthRouter());
  app.use(errorMiddleware);

  return app;
}
