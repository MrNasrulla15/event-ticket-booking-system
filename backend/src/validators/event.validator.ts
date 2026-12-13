import { z } from 'zod';

const EVENT_CATEGORIES = ['concert', 'conference', 'sports', 'theatre'] as const;

function isHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

const descriptionSchema = z.string().trim().min(1);
const imageUrlSchema = z
  .string()
  .trim()
  .url('Image URL must be valid')
  .refine(isHttpUrl, 'Image URL must use http or https protocol');

/**
 * Validates incoming payloads for admin event creation.
 */
export const createEventSchema = z.object({
  eventCode: z
    .string({ required_error: 'Event code is required' })
    .trim()
    .toUpperCase()
    .min(1, 'Event code is required'),
  name: z
    .string({ required_error: 'Event name is required' })
    .trim()
    .min(1, 'Event name is required'),
  venue: z
    .string({ required_error: 'Venue is required' })
    .trim()
    .min(1, 'Venue is required'),
  category: z.preprocess(
    (value) => (typeof value === 'string' ? value.trim().toLowerCase() : value),
    z.enum(EVENT_CATEGORIES, {
      errorMap: () => ({
        message: 'Category must be one of: concert, conference, sports, theatre',
      }),
    })
  ),
  description: descriptionSchema.optional(),
  imageUrl: imageUrlSchema.optional(),
  dateTime: z.coerce.date({
    required_error: 'Event date and time is required',
    invalid_type_error: 'Event date and time must be a valid date',
  }),
  ticketPricePaise: z
    .number({ required_error: 'Ticket price is required' })
    .int('Ticket price must be a whole number in paise')
    .min(0, 'Ticket price cannot be negative'),
  totalSeats: z
    .number({ required_error: 'Total seats is required' })
    .int('Total seats must be a whole number')
    .min(1, 'Total seats must be at least 1'),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;

function emptyToUndefined(value: unknown): unknown {
  if (typeof value === 'string' && value.trim() === '') {
    return undefined;
  }
  return value;
}

/**
 * Validates and normalizes optional query filters for GET /api/events/search.
 */
export const searchEventsQuerySchema = z
  .object({
    name: z.preprocess(emptyToUndefined, z.string().trim().optional()),
    venue: z.preprocess(emptyToUndefined, z.string().trim().optional()),
    category: z.preprocess(
      (value) => {
        const cleaned = emptyToUndefined(value);
        return typeof cleaned === 'string' ? cleaned.toLowerCase() : cleaned;
      },
      z
        .enum(EVENT_CATEGORIES, {
          errorMap: () => ({
            message: 'Category must be one of: concert, conference, sports, theatre',
          }),
        })
        .optional()
    ),
    startDate: z.preprocess(
      emptyToUndefined,
      z.coerce
        .date({ invalid_type_error: 'startDate must be a valid date' })
        .optional()
    ),
    endDate: z.preprocess(
      emptyToUndefined,
      z.coerce
        .date({ invalid_type_error: 'endDate must be a valid date' })
        .optional()
    ),
    minPricePaise: z.preprocess(
      emptyToUndefined,
      z.coerce
        .number({ invalid_type_error: 'minPricePaise must be a number' })
        .int('minPricePaise must be an integer')
        .min(0, 'minPricePaise cannot be negative')
        .optional()
    ),
    maxPricePaise: z.preprocess(
      emptyToUndefined,
      z.coerce
        .number({ invalid_type_error: 'maxPricePaise must be a number' })
        .int('maxPricePaise must be an integer')
        .min(0, 'maxPricePaise cannot be negative')
        .optional()
    ),
  })
  .refine(
    (data) =>
      data.startDate === undefined ||
      data.endDate === undefined ||
      data.startDate <= data.endDate,
    { message: 'startDate cannot be after endDate', path: ['startDate'] }
  )
  .refine(
    (data) =>
      data.minPricePaise === undefined ||
      data.maxPricePaise === undefined ||
      data.minPricePaise <= data.maxPricePaise,
    {
      message: 'minPricePaise cannot exceed maxPricePaise',
      path: ['minPricePaise'],
    }
  );

export type SearchEventsQuery = z.infer<typeof searchEventsQuerySchema>;

/**
 * Validates incoming payloads for updating an existing event.
 */
export const updateEventSchema = createEventSchema.extend({
  description: descriptionSchema.nullable().optional(),
  imageUrl: imageUrlSchema.nullable().optional(),
});
export type UpdateEventInput = z.infer<typeof updateEventSchema>;

/**
 * Validates incoming payloads for adding seats to an event.
 */
export const addSeatsSchema = z.object({
  seats: z
    .number({ required_error: 'Seat count is required' })
    .int('Seats to add must be a whole number')
    .min(1, 'Seats to add must be at least 1'),
});

export type AddSeatsInput = z.infer<typeof addSeatsSchema>;
