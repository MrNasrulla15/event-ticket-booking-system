import { Event } from '@prisma/client';
import { createEvent } from '../repositories/event.repository';
import { CreateEventInput } from '../validators/event.validator';

/**
 * Creates a new event record from validated admin input.
 */
export async function createNewEvent(input: CreateEventInput): Promise<Event> {
  return createEvent(input);
}
