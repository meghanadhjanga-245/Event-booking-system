import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { createTursoDatabase } from '../src/db/turso-database.js';
import { ensureAdmin } from '../src/db/seed.js';
import { createApp } from '../src/http/createApp.js';
import type { Db } from '../src/db/database.js';
import { createFakeLibsqlClient } from './fake-libsql-client.js';
import { auth, createEvent, createUser, eventPayload, futureIso } from './helpers.js';

/**
 * The hosted driver is the one used on Vercel, so these tests run the API through
 * it. The client is a stand-in backed by a local SQLite file: the driver's calls,
 * result mapping and transactions are the real code, only the network hop is missing.
 */
const ADMIN = { name: 'Driver Admin', email: 'driver-admin@eventify.test', password: 'Dr1ver-Admin' };

let app: Express;
let db: Db;
let adminToken: string;
let dir: string;

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), 'eventify-turso-'));

  db = createTursoDatabase({
    url: `file:${join(dir, 'eventify.db')}`,
    client: createFakeLibsqlClient(join(dir, 'eventify.db')),
  });

  await db.ready();
  await ensureAdmin(db, ADMIN);
  app = createApp(db);

  const login = await request(app)
    .post('/api/auth/login')
    .send({ email: ADMIN.email, password: ADMIN.password });

  if (login.status !== 200) {
    throw new Error(`Admin login failed: ${login.status} ${JSON.stringify(login.body)}`);
  }
  adminToken = login.body.token;
});

afterAll(() => {
  db.close();
  rmSync(dir, { recursive: true, force: true });
});

describe('hosted database driver', () => {
  it('serves health and stores a user', async () => {
    const health = await request(app).get('/api/health');
    expect(health.status).toBe(200);
    expect(health.body).toEqual({ status: 'ok' });

    const user = await createUser(app, 'libsql-user@example.com');
    expect(user.token).toEqual(expect.any(String));
  });

  it('books inside a transaction, refuses an oversell, and returns seats on cancel', async () => {
    const user = await createUser(app, 'libsql-booking@example.com');
    const event = await createEvent(app, adminToken, {
      eventCode: 'DRIVER-1',
      name: 'Driver Test Show',
      category: 'concert',
      startsAt: futureIso(9),
      ticketPrice: 100,
      seatsAvailable: 5,
    });

    const first = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set(...auth(user.token))
      .send({ tickets: 3 });

    expect(first.status).toBe(201);
    expect(first.body.booking.totalPrice).toBe(300);
    expect(first.body.booking.status).toBe('confirmed');
    expect(first.body.seatsAvailable).toBe(2);

    const tooMany = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set(...auth(user.token))
      .send({ tickets: 3 });

    expect(tooMany.status).toBe(400);
    expect(tooMany.body.error.message).toMatch(/only 2 seats/i);

    const cancel = await request(app)
      .post(`/api/bookings/${first.body.booking.id}/cancel`)
      .set(...auth(user.token));

    expect(cancel.status).toBe(200);
    expect(cancel.body.booking.status).toBe('cancelled');
    expect(cancel.body.seatsAvailable).toBe(5);

    const again = await request(app)
      .post(`/api/bookings/${first.body.booking.id}/cancel`)
      .set(...auth(user.token));

    expect(again.status).toBe(400);

    const mine = await request(app).get('/api/bookings/me').set(...auth(user.token));
    expect(mine.status).toBe(200);
    expect(mine.body.bookings).toHaveLength(1);
    expect(mine.body.bookings[0].status).toBe('cancelled');
  });

  it('rolls the whole transaction back when the work throws', async () => {
    const event = await createEvent(app, adminToken, {
      eventCode: 'DRIVER-2',
      name: 'Rollback Show',
      seatsAvailable: 4,
    });

    await expect(
      db.transaction(async (tx) => {
        await tx.run('UPDATE events SET seats_available = 1 WHERE id = ?', [event.id]);
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');

    const after = await request(app).get(`/api/events/${event.id}`).set(...auth(adminToken));
    expect(after.status).toBe(200);
    expect(after.body.event.seatsAvailable).toBe(4);
  });

  it('keeps search, update and delete working through the driver', async () => {
    const created = await request(app)
      .post('/api/events')
      .set(...auth(adminToken))
      .send(
        eventPayload({
          eventCode: 'DRIVER-3',
          name: 'Driver Search Show',
          venue: 'Driver Hall',
          category: 'theatre',
          seatsAvailable: 12,
        }),
      );

    expect(created.status).toBe(201);
    const id = created.body.event.id;

    const search = await request(app)
      .get('/api/events/search')
      .query({ name: 'search', category: 'theatre', availableOnly: 'true' })
      .set(...auth(adminToken));

    expect(search.status).toBe(200);
    expect(search.body.events.map((event: { id: string }) => event.id)).toContain(id);

    const updated = await request(app)
      .put(`/api/events/${id}`)
      .set(...auth(adminToken))
      .send({ seatsAvailable: 30 });

    expect(updated.status).toBe(200);
    expect(updated.body.event.seatsAvailable).toBe(30);

    const removed = await request(app).delete(`/api/events/${id}`).set(...auth(adminToken));

    expect(removed.status).toBe(204);
  });
});
