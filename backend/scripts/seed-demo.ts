import { getConfig } from '../src/config.js';
import { openDatabase } from '../src/db/connection.js';
import { ensureAdmin } from '../src/db/seed.js';
import { EventRepository } from '../src/modules/events/event.repository.js';
import { EventService } from '../src/modules/events/event.service.js';

/**
 * Fills the database with a set of sample events so the app can be explored
 * right after start-up. Running it twice does not create duplicates.
 * Set TURSO_DATABASE_URL and TURSO_AUTH_TOKEN to fill the hosted database.
 */
const config = getConfig();
const db = openDatabase({
  path: config.databasePath,
  url: config.tursoUrl,
  authToken: config.tursoAuthToken,
});

await db.ready();
await ensureAdmin(db, config.admin);

const eventService = new EventService(new EventRepository(db));
const existingCodes = new Set((await eventService.list()).map((event) => event.eventCode));

function inDays(days: number, hour: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  date.setHours(hour, 0, 0, 0);
  return date.toISOString();
}

const samples = [
  {
    eventCode: 'DEMO-001',
    name: 'Neon Nights Live',
    venue: 'Grand Arena, Bengaluru',
    category: 'concert' as const,
    startsAt: inDays(6, 19),
    ticketPrice: 1499,
    seatsAvailable: 120,
  },
  {
    eventCode: 'DEMO-002',
    name: 'React Summit 2026',
    venue: 'Tech Hub Convention Centre',
    category: 'conference' as const,
    startsAt: inDays(12, 10),
    ticketPrice: 2499,
    seatsAvailable: 60,
  },
  {
    eventCode: 'DEMO-003',
    name: 'City Derby Final',
    venue: 'National Stadium',
    category: 'sports' as const,
    startsAt: inDays(18, 18),
    ticketPrice: 899,
    seatsAvailable: 200,
  },
  {
    eventCode: 'DEMO-004',
    name: 'Hamlet — A Modern Retelling',
    venue: 'Ranga Shankara Theatre',
    category: 'theatre' as const,
    startsAt: inDays(21, 20),
    ticketPrice: 650,
    seatsAvailable: 80,
  },
  {
    eventCode: 'DEMO-005',
    name: 'Hands-on TypeScript Workshop',
    venue: 'Innovation Lab',
    category: 'workshop' as const,
    startsAt: inDays(27, 9),
    ticketPrice: 1200,
    seatsAvailable: 40,
  },
  {
    eventCode: 'DEMO-006',
    name: 'Acoustic Sunset Sessions',
    venue: 'Riverside Amphitheatre',
    category: 'concert' as const,
    startsAt: inDays(34, 17),
    ticketPrice: 750,
    seatsAvailable: 150,
  },
];

let created = 0;

for (const sample of samples) {
  if (existingCodes.has(sample.eventCode)) {
    continue;
  }
  await eventService.create(sample);
  created += 1;
}

console.log(`Seeded ${created} demo event(s) into ${config.tursoUrl ?? config.databasePath}`);
console.log(`Admin login: ${config.admin.email} / ${config.admin.password}`);
db.close();
