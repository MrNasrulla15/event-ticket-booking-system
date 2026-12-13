import { Event, Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { ConflictError } from '../utils/errors';
import {
  CreateEventInput,
  SearchEventsQuery,
} from '../validators/event.validator';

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
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      throw new ConflictError('Event code already exists');
    }
    throw error;
  }
}
