import { Booking } from '@prisma/client';
import { prisma } from '../config/prisma';
import { ConflictError, NotFoundError } from '../utils/errors';

export interface CreateAtomicBookingInput {
  userId: string;
  eventId: string;
  tickets: number;
}

/**
 * Atomically decrements availableSeats only if the event has not started and enough seats remain,
 * then records the CONFIRMED booking with server-computed integer paise total in the same transaction.
 */
export async function createAtomicBooking(
  input: CreateAtomicBookingInput
): Promise<Booking> {
  return prisma.$transaction(async (tx) => {
    const now = new Date();
    const updated = await tx.event.updateMany({
      where: {
        id: input.eventId,
        availableSeats: { gte: input.tickets },
        dateTime: { gt: now },
      },
      data: {
        availableSeats: { decrement: input.tickets },
      },
    });

    if (updated.count === 0) {
      const existingEvent = await tx.event.findUnique({
        where: { id: input.eventId },
      });

      if (!existingEvent) {
        throw new NotFoundError('Event not found');
      }
      if (existingEvent.dateTime <= now) {
        throw new ConflictError(
          'Cannot book tickets for an event that has already started'
        );
      }
      throw new ConflictError('Insufficient seats available');
    }

    const event = await tx.event.findUniqueOrThrow({
      where: { id: input.eventId },
    });

    const unitPricePaise = event.ticketPricePaise;
    const totalPricePaise = unitPricePaise * input.tickets;

    return tx.booking.create({
      data: {
        userId: input.userId,
        eventId: input.eventId,
        tickets: input.tickets,
        unitPricePaise,
        totalPricePaise,
        status: 'CONFIRMED',
      },
    });
  });
}
