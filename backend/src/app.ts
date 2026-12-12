import express, { Express } from 'express';
import { createAuthRouter } from './routes/auth.routes';

/**
 * Creates the Express application instance for HTTP serving and integration tests.
 */
export function createApp(): Express {
  const app = express();

  app.use(express.json());
  app.use('/api/auth', createAuthRouter());

  return app;
}
