import { Router } from 'express';
import { authenticate, requireAdmin } from '../../middleware/auth.js';
import { asyncHandler } from '../../middleware/asyncHandler.js';
import { AppError } from '../../errors/AppError.js';
import {
  addSeatsSchema,
  bookTicketsSchema,
  createEventSchema,
  eventSearchSchema,
  updateEventSchema,
} from './event.schema.js';
import type { EventService } from './event.service.js';
import type { BookingService } from '../bookings/booking.service.js';

/** Removes empty query values so `?name=` behaves like no filter at all. */
function cleanQuery(query: Record<string, unknown>): Record<string, string> {
  const cleaned: Record<string, string> = {};

  for (const [key, value] of Object.entries(query)) {
    const single = Array.isArray(value) ? value[0] : value;
    if (typeof single === 'string' && single.trim() !== '') {
      cleaned[key] = single;
    }
  }

  return cleaned;
}

export function createEventRouter(
  eventService: EventService,
  bookingService: BookingService,
): Router {
  const router = Router();

  router.use(authenticate);

  // Registered before '/:id' so "search" is not read as an event id.
  router.get(
    '/search',
    asyncHandler(async (req, res) => {
      const filters = eventSearchSchema.parse(cleanQuery(req.query as Record<string, unknown>));
      res.status(200).json({ events: await eventService.search(filters) });
    }),
  );

  router.get(
    '/',
    asyncHandler(async (_req, res) => {
      res.status(200).json({ events: await eventService.list() });
    }),
  );

  router.get(
    '/:id',
    asyncHandler(async (req, res) => {
      res.status(200).json({ event: await eventService.getById(req.params.id) });
    }),
  );

  router.post(
    '/',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const input = createEventSchema.parse(req.body);
      res.status(201).json({ event: await eventService.create(input) });
    }),
  );

  router.put(
    '/:id',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const input = updateEventSchema.parse(req.body);
      res.status(200).json({ event: await eventService.update(req.params.id, input) });
    }),
  );

  router.delete(
    '/:id',
    requireAdmin,
    asyncHandler(async (req, res) => {
      await eventService.remove(req.params.id);
      res.status(204).send();
    }),
  );

  router.post(
    '/:id/add-seats',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const { seats } = addSeatsSchema.parse(req.body);
      res.status(200).json({ event: await eventService.addSeats(req.params.id, seats) });
    }),
  );

  router.post(
    '/:id/book',
    asyncHandler(async (req, res) => {
      if (!req.user) {
        throw AppError.unauthorized();
      }
      const { tickets } = bookTicketsSchema.parse(req.body);
      res.status(201).json(await bookingService.book(req.user.id, req.params.id, tickets));
    }),
  );

  return router;
}
