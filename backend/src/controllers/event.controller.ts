import { NextFunction, Request, Response } from 'express';
import {
  createNewEvent,
  listUpcomingEvents,
  searchUpcomingEvents,
} from '../services/event.service';
import {
  createEventSchema,
  searchEventsQuerySchema,
} from '../validators/event.validator';

/**
 * Handles POST /api/events requests from authenticated admin users.
 */
export async function createEventController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const input = createEventSchema.parse(req.body);
    const event = await createNewEvent(input);

    res.status(201).json({ event });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles GET /api/events requests returning upcoming events.
 */
export async function listEventsController(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const events = await listUpcomingEvents();
    res.status(200).json({ events });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles GET /api/events/search requests with validated filter query params.
 */
export async function searchEventsController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const filters = searchEventsQuerySchema.parse(req.query);
    const events = await searchUpcomingEvents(filters);

    res.status(200).json({ events });
  } catch (error) {
    next(error);
  }
}
