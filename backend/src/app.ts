import express, { Express } from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import { env } from './config/env';
import { errorMiddleware } from './middleware/error.middleware';
import { verifyTrustedOrigin } from './middleware/origin.middleware';
import { createAuthRouter } from './routes/auth.routes';

const trustedOrigin = new URL(env.FRONTEND_URL).origin;

/**
 * Creates the Express application instance for HTTP serving and integration tests.
 */
export function createApp(): Express {
  const app = express();

  app.use(
    cors({
      origin: (requestOrigin, callback) => {
        if (!requestOrigin || requestOrigin === trustedOrigin) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
      credentials: true,
    })
  );
  app.use(express.json());
  app.use(cookieParser());
  app.use(verifyTrustedOrigin);
  app.use('/api/auth', createAuthRouter());
  app.use(errorMiddleware);

  return app;
}
