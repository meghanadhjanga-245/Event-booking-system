import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import type { Express } from 'express';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import { createDatabase } from '../src/db/database.js';
import type { LocalDatabase } from '../src/db/local-database.js';
import { createApp } from '../src/http/createApp.js';

/** A throw-away API instance backed by a real SQLite file in the OS temp folder. */
export interface TestContext {
  app: Express;
  db: LocalDatabase;
  cleanup: () => void;
}

export function createTestContext(): TestContext {
  const dir = mkdtempSync(join(tmpdir(), 'eventify-test-'));
  const db = createDatabase(join(dir, 'eventify.db'));
  const app = createApp(db);

  return {
    app,
    db,
    cleanup() {
      db.close();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

export const DEFAULT_PASSWORD = 'Str0ngPassw0rd';

export interface TestUser {
  id: string;
  email: string;
  password: string;
  token: string;
}

/** Registers a normal user through the public API and returns its token. */
export async function createUser(
  app: Express,
  email: string,
  password = DEFAULT_PASSWORD,
): Promise<TestUser> {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ name: 'Test User', email, password });

  if (res.status !== 201) {
    throw new Error(`Could not register ${email}: ${res.status} ${JSON.stringify(res.body)}`);
  }

  return { id: res.body.user.id, email, password, token: res.body.token };
}

/** Inserts an admin user directly, then logs in through the API to get a token. */
export async function createAdmin(
  app: Express,
  db: LocalDatabase,
  email = 'admin@eventify.test',
  password = DEFAULT_PASSWORD,
): Promise<TestUser> {
  const id = randomUUID();
  db.prepare(
    `INSERT INTO users (id, name, email, password_hash, role, created_at)
     VALUES (?, ?, ?, ?, 'admin', ?)`,
  ).run(id, 'Admin User', email, bcrypt.hashSync(password, 4), new Date().toISOString());

  const res = await request(app).post('/api/auth/login').send({ email, password });
  if (res.status !== 200) {
    throw new Error(`Could not log in admin ${email}: ${res.status} ${JSON.stringify(res.body)}`);
  }

  return { id, email, password, token: res.body.token };
}

/** Shorthand for `request(...).set(...auth(token))`. */
export function auth(token: string): [string, string] {
  return ['Authorization', `Bearer ${token}`];
}

export function futureIso(days: number, hours = 0): string {
  return new Date(Date.now() + days * 86_400_000 + hours * 3_600_000).toISOString();
}

export function pastIso(days: number): string {
  return new Date(Date.now() - days * 86_400_000).toISOString();
}

let codeCounter = 0;

/** Keeps event codes unique inside one test file. */
export function uniqueCode(prefix = 'EVT'): string {
  codeCounter += 1;
  return `${prefix}-${1000 + codeCounter}`;
}

export interface EventPayload {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  ticketPrice: number;
  seatsAvailable: number;
}

export function eventPayload(overrides: Partial<EventPayload> = {}): EventPayload {
  return {
    eventCode: uniqueCode(),
    name: 'Neon Nights',
    venue: 'Grand Arena',
    category: 'concert',
    startsAt: futureIso(10),
    ticketPrice: 50,
    seatsAvailable: 100,
    ...overrides,
  };
}

/**
 * Writes an event straight to the database.
 * Used for events the API refuses to create, such as events in the past.
 */
export function insertEvent(db: LocalDatabase, overrides: Partial<EventPayload> = {}): EventPayload {
  const payload = eventPayload(overrides);
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO events
       (id, event_code, name, venue, category, starts_at, price_cents, seats_available, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    randomUUID(),
    payload.eventCode.toUpperCase(),
    payload.name,
    payload.venue,
    payload.category,
    payload.startsAt,
    Math.round(payload.ticketPrice * 100),
    payload.seatsAvailable,
    now,
    now,
  );

  return payload;
}

/** Creates an event through the API as the given admin and returns the event body. */
export async function createEvent(
  app: Express,
  adminToken: string,
  overrides: Partial<EventPayload> = {},
): Promise<Record<string, any>> {
  const res = await request(app)
    .post('/api/events')
    .set(...auth(adminToken))
    .send(eventPayload(overrides));

  if (res.status !== 201) {
    throw new Error(`Could not create event: ${res.status} ${JSON.stringify(res.body)}`);
  }

  return res.body.event;
}
