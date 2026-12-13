import { z } from 'zod';

/**
 * Validates ticket booking payloads (whole number of tickets >= 1).
 */
export const bookTicketsSchema = z.object({
  tickets: z
    .number({
      required_error: 'Ticket count is required',
      invalid_type_error: 'Ticket count must be a whole number',
    })
    .int('Ticket count must be a whole number')
    .min(1, 'At least 1 ticket must be booked'),
});

export type BookTicketsInput = z.infer<typeof bookTicketsSchema>;
