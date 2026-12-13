import type { Db, SqlArg } from '../../db/database.js';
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

  async findById(id: string): Promise<EventRecord | null> {
    const row = await this.db.get<EventRow>('SELECT * FROM events WHERE id = ?', [id]);
    return row ? toEventRecord(row) : null;
  }

  async findByCode(eventCode: string): Promise<EventRecord | null> {
    const row = await this.db.get<EventRow>(
      'SELECT * FROM events WHERE event_code = ? COLLATE NOCASE',
      [eventCode],
    );
    return row ? toEventRecord(row) : null;
  }

  async listUpcoming(nowIso: string): Promise<EventRecord[]> {
    const rows = await this.db.all<EventRow>(
      'SELECT * FROM events WHERE starts_at >= ? ORDER BY starts_at ASC',
      [nowIso],
    );
    return rows.map(toEventRecord);
  }

  async search(filters: EventSearchFilters, nowIso: string): Promise<EventRecord[]> {
    const conditions: string[] = ['starts_at >= ?'];
    const params: SqlArg[] = [nowIso];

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

    const rows = await this.db.all<EventRow>(
      `SELECT * FROM events WHERE ${conditions.join(' AND ')} ORDER BY ${orderBy}`,
      params,
    );

    return rows.map(toEventRecord);
  }

  async insert(event: NewEvent): Promise<void> {
    await this.db.run(
      `INSERT INTO events
         (id, event_code, name, venue, category, starts_at, price_cents, seats_available, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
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
      ],
    );
  }

  async update(id: string, patch: EventPatch): Promise<boolean> {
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
    const params: SqlArg[] = [];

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

    const result = await this.db.run(
      `UPDATE events SET ${assignments.join(', ')} WHERE id = ?`,
      [...params, id],
    );

    return result.changes > 0;
  }

  async delete(id: string): Promise<boolean> {
    const result = await this.db.run('DELETE FROM events WHERE id = ?', [id]);
    return result.changes > 0;
  }

  /** Atomically takes seats only when enough are left, which prevents overselling. */
  async decrementSeats(id: string, tickets: number, updatedAt: string): Promise<boolean> {
    const result = await this.db.run(
      `UPDATE events
          SET seats_available = seats_available - ?, updated_at = ?
        WHERE id = ? AND seats_available >= ?`,
      [tickets, updatedAt, id, tickets],
    );

    return result.changes > 0;
  }

  async incrementSeats(id: string, seats: number, updatedAt: string): Promise<void> {
    await this.db.run(
      'UPDATE events SET seats_available = seats_available + ?, updated_at = ? WHERE id = ?',
      [seats, updatedAt, id],
    );
  }
}
