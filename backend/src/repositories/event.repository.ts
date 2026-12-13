import { Event, Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { ConflictError, NotFoundError } from '../utils/errors';
import {
  CreateEventInput,
  SearchEventsQuery,
  UpdateEventInput,
} from '../validators/event.validator';

function rethrowIfDuplicateEventCode(error: unknown): never {
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  ) {
    throw new ConflictError('Event code already exists');
  }
  throw error;
}

/**
 * Finds an event by its primary ID.
 */
export async function findEventById(id: string): Promise<Event | null> {
  return prisma.event.findUnique({
    where: { id },
  });
}

/**
 * Finds an event by its normalized unique eventCode.
 */
export async function findEventByCode(
  eventCode: string
): Promise<Event | null> {
  return prisma.event.findUnique({
    where: { eventCode },
  });
}

/**
 * Lists upcoming events (strictly after current time), optionally filtered by search criteria.
 */
export async function findUpcomingEvents(
  filters: SearchEventsQuery = {}
): Promise<Event[]> {
  const now = new Date();
  const dateConditions: Prisma.EventWhereInput[] = [{ dateTime: { gt: now } }];

  if (filters.startDate) {
    dateConditions.push({ dateTime: { gte: filters.startDate } });
  }
  if (filters.endDate) {
    dateConditions.push({ dateTime: { lte: filters.endDate } });
  }

  const priceFilter: Prisma.IntFilter = {};
  if (filters.minPricePaise !== undefined) {
    priceFilter.gte = filters.minPricePaise;
  }
  if (filters.maxPricePaise !== undefined) {
    priceFilter.lte = filters.maxPricePaise;
  }

  return prisma.event.findMany({
    where: {
      AND: dateConditions,
      ...(filters.name ? { name: { contains: filters.name } } : {}),
      ...(filters.venue ? { venue: { contains: filters.venue } } : {}),
      ...(filters.category ? { category: filters.category } : {}),
      ...(Object.keys(priceFilter).length > 0
        ? { ticketPricePaise: priceFilter }
        : {}),
    },
    orderBy: { dateTime: 'asc' },
  });
}

/**
 * Persists a new event in SQLite with availableSeats initialized to totalSeats.
 */
export async function createEvent(input: CreateEventInput): Promise<Event> {
  try {
    return await prisma.event.create({
      data: {
        eventCode: input.eventCode,
        name: input.name,
        venue: input.venue,
        category: input.category,
        description: input.description,
        imageUrl: input.imageUrl,
        dateTime: input.dateTime,
        ticketPricePaise: input.ticketPricePaise,
        totalSeats: input.totalSeats,
        availableSeats: input.totalSeats,
      },
    });
  } catch (error) {
    rethrowIfDuplicateEventCode(error);
  }
}

/**
 * Updates an event inside a transaction while preserving reserved seat counts and code uniqueness.
 */
export async function updateEventById(
  id: string,
  input: UpdateEventInput
): Promise<Event> {
  try {
    return await prisma.$transaction(async (tx) => {
      const existing = await tx.event.findUnique({ where: { id } });
      if (!existing) {
        throw new NotFoundError('Event not found');
      }

      const reservedSeats = existing.totalSeats - existing.availableSeats;
      if (input.totalSeats < reservedSeats) {
        throw new ConflictError(
          `Cannot reduce total seats below confirmed reserved seats (${reservedSeats})`
        );
      }

      const nextAvailableSeats = input.totalSeats - reservedSeats;

      return tx.event.update({
        where: { id },
        data: {
          eventCode: input.eventCode,
          name: input.name,
          venue: input.venue,
          category: input.category,
          description: input.description,
          imageUrl: input.imageUrl,
          dateTime: input.dateTime,
          ticketPricePaise: input.ticketPricePaise,
          totalSeats: input.totalSeats,
          availableSeats: nextAvailableSeats,
        },
      });
    });
  } catch (error) {
    rethrowIfDuplicateEventCode(error);
  }
}

/**
 * Atomically adds seats to an upcoming event only if it has not yet started.
 */
export async function addSeatsToEvent(
  id: string,
  seats: number
): Promise<Event> {
  return prisma.$transaction(async (tx) => {
    const now = new Date();
    const updated = await tx.event.updateMany({
      where: {
        id,
        dateTime: { gt: now },
      },
      data: {
        totalSeats: { increment: seats },
        availableSeats: { increment: seats },
      },
    });

    if (updated.count === 0) {
      const existing = await tx.event.findUnique({ where: { id } });
      if (!existing) {
        throw new NotFoundError('Event not found');
      }
      throw new ConflictError(
        'Cannot add seats to an event that has already started'
      );
    }

    return tx.event.findUniqueOrThrow({ where: { id } });
  });
}

/**
 * Deletes an event only if it exists and has zero associated booking records.
 */
export async function deleteEventById(id: string): Promise<void> {
  try {
    await prisma.$transaction(async (tx) => {
      const existing = await tx.event.findUnique({ where: { id } });
      if (!existing) {
        throw new NotFoundError('Event not found');
      }

      const bookingCount = await tx.booking.count({ where: { eventId: id } });
      if (bookingCount > 0) {
        throw new ConflictError(
          'Cannot delete event with existing booking history'
        );
      }

      await tx.event.delete({ where: { id } });
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2003'
    ) {
      throw new ConflictError(
        'Cannot delete event with existing booking history'
      );
    }
    throw error;
  }
}
