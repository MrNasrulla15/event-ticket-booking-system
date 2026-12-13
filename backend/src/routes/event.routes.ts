import { Router } from 'express';
import {
  addSeatsController,
  createEventController,
  listEventsController,
  searchEventsController,
  updateEventController,
} from '../controllers/event.controller';
import { requireAdmin, requireAuth } from '../middleware/auth.middleware';

/**
 * Builds the protected event router mounted under /api/events.
 */
export function createEventRouter(): Router {
  const router = Router();

  router.use(requireAuth);
  router.get('/', listEventsController);
  // Register /search before /:id routes so "search" is never matched as an event ID.
  router.get('/search', searchEventsController);
  router.post('/', requireAdmin, createEventController);
  router.put('/:id', requireAdmin, updateEventController);
  router.post('/:id/add-seats', requireAdmin, addSeatsController);

  return router;
}
