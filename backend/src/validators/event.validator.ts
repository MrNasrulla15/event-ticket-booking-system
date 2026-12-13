import { z } from 'zod';

const EVENT_CATEGORIES = ['concert', 'conference', 'sports', 'theatre'] as const;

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
  description: z.string().trim().min(1).optional(),
  imageUrl: z.string().trim().url('Image URL must be valid').optional(),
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
