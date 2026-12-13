import { NextFunction, Request, Response } from 'express';
import { createNewEvent } from '../services/event.service';
import { createEventSchema } from '../validators/event.validator';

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
