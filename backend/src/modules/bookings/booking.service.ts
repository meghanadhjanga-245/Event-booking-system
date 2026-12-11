import { randomUUID } from 'node:crypto';
import { AppError } from '../../errors/AppError.js';
import { inTransaction, type Db } from '../../db/database.js';
import { toCents } from '../../utils/money.js';
import type { EventRepository } from '../events/event.repository.js';
import type { EventRecord } from '../events/event.types.js';
import type { BookingRepository } from './booking.repository.js';
import type { BookingRecord } from './booking.types.js';

export interface BookingResult {
  booking: BookingRecord;
  seatsAvailable: number;
}

export class BookingService {
  constructor(
    private readonly db: Db,
    private readonly bookings: BookingRepository,
    private readonly events: EventRepository,
  ) {}

  book(userId: string, eventId: string, tickets: number): BookingResult {
    const event = this.getEvent(eventId);

    if (hasStarted(event)) {
      throw AppError.badRequest('This event has already started, so it cannot be booked');
    }
    if (event.seatsAvailable === 0) {
      throw AppError.badRequest('This event is sold out');
    }
    if (tickets > event.seatsAvailable) {
      throw AppError.badRequest(
        `Only ${event.seatsAvailable} seats are available for this event`,
      );
    }

    const bookedAt = new Date().toISOString();
    const totalCents = toCents(event.ticketPrice) * tickets;
    const bookingId = randomUUID();

    inTransaction(this.db, () => {
      // Re-check inside the transaction: another request may have taken the seats.
      if (!this.events.decrementSeats(eventId, tickets, bookedAt)) {
        const latest = this.getEvent(eventId);
        throw AppError.badRequest(
          `Only ${latest.seatsAvailable} seats are available for this event`,
        );
      }

      this.bookings.insert({
        id: bookingId,
        userId,
        eventId,
        tickets,
        totalCents,
        status: 'confirmed',
        bookedAt,
      });
    });

    const booking = this.bookings.findById(bookingId);
    if (!booking) {
      throw new AppError(500, 'The booking could not be stored');
    }

    return { booking, seatsAvailable: this.getEvent(eventId).seatsAvailable };
  }

  listForUser(userId: string): BookingRecord[] {
    return this.bookings.listByUser(userId);
  }

  cancel(userId: string, bookingId: string): BookingResult {
    const booking = this.bookings.findById(bookingId);
    if (!booking) {
      throw AppError.notFound('Booking not found');
    }
    if (booking.userId !== userId) {
      throw AppError.forbidden('You can only cancel your own bookings');
    }
    if (booking.status === 'cancelled') {
      throw AppError.badRequest('This booking is already cancelled');
    }

    const event = this.getEvent(booking.eventId);
    if (hasStarted(event)) {
      throw AppError.badRequest('This event has already started, so it cannot be cancelled');
    }

    const cancelledAt = new Date().toISOString();

    inTransaction(this.db, () => {
      if (!this.bookings.markCancelled(bookingId, cancelledAt)) {
        throw AppError.badRequest('This booking is already cancelled');
      }
      this.events.incrementSeats(booking.eventId, booking.tickets, cancelledAt);
    });

    const updated = this.bookings.findById(bookingId);
    if (!updated) {
      throw new AppError(500, 'The cancellation could not be stored');
    }

    return {
      booking: updated,
      seatsAvailable: this.getEvent(booking.eventId).seatsAvailable,
    };
  }

  private getEvent(eventId: string): EventRecord {
    const event = this.events.findById(eventId);
    if (!event) {
      throw AppError.notFound('Event not found');
    }
    return event;
  }
}

function hasStarted(event: EventRecord): boolean {
  return Date.parse(event.startsAt) <= Date.now();
}
