import type { EventCategory } from '../events/event.types.js';

export type BookingStatus = 'confirmed' | 'cancelled';

export interface BookingRow {
  id: string;
  user_id: string;
  event_id: string;
  tickets: number;
  total_cents: number;
  status: BookingStatus;
  booked_at: string;
  cancelled_at: string | null;
}

export interface BookingWithEventRow extends BookingRow {
  event_code: string;
  event_name: string;
  event_venue: string;
  event_category: EventCategory;
  event_starts_at: string;
  event_price_cents: number;
}

export interface BookingEventSummary {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: string;
  ticketPrice: number;
}

export interface BookingRecord {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  totalPrice: number;
  status: BookingStatus;
  bookedAt: string;
  cancelledAt: string | null;
  event: BookingEventSummary;
}

export function toBookingRecord(row: BookingWithEventRow): BookingRecord {
  return {
    id: row.id,
    userId: row.user_id,
    eventId: row.event_id,
    tickets: row.tickets,
    totalPrice: row.total_cents / 100,
    status: row.status,
    bookedAt: row.booked_at,
    cancelledAt: row.cancelled_at,
    event: {
      id: row.event_id,
      eventCode: row.event_code,
      name: row.event_name,
      venue: row.event_venue,
      category: row.event_category,
      startsAt: row.event_starts_at,
      ticketPrice: row.event_price_cents / 100,
    },
  };
}
