import { Event } from '@prisma/client';
import { prisma } from '../config/prisma';
import { CreateEventInput } from '../validators/event.validator';

/**
 * Persists a new event in SQLite with availableSeats initialized to totalSeats.
 */
export async function createEvent(input: CreateEventInput): Promise<Event> {
  return prisma.event.create({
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
}
