import { Event } from '@prisma/client';
import { createEvent, findEventByCode } from '../repositories/event.repository';
import { ConflictError } from '../utils/errors';
import { CreateEventInput } from '../validators/event.validator';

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
