import type { Db } from '../../db/database.js';
import type { BookingRecord, BookingStatus, BookingWithEventRow } from './booking.types.js';
import { toBookingRecord } from './booking.types.js';

const SELECT_BOOKING_WITH_EVENT = `
  SELECT b.*,
         e.event_code      AS event_code,
         e.name            AS event_name,
         e.venue           AS event_venue,
         e.category        AS event_category,
         e.starts_at       AS event_starts_at,
         e.price_cents     AS event_price_cents
    FROM bookings b
    JOIN events e ON e.id = b.event_id
`;

export class BookingRepository {
  constructor(private readonly db: Db) {}

  async findById(id: string): Promise<BookingRecord | null> {
    const row = await this.db.get<BookingWithEventRow>(
      `${SELECT_BOOKING_WITH_EVENT} WHERE b.id = ?`,
      [id],
    );

    return row ? toBookingRecord(row) : null;
  }

  async listByUser(userId: string): Promise<BookingRecord[]> {
    const rows = await this.db.all<BookingWithEventRow>(
      `${SELECT_BOOKING_WITH_EVENT} WHERE b.user_id = ? ORDER BY b.booked_at DESC`,
      [userId],
    );

    return rows.map(toBookingRecord);
  }

  async insert(booking: {
    id: string;
    userId: string;
    eventId: string;
    tickets: number;
    totalCents: number;
    status: BookingStatus;
    bookedAt: string;
  }): Promise<void> {
    await this.db.run(
      `INSERT INTO bookings (id, user_id, event_id, tickets, total_cents, status, booked_at, cancelled_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, NULL)`,
      [
        booking.id,
        booking.userId,
        booking.eventId,
        booking.tickets,
        booking.totalCents,
        booking.status,
        booking.bookedAt,
      ],
    );
  }

  async markCancelled(id: string, cancelledAt: string): Promise<boolean> {
    const result = await this.db.run(
      `UPDATE bookings SET status = 'cancelled', cancelled_at = ?
        WHERE id = ? AND status = 'confirmed'`,
      [cancelledAt, id],
    );

    return result.changes > 0;
  }
}
