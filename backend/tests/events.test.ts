import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import {
  auth,
  createAdmin,
  createEvent,
  eventPayload,
  futureIso,
  insertEvent,
  pastIso,
  type TestContext,
  type TestUser,
  createTestContext,
  createUser,
} from './helpers.js';

let ctx: TestContext;
let admin: TestUser;
let member: TestUser;

beforeAll(async () => {
  ctx = createTestContext();
  admin = await createAdmin(ctx.app, ctx.db);
  member = await createUser(ctx.app, 'member@example.com');
});

afterAll(() => {
  ctx.cleanup();
});

describe('POST /api/events', () => {
  it('lets an admin create an event', async () => {
    const payload = eventPayload({ seatsAvailable: 120, ticketPrice: 75.5 });

    const res = await request(ctx.app)
      .post('/api/events')
      .set(...auth(admin.token))
      .send(payload);

    expect(res.status).toBe(201);
    expect(res.body.event).toMatchObject({
      eventCode: payload.eventCode,
      name: payload.name,
      venue: payload.venue,
      category: 'concert',
      ticketPrice: 75.5,
      seatsAvailable: 120,
    });
    expect(res.body.event.id).toEqual(expect.any(String));
    expect(new Date(res.body.event.startsAt).toISOString()).toBe(payload.startsAt);
  });

  it('rejects a request from a normal user with 403', async () => {
    const res = await request(ctx.app)
      .post('/api/events')
      .set(...auth(member.token))
      .send(eventPayload());

    expect(res.status).toBe(403);
    expect(res.body.error.message).toMatch(/admin/i);
  });

  it('rejects a request without a token with 401', async () => {
    const res = await request(ctx.app).post('/api/events').send(eventPayload());

    expect(res.status).toBe(401);
  });

  it('rejects a duplicate event code with 409', async () => {
    const created = await createEvent(ctx.app, admin.token);

    const res = await request(ctx.app)
      .post('/api/events')
      .set(...auth(admin.token))
      .send(eventPayload({ eventCode: created.eventCode }));

    expect(res.status).toBe(409);
    expect(res.body.error.message).toMatch(/event code/i);
  });

  it('treats event codes as case-insensitive when checking duplicates', async () => {
    const created = await createEvent(ctx.app, admin.token);

    const res = await request(ctx.app)
      .post('/api/events')
      .set(...auth(admin.token))
      .send(eventPayload({ eventCode: String(created.eventCode).toLowerCase() }));

    expect(res.status).toBe(409);
  });

  it.each([
    ['a missing name', { name: '' }],
    ['an unknown category', { category: 'rave' }],
    ['a negative price', { ticketPrice: -5 }],
    ['a price with more than two decimals', { ticketPrice: 10.555 }],
    ['negative seats', { seatsAvailable: -1 }],
    ['a start date in the past', { startsAt: pastIso(1) }],
    ['an unparseable start date', { startsAt: 'next friday' }],
    ['a missing event code', { eventCode: '' }],
  ])('rejects a payload with %s with 400', async (_label, overrides) => {
    const res = await request(ctx.app)
      .post('/api/events')
      .set(...auth(admin.token))
      .send(eventPayload(overrides as Record<string, unknown>));

    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/validation/i);
  });
});

describe('GET /api/events', () => {
  it('returns only upcoming events, soonest first', async () => {
    const soon = await createEvent(ctx.app, admin.token, {
      name: 'Soon Event',
      startsAt: futureIso(1),
    });
    const later = await createEvent(ctx.app, admin.token, {
      name: 'Later Event',
      startsAt: futureIso(30),
    });
    insertEvent(ctx.db, {
      eventCode: 'PAST-1',
      name: 'Past Event',
      category: 'theatre',
      startsAt: pastIso(2),
    });

    const res = await request(ctx.app).get('/api/events').set(...auth(member.token));

    expect(res.status).toBe(200);
    const names: string[] = res.body.events.map((event: { name: string }) => event.name);
    expect(names).toContain(soon.name);
    expect(names).toContain(later.name);
    expect(names).not.toContain('Past Event');
    expect(names.indexOf('Soon Event')).toBeLessThan(names.indexOf('Later Event'));
  });

  it('rejects a request without a token with 401', async () => {
    const res = await request(ctx.app).get('/api/events');

    expect(res.status).toBe(401);
  });
});

describe('GET /api/events/:id', () => {
  it('returns a single event', async () => {
    const created = await createEvent(ctx.app, admin.token);

    const res = await request(ctx.app)
      .get(`/api/events/${created.id}`)
      .set(...auth(member.token));

    expect(res.status).toBe(200);
    expect(res.body.event.id).toBe(created.id);
  });

  it('returns 404 for an unknown event', async () => {
    const res = await request(ctx.app)
      .get('/api/events/does-not-exist')
      .set(...auth(member.token));

    expect(res.status).toBe(404);
  });
});

describe('PUT /api/events/:id', () => {
  it('lets an admin update an event', async () => {
    const created = await createEvent(ctx.app, admin.token);
    const startsAt = futureIso(15);

    const res = await request(ctx.app)
      .put(`/api/events/${created.id}`)
      .set(...auth(admin.token))
      .send({ name: 'Renamed Show', venue: 'New Hall', ticketPrice: 99, startsAt });

    expect(res.status).toBe(200);
    expect(res.body.event).toMatchObject({
      name: 'Renamed Show',
      venue: 'New Hall',
      ticketPrice: 99,
      eventCode: created.eventCode,
    });
    expect(new Date(res.body.event.startsAt).toISOString()).toBe(startsAt);
  });

  it('rejects an update to a code that another event already uses with 409', async () => {
    const first = await createEvent(ctx.app, admin.token);
    const second = await createEvent(ctx.app, admin.token);

    const res = await request(ctx.app)
      .put(`/api/events/${second.id}`)
      .set(...auth(admin.token))
      .send({ eventCode: first.eventCode });

    expect(res.status).toBe(409);
  });

  it('allows an update that keeps the same code', async () => {
    const created = await createEvent(ctx.app, admin.token);

    const res = await request(ctx.app)
      .put(`/api/events/${created.id}`)
      .set(...auth(admin.token))
      .send({ eventCode: created.eventCode, name: 'Same Code Show' });

    expect(res.status).toBe(200);
    expect(res.body.event.name).toBe('Same Code Show');
  });

  it('rejects an update from a normal user with 403', async () => {
    const created = await createEvent(ctx.app, admin.token);

    const res = await request(ctx.app)
      .put(`/api/events/${created.id}`)
      .set(...auth(member.token))
      .send({ name: 'Hijacked' });

    expect(res.status).toBe(403);
  });

  it('returns 404 for an unknown event', async () => {
    const res = await request(ctx.app)
      .put('/api/events/does-not-exist')
      .set(...auth(admin.token))
      .send({ name: 'Nowhere' });

    expect(res.status).toBe(404);
  });

  it('rejects an empty update body with 400', async () => {
    const created = await createEvent(ctx.app, admin.token);

    const res = await request(ctx.app)
      .put(`/api/events/${created.id}`)
      .set(...auth(admin.token))
      .send({});

    expect(res.status).toBe(400);
  });
});

describe('DELETE /api/events/:id', () => {
  it('lets an admin delete an event', async () => {
    const created = await createEvent(ctx.app, admin.token);

    const res = await request(ctx.app)
      .delete(`/api/events/${created.id}`)
      .set(...auth(admin.token));

    expect(res.status).toBe(204);

    const check = await request(ctx.app)
      .get(`/api/events/${created.id}`)
      .set(...auth(admin.token));
    expect(check.status).toBe(404);
  });

  it('rejects a delete from a normal user with 403', async () => {
    const created = await createEvent(ctx.app, admin.token);

    const res = await request(ctx.app)
      .delete(`/api/events/${created.id}`)
      .set(...auth(member.token));

    expect(res.status).toBe(403);
  });

  it('returns 404 for an unknown event', async () => {
    const res = await request(ctx.app)
      .delete('/api/events/does-not-exist')
      .set(...auth(admin.token));

    expect(res.status).toBe(404);
  });
});

describe('POST /api/events/:id/add-seats', () => {
  it('lets an admin add seats', async () => {
    const created = await createEvent(ctx.app, admin.token, { seatsAvailable: 10 });

    const res = await request(ctx.app)
      .post(`/api/events/${created.id}/add-seats`)
      .set(...auth(admin.token))
      .send({ seats: 50 });

    expect(res.status).toBe(200);
    expect(res.body.event.seatsAvailable).toBe(60);
  });

  it('rejects a normal user with 403', async () => {
    const created = await createEvent(ctx.app, admin.token);

    const res = await request(ctx.app)
      .post(`/api/events/${created.id}/add-seats`)
      .set(...auth(member.token))
      .send({ seats: 50 });

    expect(res.status).toBe(403);
  });

  it.each([0, -5, 2.5, 'many'])('rejects an invalid seat count (%s) with 400', async (seats) => {
    const created = await createEvent(ctx.app, admin.token, { seatsAvailable: 10 });

    const res = await request(ctx.app)
      .post(`/api/events/${created.id}/add-seats`)
      .set(...auth(admin.token))
      .send({ seats });

    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/validation/i);
  });
});
