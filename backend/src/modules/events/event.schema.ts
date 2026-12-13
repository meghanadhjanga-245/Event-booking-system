import { z } from 'zod';
import { EVENT_CATEGORIES } from './event.types.js';

const hasAtMostTwoDecimals = (value: number): boolean =>
  Math.round(value * 100) === Number((value * 100).toFixed(4));

const futureDateTime = (value: string): boolean => {
  const time = Date.parse(value);
  return !Number.isNaN(time) && time > Date.now();
};

const startsAtField = z
  .string()
  .trim()
  .min(1, 'Start date and time is required')
  .refine((value) => !Number.isNaN(Date.parse(value)), 'Must be a valid ISO date and time')
  .refine(futureDateTime, 'The event must start in the future');

const eventCodeField = z
  .string()
  .trim()
  .min(3, 'Event code must have at least 3 characters')
  .max(20, 'Event code must have at most 20 characters')
  .regex(/^[A-Za-z0-9-]+$/, 'Event code can only contain letters, numbers and dashes');

export const createEventSchema = z.object({
  eventCode: eventCodeField,
  name: z.string().trim().min(1, 'Name is required').max(120),
  venue: z.string().trim().min(1, 'Venue is required').max(160),
  category: z.enum(EVENT_CATEGORIES, {
    errorMap: () => ({ message: `Category must be one of: ${EVENT_CATEGORIES.join(', ')}` }),
  }),
  startsAt: startsAtField,
  ticketPrice: z
    .number({ invalid_type_error: 'Ticket price must be a number' })
    .nonnegative('Ticket price cannot be negative')
    .refine(hasAtMostTwoDecimals, 'Ticket price can have at most 2 decimals'),
  seatsAvailable: z
    .number({ invalid_type_error: 'Seats available must be a number' })
    .int('Seats available must be a whole number')
    .nonnegative('Seats available cannot be negative'),
});

export const updateEventSchema = createEventSchema
  .partial()
  .refine((body) => Object.keys(body).length > 0, 'Provide at least one field to update');

export const addSeatsSchema = z.object({
  seats: z
    .number({ invalid_type_error: 'Seats must be a number' })
    .int('Seats must be a whole number')
    .min(1, 'Add at least 1 seat')
    .max(10_000, 'You can add at most 10000 seats at once'),
});

export const bookTicketsSchema = z.object({
  tickets: z
    .number({ invalid_type_error: 'Tickets must be a number' })
    .int('Tickets must be a whole number')
    .min(1, 'Book at least 1 ticket')
    .max(100, 'You can book at most 100 tickets at once'),
});

const optionalText = (max: number) => z.string().trim().max(max).optional();

export const eventSearchSchema = z.object({
  sort: z
    .enum(['date', 'price', 'seats'], {
      errorMap: () => ({ message: 'Sort must be one of: date, price, seats' }),
    })
    .optional(),
  availableOnly: z.enum(['true', 'false']).transform((value) => value === 'true').optional(),
  name: optionalText(120),
  venue: optionalText(160),
  category: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.enum(EVENT_CATEGORIES, {
      errorMap: () => ({ message: `Category must be one of: ${EVENT_CATEGORIES.join(', ')}` }),
    }))
    .optional(),
  from: z.string().trim().optional(),
  to: z.string().trim().optional(),
  minPrice: z.coerce.number().nonnegative('Minimum price cannot be negative').optional(),
  maxPrice: z.coerce.number().nonnegative('Maximum price cannot be negative').optional(),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type EventSearchInput = z.infer<typeof eventSearchSchema>;
