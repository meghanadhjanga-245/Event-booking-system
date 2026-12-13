import type { Db } from '../../db/database.js';
import type { EventCategory, EventPatch, EventRecord, EventRow, NewEvent } from './event.types.js';
import { toEventRecord } from './event.types.js';

export interface EventSearchFilters {
  name?: string;
  venue?: string;
  category?: EventCategory;
  from?: string;
  to?: string;
  minPriceCents?: number;
  maxPriceCents?: number;
  availableOnly?: boolean;
  sort?: 'date' | 'price' | 'seats';
}

/** All SQL for events lives here; services never build queries. */
export class EventRepository {
  constructor(private readonly db: Db) {}

  findById(id: string): EventRecord | null {
    const row = this.db
      .prepare('SELECT * FROM events WHERE id = ?')
      .get(id) as unknown as EventRow | undefined;
    return row ? toEventRecord(row) : null;
  }

  findByCode(eventCode: string): EventRecord | null {
    const row = this.db
      .prepare('SELECT * FROM events WHERE event_code = ? COLLATE NOCASE')
      .get(eventCode) as unknown as EventRow | undefined;
    return row ? toEventRecord(row) : null;
  }

  listUpcoming(nowIso: string): EventRecord[] {
    const rows = this.db
      .prepare('SELECT * FROM events WHERE starts_at >= ? ORDER BY starts_at ASC')
      .all(nowIso) as unknown as EventRow[];
    return rows.map(toEventRecord);
  }

  search(filters: EventSearchFilters, nowIso: string): EventRecord[] {
    const conditions: string[] = ['starts_at >= ?'];
    const params: (string | number)[] = [nowIso];

    if (filters.name) {
      conditions.push('name LIKE ? COLLATE NOCASE');
      params.push(`%${filters.name}%`);
    }
    if (filters.venue) {
      conditions.push('venue LIKE ? COLLATE NOCASE');
      params.push(`%${filters.venue}%`);
    }
    if (filters.category) {
      conditions.push('category = ? COLLATE NOCASE');
      params.push(filters.category);
    }
    if (filters.from) {
      conditions.push('starts_at >= ?');
      params.push(filters.from);
    }
    if (filters.to) {
      conditions.push('starts_at <= ?');
      params.push(filters.to);
    }
    if (filters.minPriceCents !== undefined) {
      conditions.push('price_cents >= ?');
      params.push(filters.minPriceCents);
    }
    if (filters.maxPriceCents !== undefined) {
      conditions.push('price_cents <= ?');
      params.push(filters.maxPriceCents);
    }
    if (filters.availableOnly) {
      conditions.push('seats_available > 0');
    }

    const orderBy = {
      date: 'starts_at ASC',
      price: 'price_cents ASC, starts_at ASC',
      seats: 'seats_available DESC, starts_at ASC',
    }[filters.sort ?? 'date'];

    const rows = this.db
      .prepare(`SELECT * FROM events WHERE ${conditions.join(' AND ')} ORDER BY ${orderBy}`)
      .all(...params) as unknown as EventRow[];

    return rows.map(toEventRecord);
  }

  insert(event: NewEvent): void {
    this.db
      .prepare(
        `INSERT INTO events
           (id, event_code, name, venue, category, starts_at, price_cents, seats_available, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        event.id,
        event.eventCode,
        event.name,
        event.venue,
        event.category,
        event.startsAt,
        event.priceCents,
        event.seatsAvailable,
        event.createdAt,
        event.updatedAt,
      );
  }

  update(id: string, patch: EventPatch): boolean {
    const columns: [keyof EventPatch, string][] = [
      ['eventCode', 'event_code'],
      ['name', 'name'],
      ['venue', 'venue'],
      ['category', 'category'],
      ['startsAt', 'starts_at'],
      ['priceCents', 'price_cents'],
      ['seatsAvailable', 'seats_available'],
      ['updatedAt', 'updated_at'],
    ];

    const assignments: string[] = [];
    const params: (string | number)[] = [];

    for (const [key, column] of columns) {
      const value = patch[key];
      if (value !== undefined) {
        assignments.push(`${column} = ?`);
        params.push(value);
      }
    }

    if (assignments.length === 0) {
      return false;
    }

    const result = this.db
      .prepare(`UPDATE events SET ${assignments.join(', ')} WHERE id = ?`)
      .run(...params, id);

    return Number(result.changes) > 0;
  }

  delete(id: string): boolean {
    const result = this.db.prepare('DELETE FROM events WHERE id = ?').run(id);
    return Number(result.changes) > 0;
  }

  /** Atomically takes seats only when enough are left, which prevents overselling. */
  decrementSeats(id: string, tickets: number, updatedAt: string): boolean {
    const result = this.db
      .prepare(
        `UPDATE events
            SET seats_available = seats_available - ?, updated_at = ?
          WHERE id = ? AND seats_available >= ?`,
      )
      .run(tickets, updatedAt, id, tickets);

    return Number(result.changes) > 0;
  }

  incrementSeats(id: string, seats: number, updatedAt: string): void {
    this.db
      .prepare(
        'UPDATE events SET seats_available = seats_available + ?, updated_at = ? WHERE id = ?',
      )
      .run(seats, updatedAt, id);
  }
}
