import express, { Express } from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import { env } from './config/env';
import { errorMiddleware } from './middleware/error.middleware';
import { verifyTrustedOrigin } from './middleware/origin.middleware';
import { createAuthRouter } from './routes/auth.routes';
import { createBookingRouter } from './routes/booking.routes';
import { createEventRouter } from './routes/event.routes';

/**
 * Creates the Express application instance for HTTP serving and integration tests.
 */
export function createApp(): Express {
  const app = express();
  app.disable('x-powered-by');

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });

  app.use(
    cors({
      origin: (requestOrigin, callback) => {
        if (!requestOrigin || requestOrigin === env.TRUSTED_ORIGIN) {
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
  app.use('/api/events', createEventRouter());
  app.use('/api/bookings', createBookingRouter());
  app.use(errorMiddleware);

  return app;
}
