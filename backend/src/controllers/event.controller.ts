import { NextFunction, Request, Response } from 'express';
import {
  addEventSeats,
  createNewEvent,
  deleteEvent,
  getEventById,
  listUpcomingEvents,
  searchUpcomingEvents,
  updateEvent,
} from '../services/event.service';
import {
  addSeatsSchema,
  createEventSchema,
  searchEventsQuerySchema,
  updateEventSchema,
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

/**
 * Handles GET /api/events/:id requests returning single event details.
 */
export async function getEventByIdController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const event = await getEventById(req.params.id);
    res.status(200).json({ event });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles PUT /api/events/:id requests from authenticated admin users.
 */
export async function updateEventController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const input = updateEventSchema.parse(req.body);
    const event = await updateEvent(req.params.id, input);

    res.status(200).json({ event });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles POST /api/events/:id/add-seats requests from authenticated admin users.
 */
export async function addSeatsController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { seats } = addSeatsSchema.parse(req.body);
    const event = await addEventSeats(req.params.id, seats);

    res.status(200).json({ event });
  } catch (error) {
    next(error);
  }
}

/**
 * Handles DELETE /api/events/:id requests from authenticated admin users.
 */
export async function deleteEventController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    await deleteEvent(req.params.id);
    res.status(200).json({ message: 'Event deleted successfully' });
  } catch (error) {
    next(error);
  }
}
