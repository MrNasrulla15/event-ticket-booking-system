import { Router } from 'express';
import { createEventController } from '../controllers/event.controller';
import { requireAdmin, requireAuth } from '../middleware/auth.middleware';

/**
 * Builds the protected event router mounted under /api/events.
 */
export function createEventRouter(): Router {
  const router = Router();

  router.use(requireAuth);
  router.post('/', requireAdmin, createEventController);

  return router;
}
