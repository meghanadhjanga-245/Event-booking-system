import { randomUUID } from 'node:crypto';
import { AppError } from '../../errors/AppError.js';
import { fromCents, toCents } from '../../utils/money.js';
import type { EventRepository } from './event.repository.js';
import type { CreateEventInput, EventSearchInput, UpdateEventInput } from './event.schema.js';
import type { EventCategory, EventRecord } from './event.types.js';

export class EventService {
  constructor(private readonly events: EventRepository) {}

  async list(): Promise<EventRecord[]> {
    return this.events.listUpcoming(new Date().toISOString());
  }

  async search(input: EventSearchInput): Promise<EventRecord[]> {
    const from = input.from ? normalizeBoundary(input.from, 'start') : undefined;
    const to = input.to ? normalizeBoundary(input.to, 'end') : undefined;

    if (from && to && from > to) {
      throw AppError.badRequest('The start of the date range must be before its end');
    }

    return this.events.search(
      {
        name: input.name || undefined,
        venue: input.venue || undefined,
        category: input.category,
        from,
        to,
        minPriceCents: input.minPrice === undefined ? undefined : toCents(input.minPrice),
        maxPriceCents: input.maxPrice === undefined ? undefined : toCents(input.maxPrice),
        availableOnly: input.availableOnly,
        sort: input.sort,
      },
      new Date().toISOString(),
    );
  }

  async getById(id: string): Promise<EventRecord> {
    const event = await this.events.findById(id);
    if (!event) {
      throw AppError.notFound('Event not found');
    }
    return event;
  }

  async create(input: CreateEventInput): Promise<EventRecord> {
    const eventCode = normalizeCode(input.eventCode);
    await this.assertCodeIsFree(eventCode);

    const now = new Date().toISOString();
    const event: EventRecord = {
      id: randomUUID(),
      eventCode,
      name: input.name.trim(),
      venue: input.venue.trim(),
      category: input.category,
      startsAt: new Date(input.startsAt).toISOString(),
      ticketPrice: fromCents(toCents(input.ticketPrice)),
      seatsAvailable: input.seatsAvailable,
      createdAt: now,
      updatedAt: now,
    };

    await this.events.insert({
      ...event,
      priceCents: toCents(event.ticketPrice),
    });

    return event;
  }

  async update(id: string, patch: UpdateEventInput): Promise<EventRecord> {
    const existing = await this.getById(id);

    if (patch.eventCode !== undefined) {
      const eventCode = normalizeCode(patch.eventCode);
      if (eventCode !== existing.eventCode) {
        await this.assertCodeIsFree(eventCode);
      }
    }

    await this.events.update(id, {
      eventCode: patch.eventCode === undefined ? undefined : normalizeCode(patch.eventCode),
      name: patch.name?.trim(),
      venue: patch.venue?.trim(),
      category: patch.category,
      startsAt: patch.startsAt === undefined ? undefined : new Date(patch.startsAt).toISOString(),
      priceCents: patch.ticketPrice === undefined ? undefined : toCents(patch.ticketPrice),
      seatsAvailable: patch.seatsAvailable,
      updatedAt: new Date().toISOString(),
    });

    return this.getById(id);
  }

  async remove(id: string): Promise<void> {
    await this.getById(id);
    await this.events.delete(id);
  }

  async addSeats(id: string, seats: number): Promise<EventRecord> {
    await this.getById(id);
    await this.events.incrementSeats(id, seats, new Date().toISOString());
    return this.getById(id);
  }

  private async assertCodeIsFree(eventCode: string): Promise<void> {
    if (await this.events.findByCode(eventCode)) {
      throw AppError.conflict(`Event code "${eventCode}" is already in use`);
    }
  }
}

function normalizeCode(eventCode: string): string {
  return eventCode.trim().toUpperCase();
}

/**
 * Turns a search boundary into a full ISO timestamp.
 * A date without a time covers the whole day.
 */
function normalizeBoundary(value: string, edge: 'start' | 'end'): string {
  const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
  if (!isDateOnly) {
    return new Date(value).toISOString();
  }

  return edge === 'start' ? `${value}T00:00:00.000Z` : `${value}T23:59:59.999Z`;
}

export type { EventCategory };
