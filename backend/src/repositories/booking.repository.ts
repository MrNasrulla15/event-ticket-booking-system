import { Booking, Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { ConflictError, ForbiddenError, NotFoundError } from '../utils/errors';

const bookingWithEventInclude = {
  event: {
    select: {
      id: true,
      eventCode: true,
      name: true,
      venue: true,
      category: true,
      dateTime: true,
    },
  },
} as const;

export type BookingWithEvent = Prisma.BookingGetPayload<{
  include: typeof bookingWithEventInclude;
}>;

/**
 * Lists all bookings belonging to the specified user, ordered newest-first with event details.
 */
export async function findBookingsByUserId(
  userId: string
): Promise<BookingWithEvent[]> {
  return prisma.booking.findMany({
    where: { userId },
    include: bookingWithEventInclude,
    orderBy: { bookingTime: 'desc' },
  });
}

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

/**
 * Atomically cancels a CONFIRMED booking owned by userId before the event starts
 * and restores its tickets to event.availableSeats exactly once.
 */
export async function cancelBookingById(
  bookingId: string,
  userId: string
): Promise<Booking> {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.booking.findUnique({
      where: { id: bookingId },
      include: { event: { select: { dateTime: true } } },
    });

    if (!existing) {
      throw new NotFoundError('Booking not found');
    }

    if (existing.userId !== userId) {
      throw new ForbiddenError('You are not authorized to cancel this booking');
    }

    if (existing.event.dateTime <= new Date()) {
      throw new ConflictError(
        'Cannot cancel booking after the event has started'
      );
    }

    const updated = await tx.booking.updateMany({
      where: {
        id: bookingId,
        userId,
        status: 'CONFIRMED',
      },
      data: {
        status: 'CANCELLED',
      },
    });

    if (updated.count === 0) {
      throw new ConflictError('Booking is already cancelled');
    }

    await tx.event.update({
      where: { id: existing.eventId },
      data: {
        availableSeats: { increment: existing.tickets },
      },
    });

    return tx.booking.findUniqueOrThrow({
      where: { id: bookingId },
    });
  });
}
