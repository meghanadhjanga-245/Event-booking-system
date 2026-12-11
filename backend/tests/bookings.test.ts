import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import {
  auth,
  createAdmin,
  createEvent,
  createTestContext,
  createUser,
  pastIso,
  type TestContext,
  type TestUser,
} from './helpers.js';

let ctx: TestContext;
let admin: TestUser;
let alice: TestUser;
let bob: TestUser;

beforeAll(async () => {
  ctx = createTestContext();
  admin = await createAdmin(ctx.app, ctx.db);
  alice = await createUser(ctx.app, 'alice@example.com');
  bob = await createUser(ctx.app, 'bob@example.com');
});

afterAll(() => {
  ctx.cleanup();
});

const book = (eventId: string, token: string, body: Record<string, unknown>) =>
  request(ctx.app)
    .post(`/api/events/${eventId}/book`)
    .set(...auth(token))
    .send(body);

const getEvent = async (eventId: string) => {
  const res = await request(ctx.app).get(`/api/events/${eventId}`).set(...auth(alice.token));
  return res.body.event;
};

describe('POST /api/events/:id/book', () => {
  it('books tickets, stores the total price and reduces the seats available', async () => {
    const event = await createEvent(ctx.app, admin.token, { seatsAvailable: 100, ticketPrice: 50 });

    const res = await book(event.id, alice.token, { tickets: 2 });

    expect(res.status).toBe(201);
    expect(res.body.booking).toMatchObject({
      eventId: event.id,
      userId: alice.id,
      tickets: 2,
      totalPrice: 100,
      status: 'confirmed',
    });
    expect(res.body.booking.id).toEqual(expect.any(String));
    expect(new Date(res.body.booking.bookedAt).toString()).not.toBe('Invalid Date');
    expect(res.body.seatsAvailable).toBe(98);

    const updated = await getEvent(event.id);
    expect(updated.seatsAvailable).toBe(98);
  });

  it('keeps cents exact when it multiplies the price', async () => {
    const event = await createEvent(ctx.app, admin.token, { ticketPrice: 33.33 });

    const res = await book(event.id, alice.token, { tickets: 3 });

    expect(res.status).toBe(201);
    expect(res.body.booking.totalPrice).toBe(99.99);
  });

  it('allows a booking for every last seat', async () => {
    const event = await createEvent(ctx.app, admin.token, { seatsAvailable: 3 });

    const res = await book(event.id, alice.token, { tickets: 3 });

    expect(res.status).toBe(201);
    expect(res.body.seatsAvailable).toBe(0);
  });

  it('rejects more tickets than the seats available and leaves the seats unchanged', async () => {
    const event = await createEvent(ctx.app, admin.token, { seatsAvailable: 5 });

    const res = await book(event.id, alice.token, { tickets: 6 });

    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/only 5 seats/i);
    expect((await getEvent(event.id)).seatsAvailable).toBe(5);
  });

  it.each([0, -2, 1.5, 'two', null, undefined])(
    'rejects an invalid ticket count (%s) with 400 and leaves the seats unchanged',
    async (tickets) => {
      const event = await createEvent(ctx.app, admin.token, { seatsAvailable: 10 });

      const res = await book(event.id, alice.token, { tickets });

      expect(res.status).toBe(400);
      expect((await getEvent(event.id)).seatsAvailable).toBe(10);
    },
  );

  it('rejects a booking for an event that has already started', async () => {
    const event = await createEvent(ctx.app, admin.token);
    ctx.db
      .prepare('UPDATE events SET starts_at = ? WHERE id = ?')
      .run(pastIso(1), event.id);

    const res = await book(event.id, alice.token, { tickets: 1 });

    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/already started|past/i);
  });

  it('rejects a booking for a sold-out event', async () => {
    const event = await createEvent(ctx.app, admin.token, { seatsAvailable: 1 });
    await book(event.id, alice.token, { tickets: 1 });

    const res = await book(event.id, bob.token, { tickets: 1 });

    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/sold out/i);
  });

  it('returns 404 for an unknown event', async () => {
    const res = await book('missing-event', alice.token, { tickets: 1 });

    expect(res.status).toBe(404);
  });

  it('rejects a booking without a token with 401', async () => {
    const event = await createEvent(ctx.app, admin.token);

    const res = await request(ctx.app)
      .post(`/api/events/${event.id}/book`)
      .send({ tickets: 1 });

    expect(res.status).toBe(401);
  });
});

describe('GET /api/bookings/me', () => {
  it('returns only the bookings of the logged-in user', async () => {
    const aliceEvent = await createEvent(ctx.app, admin.token, { seatsAvailable: 10 });
    const bobEvent = await createEvent(ctx.app, admin.token, { seatsAvailable: 10 });
    await book(aliceEvent.id, alice.token, { tickets: 1 });
    await book(bobEvent.id, bob.token, { tickets: 2 });

    const res = await request(ctx.app).get('/api/bookings/me').set(...auth(bob.token));

    expect(res.status).toBe(200);
    expect(res.body.bookings).toHaveLength(1);
    expect(res.body.bookings[0].eventId).toBe(bobEvent.id);
    expect(res.body.bookings[0].event.name).toBe(bobEvent.name);
    expect(res.body.bookings[0].event.venue).toBe(bobEvent.venue);
  });

  it('returns an empty list for a user without bookings', async () => {
    const fresh = await createUser(ctx.app, `fresh-${Date.now()}@example.com`);

    const res = await request(ctx.app).get('/api/bookings/me').set(...auth(fresh.token));

    expect(res.status).toBe(200);
    expect(res.body.bookings).toEqual([]);
  });
});

describe('POST /api/bookings/:id/cancel', () => {
  it('cancels a booking, marks it cancelled and returns the seats', async () => {
    const event = await createEvent(ctx.app, admin.token, { seatsAvailable: 10 });
    const booked = await book(event.id, alice.token, { tickets: 3 });

    const res = await request(ctx.app)
      .post(`/api/bookings/${booked.body.booking.id}/cancel`)
      .set(...auth(alice.token));

    expect(res.status).toBe(200);
    expect(res.body.booking.status).toBe('cancelled');
    expect(new Date(res.body.booking.cancelledAt).toString()).not.toBe('Invalid Date');
    expect((await getEvent(event.id)).seatsAvailable).toBe(10);
  });

  it('rejects a second cancellation with 400', async () => {
    const event = await createEvent(ctx.app, admin.token, { seatsAvailable: 10 });
    const booked = await book(event.id, alice.token, { tickets: 1 });
    const bookingId = booked.body.booking.id;
    await request(ctx.app).post(`/api/bookings/${bookingId}/cancel`).set(...auth(alice.token));

    const res = await request(ctx.app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set(...auth(alice.token));

    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/already cancelled/i);
    expect((await getEvent(event.id)).seatsAvailable).toBe(10);
  });

  it('rejects a cancellation from another user with 403', async () => {
    const event = await createEvent(ctx.app, admin.token, { seatsAvailable: 10 });
    const booked = await book(event.id, alice.token, { tickets: 1 });

    const res = await request(ctx.app)
      .post(`/api/bookings/${booked.body.booking.id}/cancel`)
      .set(...auth(bob.token));

    expect(res.status).toBe(403);
  });

  it('rejects a cancellation after the event has started', async () => {
    const event = await createEvent(ctx.app, admin.token, { seatsAvailable: 10 });
    const booked = await book(event.id, alice.token, { tickets: 2 });
    ctx.db.prepare('UPDATE events SET starts_at = ? WHERE id = ?').run(pastIso(1), event.id);

    const res = await request(ctx.app)
      .post(`/api/bookings/${booked.body.booking.id}/cancel`)
      .set(...auth(alice.token));

    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/already started/i);
  });

  it('returns 404 for an unknown booking', async () => {
    const res = await request(ctx.app)
      .post('/api/bookings/does-not-exist/cancel')
      .set(...auth(alice.token));

    expect(res.status).toBe(404);
  });

  it('shows the cancelled booking in the booking list', async () => {
    const event = await createEvent(ctx.app, admin.token, { seatsAvailable: 10 });
    const booked = await book(event.id, alice.token, { tickets: 1 });
    await request(ctx.app)
      .post(`/api/bookings/${booked.body.booking.id}/cancel`)
      .set(...auth(alice.token));

    const res = await request(ctx.app).get('/api/bookings/me').set(...auth(alice.token));
    const found = res.body.bookings.find(
      (booking: { id: string }) => booking.id === booked.body.booking.id,
    );

    expect(found.status).toBe('cancelled');
  });
});

describe('seat accounting under concurrency', () => {
  it('never oversells when several users book the same event at once', async () => {
    const event = await createEvent(ctx.app, admin.token, { seatsAvailable: 5 });

    const attempts = await Promise.all(
      Array.from({ length: 10 }, () => book(event.id, alice.token, { tickets: 1 })),
    );

    const created = attempts.filter((res) => res.status === 201);
    const remaining = (await getEvent(event.id)).seatsAvailable;

    expect(created).toHaveLength(5);
    expect(remaining).toBe(0);
  });
});
