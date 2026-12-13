import { Event } from '@prisma/client';
import {
  createEvent,
  findEventByCode,
  findUpcomingEvents,
} from '../repositories/event.repository';
import { ConflictError } from '../utils/errors';
import {
  CreateEventInput,
  SearchEventsQuery,
} from '../validators/event.validator';

/**
 * Creates a new event record from validated admin input while enforcing eventCode uniqueness.
 */
export async function createNewEvent(input: CreateEventInput): Promise<Event> {
  const existing = await findEventByCode(input.eventCode);
  if (existing) {
    throw new ConflictError('Event code already exists');
  }

  return createEvent(input);
}

/**
 * Returns all upcoming events ordered chronologically.
 */
export async function listUpcomingEvents(): Promise<Event[]> {
  return findUpcomingEvents();
}

/**
 * Searches upcoming events matching validated query filters.
 */
export async function searchUpcomingEvents(
  filters: SearchEventsQuery
): Promise<Event[]> {
  return findUpcomingEvents(filters);
}
