import { NextFunction, Request, Response } from 'express';
import {
  bookTickets,
  cancelUserBooking,
  getMyBookings,
} from '../services/booking.service';
import { UnauthorizedError } from '../utils/errors';
import { bookTicketsSchema } from '../validators/booking.validator';

/**
 * Handles POST /api/events/:id/book requests from authenticated users.
 */
export async function bookTicketsController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new UnauthorizedError('Authentication required');
    }

    const { tickets } = bookTicketsSchema.parse(req.body);
    const booking = await bookTickets({
      userId: req.user.id,
      eventId: req.params.id,
      tickets,
    });

    res.status(201).json({ booking });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles GET /api/bookings/me requests returning the logged-in user's bookings.
 */
export async function getMyBookingsController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new UnauthorizedError('Authentication required');
    }

    const bookings = await getMyBookings(req.user.id);
    res.status(200).json({ bookings });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles POST /api/bookings/:id/cancel requests from the booking owner.
 */
export async function cancelBookingController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new UnauthorizedError('Authentication required');
    }

    const booking = await cancelUserBooking(req.params.id, req.user.id);
    res.status(200).json({ booking });
  } catch (error) {
    next(error);
  }
}
