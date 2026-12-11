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

  findById(id: string): BookingRecord | null {
    const row = this.db
      .prepare(`${SELECT_BOOKING_WITH_EVENT} WHERE b.id = ?`)
      .get(id) as unknown as BookingWithEventRow | undefined;

    return row ? toBookingRecord(row) : null;
  }

  listByUser(userId: string): BookingRecord[] {
    const rows = this.db
      .prepare(`${SELECT_BOOKING_WITH_EVENT} WHERE b.user_id = ? ORDER BY b.booked_at DESC`)
      .all(userId) as unknown as BookingWithEventRow[];

    return rows.map(toBookingRecord);
  }

  insert(booking: {
    id: string;
    userId: string;
    eventId: string;
    tickets: number;
    totalCents: number;
    status: BookingStatus;
    bookedAt: string;
  }): void {
    this.db
      .prepare(
        `INSERT INTO bookings (id, user_id, event_id, tickets, total_cents, status, booked_at, cancelled_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, NULL)`,
      )
      .run(
        booking.id,
        booking.userId,
        booking.eventId,
        booking.tickets,
        booking.totalCents,
        booking.status,
        booking.bookedAt,
      );
  }

  markCancelled(id: string, cancelledAt: string): boolean {
    const result = this.db
      .prepare(
        `UPDATE bookings SET status = 'cancelled', cancelled_at = ?
          WHERE id = ? AND status = 'confirmed'`,
      )
      .run(cancelledAt, id);

    return Number(result.changes) > 0;
  }
}
