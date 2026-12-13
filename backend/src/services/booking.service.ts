import { Booking } from '@prisma/client';
import {
  BookingWithEvent,
  createAtomicBooking,
  CreateAtomicBookingInput,
  findBookingsByUserId,
} from '../repositories/booking.repository';

/**
 * Books tickets for an upcoming event while guaranteeing atomic seat decrement and server-side pricing.
 */
export async function bookTickets(
  input: CreateAtomicBookingInput
): Promise<Booking> {
  return createAtomicBooking(input);
}

/**
 * Returns booking history for the authenticated user.
 */
export async function getMyBookings(
  userId: string
): Promise<BookingWithEvent[]> {
  return findBookingsByUserId(userId);
}
