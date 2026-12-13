import express, { type Express } from 'express';
import cors from 'cors';
import type { Db } from '../db/database.js';
import { errorHandler, notFoundHandler } from '../middleware/errorHandler.js';
import { UserRepository } from '../modules/auth/user.repository.js';
import { AuthService } from '../modules/auth/auth.service.js';
import { createAuthRouter } from '../modules/auth/auth.routes.js';
import { EventRepository } from '../modules/events/event.repository.js';
import { EventService } from '../modules/events/event.service.js';
import { createEventRouter } from '../modules/events/event.routes.js';
import { BookingRepository } from '../modules/bookings/booking.repository.js';
import { BookingService } from '../modules/bookings/booking.service.js';
import { createBookingRouter } from '../modules/bookings/booking.routes.js';

/**
 * Builds the Express application from a database handle.
 * Tests pass a temporary database; the server passes the real one.
 */
export function createApp(db: Db): Express {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '100kb' }));

  const userRepository = new UserRepository(db);
  const eventRepository = new EventRepository(db);
  const bookingRepository = new BookingRepository(db);

  const authService = new AuthService(userRepository);
  const eventService = new EventService(eventRepository);
  const bookingService = new BookingService(db, bookingRepository, eventRepository);

  // Opening the deployed API in a browser should explain what it is, not show a 404.
  app.get('/', (_req, res) => {
    res.status(200).json({
      name: 'Eventify API',
      status: 'ok',
      health: '/api/health',
      message: 'This is the Eventify REST API. The web app is a separate deploy.',
    });
  });

  app.get('/api/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  app.use('/api/auth', createAuthRouter(authService));
  app.use('/api/events', createEventRouter(eventService, bookingService));
  app.use('/api/bookings', createBookingRouter(bookingService));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
