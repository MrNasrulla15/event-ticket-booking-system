import { Event } from '@prisma/client';
import {
  addSeatsToEvent,
  createEvent,
  deleteEventById,
  findEventByCode,
  findEventById,
  findUpcomingEvents,
  updateEventById,
} from '../repositories/event.repository';
import { ConflictError, NotFoundError } from '../utils/errors';
import {
  CreateEventInput,
  SearchEventsQuery,
  UpdateEventInput,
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

/**
 * Returns a single event by ID or throws 404 if not found.
 */
export async function getEventById(id: string): Promise<Event> {
  const event = await findEventById(id);
  if (!event) {
    throw new NotFoundError('Event not found');
  }
  return event;
}

/**
 * Updates an existing event while preserving seat reservation invariants.
 */
export async function updateEvent(
  id: string,
  input: UpdateEventInput
): Promise<Event> {
  return updateEventById(id, input);
}

/**
 * Adds seats to an upcoming event.
 */
export async function addEventSeats(
  id: string,
  seats: number
): Promise<Event> {
  return addSeatsToEvent(id, seats);
}

/**
 * Deletes an event if it has no booking history.
 */
export async function deleteEvent(id: string): Promise<void> {
  await deleteEventById(id);
}
