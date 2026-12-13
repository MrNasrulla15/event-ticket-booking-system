import { Router } from 'express';
import { bookTicketsController } from '../controllers/booking.controller';
import {
  addSeatsController,
  createEventController,
  deleteEventController,
  getEventByIdController,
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
  router.get('/:id', getEventByIdController);
  router.post('/', requireAdmin, createEventController);
  router.put('/:id', requireAdmin, updateEventController);
  router.delete('/:id', requireAdmin, deleteEventController);
  router.post('/:id/add-seats', requireAdmin, addSeatsController);
  router.post('/:id/book', bookTicketsController);

  return router;
}
