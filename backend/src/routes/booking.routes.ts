import { Router } from 'express';
import {
  cancelBookingController,
  getMyBookingsController,
} from '../controllers/booking.controller';
import { requireAuth } from '../middleware/auth.middleware';

/**
 * Builds the protected booking router mounted under /api/bookings.
 */
export function createBookingRouter(): Router {
  const router = Router();

  router.use(requireAuth);
  router.get('/me', getMyBookingsController);
  router.post('/:id/cancel', cancelBookingController);

  return router;
}
