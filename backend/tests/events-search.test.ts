import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import {
  auth,
  createAdmin,
  createEvent,
  createTestContext,
  createUser,
  futureIso,
  insertEvent,
  pastIso,
  type TestContext,
  type TestUser,
} from './helpers.js';

let ctx: TestContext;
let admin: TestUser;
let member: TestUser;

beforeAll(async () => {
  ctx = createTestContext();
  admin = await createAdmin(ctx.app, ctx.db);
  member = await createUser(ctx.app, 'searcher@example.com');

  await createEvent(ctx.app, admin.token, {
    eventCode: 'SEARCH-1',
    name: 'Neon Nights',
    venue: 'Grand Arena',
    category: 'concert',
    startsAt: futureIso(5),
    ticketPrice: 120,
    seatsAvailable: 2,
  });
  await createEvent(ctx.app, admin.token, {
    eventCode: 'SEARCH-2',
    name: 'Dev Summit',
    venue: 'Tech Hub',
    category: 'conference',
    startsAt: futureIso(20),
    ticketPrice: 250,
    seatsAvailable: 0,
  });
  await createEvent(ctx.app, admin.token, {
    eventCode: 'SEARCH-3',
    name: 'Derby Final',
    venue: 'City Stadium',
    category: 'sports',
    startsAt: futureIso(40),
    ticketPrice: 45,
    seatsAvailable: 1,
  });
  insertEvent(ctx.db, {
    eventCode: 'SEARCH-4',
    name: 'Past Gala',
    venue: 'Grand Arena',
    category: 'theatre',
    startsAt: pastIso(3),
    ticketPrice: 60,
  });
});

afterAll(() => {
  ctx.cleanup();
});

const search = (query: string) =>
  request(ctx.app).get(`/api/events/search${query}`).set(...auth(member.token));

const names = (body: { events: { name: string }[] }) => body.events.map((event) => event.name);

describe('GET /api/events/search', () => {
  it('finds events by name, case-insensitively', async () => {
    const res = await search('?name=neon');

    expect(res.status).toBe(200);
    expect(names(res.body)).toEqual(['Neon Nights']);
  });

  it('finds events by a partial venue name', async () => {
    const res = await search('?venue=arena');

    expect(names(res.body)).toContain('Neon Nights');
    expect(names(res.body)).not.toContain('Dev Summit');
  });

  it('finds events by category', async () => {
    const res = await search('?category=SPORTS');

    expect(res.status).toBe(200);
    expect(names(res.body)).toEqual(['Derby Final']);
  });

  it('filters by a date range', async () => {
    const from = encodeURIComponent(futureIso(10));
    const to = encodeURIComponent(futureIso(30));

    const res = await search(`?from=${from}&to=${to}`);

    expect(names(res.body)).toEqual(['Dev Summit']);
  });

  it('filters by a price range', async () => {
    const res = await search('?minPrice=50&maxPrice=200');

    expect(names(res.body)).toEqual(['Neon Nights']);
  });

  it('sorts by price from lowest to highest', async () => {
    const res = await search('?sort=price');

    expect(res.status).toBe(200);
    expect(names(res.body)).toEqual(['Derby Final', 'Neon Nights', 'Dev Summit']);
  });

  it('sorts by the number of seats left', async () => {
    const res = await search('?sort=seats');

    expect(names(res.body)).toEqual(['Neon Nights', 'Derby Final', 'Dev Summit']);
  });

  it('returns only events with seats left when availableOnly is true', async () => {
    const res = await search('?availableOnly=true');

    expect(names(res.body)).toEqual(['Neon Nights', 'Derby Final']);
  });

  it('returns every matching event when availableOnly is false', async () => {
    const res = await search('?availableOnly=false');

    expect(res.body.events.length).toBe(3);
  });

  it('rejects an unknown sort value with 400', async () => {
    const res = await search('?sort=cheapest');

    expect(res.status).toBe(400);
  });

  it('combines filters', async () => {
    const res = await search('?venue=arena&maxPrice=100');

    expect(res.status).toBe(200);
    expect(names(res.body)).toEqual([]);
  });

  it('never returns events that have already started', async () => {
    const res = await search('?venue=arena');

    expect(names(res.body)).not.toContain('Past Gala');
  });

  it('returns an empty list when nothing matches', async () => {
    const res = await search('?name=zzzz-nothing');

    expect(res.status).toBe(200);
    expect(res.body.events).toEqual([]);
  });

  it('ignores empty filter values', async () => {
    const res = await search('?name=&venue=&category=');

    expect(res.status).toBe(200);
    expect(res.body.events.length).toBe(3);
  });

  it('rejects an invalid price range with 400', async () => {
    const res = await search('?minPrice=abc');

    expect(res.status).toBe(400);
  });

  it('rejects a request without a token with 401', async () => {
    const res = await request(ctx.app).get('/api/events/search?name=neon');

    expect(res.status).toBe(401);
  });
});
