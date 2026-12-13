import { Booking } from '@prisma/client';
import {
  createAtomicBooking,
  CreateAtomicBookingInput,
} from '../repositories/booking.repository';

/**
 * Books tickets for an upcoming event while guaranteeing atomic seat decrement and server-side pricing.
 */
export async function bookTickets(
  input: CreateAtomicBookingInput
): Promise<Booking> {
  return createAtomicBooking(input);
}
