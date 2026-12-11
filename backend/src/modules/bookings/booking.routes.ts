import { Router } from 'express';
import { authenticate } from '../../middleware/auth.js';
import { AppError } from '../../errors/AppError.js';
import type { BookingService } from './booking.service.js';

export function createBookingRouter(bookingService: BookingService): Router {
  const router = Router();

  router.use(authenticate);

  router.get('/me', (req, res) => {
    if (!req.user) {
      throw AppError.unauthorized();
    }
    res.status(200).json({ bookings: bookingService.listForUser(req.user.id) });
  });

  router.post('/:id/cancel', (req, res) => {
    if (!req.user) {
      throw AppError.unauthorized();
    }
    const result = bookingService.cancel(req.user.id, req.params.id);
    res.status(200).json(result);
  });

  return router;
}
