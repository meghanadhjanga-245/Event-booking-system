import { randomUUID } from 'node:crypto';
import { AppError } from '../../errors/AppError.js';
import type { Db } from '../../db/database.js';
import { toCents } from '../../utils/money.js';
import { EventRepository } from '../events/event.repository.js';
import type { EventRecord } from '../events/event.types.js';
import { BookingRepository } from './booking.repository.js';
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

  async book(userId: string, eventId: string, tickets: number): Promise<BookingResult> {
    const event = await this.getEvent(eventId);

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

    await this.db.transaction(async (tx) => {
      const events = new EventRepository(tx);
      const bookings = new BookingRepository(tx);

      // The conditional UPDATE is the guard: two buyers cannot take the same seat.
      if (!(await events.decrementSeats(eventId, tickets, bookedAt))) {
        const latest = await events.findById(eventId);
        throw AppError.badRequest(
          `Only ${latest?.seatsAvailable ?? 0} seats are available for this event`,
        );
      }

      await bookings.insert({
        id: bookingId,
        userId,
        eventId,
        tickets,
        totalCents,
        status: 'confirmed',
        bookedAt,
      });
    });

    const booking = await this.bookings.findById(bookingId);
    if (!booking) {
      throw new AppError(500, 'The booking could not be stored');
    }

    return { booking, seatsAvailable: (await this.getEvent(eventId)).seatsAvailable };
  }

  async listForUser(userId: string): Promise<BookingRecord[]> {
    return this.bookings.listByUser(userId);
  }

  async cancel(userId: string, bookingId: string): Promise<BookingResult> {
    const booking = await this.bookings.findById(bookingId);
    if (!booking) {
      throw AppError.notFound('Booking not found');
    }
    if (booking.userId !== userId) {
      throw AppError.forbidden('You can only cancel your own bookings');
    }
    if (booking.status === 'cancelled') {
      throw AppError.badRequest('This booking is already cancelled');
    }

    const event = await this.getEvent(booking.eventId);
    if (hasStarted(event)) {
      throw AppError.badRequest('This event has already started, so it cannot be cancelled');
    }

    const cancelledAt = new Date().toISOString();

    await this.db.transaction(async (tx) => {
      const bookings = new BookingRepository(tx);
      const events = new EventRepository(tx);

      if (!(await bookings.markCancelled(bookingId, cancelledAt))) {
        throw AppError.badRequest('This booking is already cancelled');
      }
      await events.incrementSeats(booking.eventId, booking.tickets, cancelledAt);
    });

    const updated = await this.bookings.findById(bookingId);
    if (!updated) {
      throw new AppError(500, 'The cancellation could not be stored');
    }

    return {
      booking: updated,
      seatsAvailable: (await this.getEvent(booking.eventId)).seatsAvailable,
    };
  }

  private async getEvent(eventId: string): Promise<EventRecord> {
    const event = await this.events.findById(eventId);
    if (!event) {
      throw AppError.notFound('Event not found');
    }
    return event;
  }
}

function hasStarted(event: EventRecord): boolean {
  return Date.parse(event.startsAt) <= Date.now();
}
