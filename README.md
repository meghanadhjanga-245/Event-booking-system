# Eventify — Event Ticket Booking System

A full-stack ticket booking app: React single-page frontend and a REST API with JWT
authentication and a real SQLite database. Users browse events, search and filter them,
book tickets, and cancel their own bookings. Admins manage events and seat inventory.

Built test-first for the Incubyte TDD kata.

## Contents

- [Features](#features)
- [Tech stack](#tech-stack)
- [Screenshots](#screenshots)
- [Project structure](#project-structure)
- [Run it locally](#run-it-locally)
- [Environment variables](#environment-variables)
- [Demo accounts](#demo-accounts)
- [API reference](#api-reference)
- [Business rules](#business-rules)
- [Testing](#testing)
- [Test report](#test-report)
- [Test-driven development](#test-driven-development)
- [Design notes](#design-notes)
- [My AI Usage](#my-ai-usage)
- [Submission](#submission)

## Features

**Visitor**

- Register an account, or log in with an existing one. The session survives a page reload.

**User**

- See all events as cards, with only future events marked as bookable.
- Search by name or venue, filter by category and price range, all debounced as you type.
- Sort results by date, lowest price or most seats left, and hide sold-out events with one
  toggle.
- On phones the filter panel folds behind a "Filters" button, which shows how many filters
  are on, so the cards stay close to the top.
- Book 1 to N tickets in a modal. The button is disabled when the event is sold out or has
  started.
- See the price per ticket and the total before confirming.
- View "My Bookings" with the total paid at booking time and the booking status.
- Download all bookings as a CSV file, and add a confirmed booking to any calendar app as
  an `.ics` file.
- Cancel a confirmed booking before the event starts. The seats go back on sale.

**Admin**

- Create, edit and delete events from the admin console.
- Add extra seats to an existing event.
- All event CRUD endpoints are guarded by an admin role check.

**Everywhere**

- Responsive layout for phone, tablet and desktop.
- Loading, empty and error states on every screen.
- Focused, dark indigo theme built with Tailwind CSS.

## Tech stack

| Layer | Choice | Why |
| --- | --- | --- |
| Frontend | React 19, Vite 7, TypeScript | Fast dev server, typed components |
| Styling | Tailwind CSS v4 | Utility classes, no extra CSS build step |
| Routing | React Router 7 | Client-side routes with a protected layout |
| Backend | Node.js, Express 4, TypeScript | Small surface, easy to test with Supertest |
| Database | SQLite via Node's built-in `node:sqlite` | A real file database with no native build step |
| Validation | Zod | One schema per request, shared by routes and tests |
| Auth | `jsonwebtoken` + `bcryptjs` | Bearer JWT, hashed passwords |
| Tests | Vitest + Supertest | Fast integration tests against a real database file |

The API is split into routes, services and repositories. Routes parse and validate input,
services hold the rules, repositories hold the SQL. `createApp(db)` takes a database handle,
so each test file runs against its own temporary SQLite file and never touches the dev data.

## Screenshots

| Login | Event dashboard |
| --- | --- |
| ![Login screen](docs/screenshots/01-login.png) | ![Event dashboard](docs/screenshots/02-events-dashboard.png) |

| Book tickets | My bookings |
| --- | --- |
| ![Booking modal](docs/screenshots/03-book-tickets.png) | ![My bookings](docs/screenshots/04-my-bookings.png) |

| Admin console |
| --- |
| ![Admin console](docs/screenshots/05-admin-console.png) |

## Project structure

```
.
├── backend
│   ├── scripts
│   │   ├── seed-admin.ts        # create the admin account on a fresh database
│   │   └── seed-demo.ts         # six sample events (idempotent)
│   ├── src
│   │   ├── app.ts               # createApp(db) — used by tests and the server
│   │   ├── server.ts            # reads env, opens the database, listens
│   │   ├── config.ts            # env parsing with safe defaults
│   │   ├── db                   # schema, connection, admin seeding
│   │   ├── errors               # AppError with HTTP status codes
│   │   ├── middleware           # JWT auth, admin guard, error handler
│   │   ├── modules
│   │   │   ├── auth             # register and login
│   │   │   ├── events           # CRUD, search, add seats, book
│   │   │   └── bookings         # list my bookings, cancel
│   │   └── utils                # money, password, JWT helpers
│   └── tests                    # 79 API tests (Vitest + Supertest)
├── frontend
│   └── src
│       ├── api                  # typed fetch client
│       ├── components           # navbar, event card, booking modal, form
│       ├── context              # auth context
│       ├── pages                # login, events, my bookings, admin
│       └── utils                # date and currency formatting
├── docs
│   ├── screenshots
│   └── test-run.log             # final test and coverage output
└── prompts                      # AI chat history
```

## Run it locally

Requirements: **Node.js 22.5 or newer** (the API uses the built-in `node:sqlite` module).
This project was built and tested with Node 26.

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env      # Windows: copy .env.example .env
npm run seed:demo         # optional: six sample events + admin account
npm run dev               # http://127.0.0.1:4000
```

Check that it is up:

```bash
curl http://127.0.0.1:4000/api/health
# {"status":"ok"}
```

### 2. Frontend

In a second terminal:

```bash
cd frontend
npm install
npm run dev               # http://127.0.0.1:5173
```

Open `http://127.0.0.1:5173`. Vite proxies `/api` to the backend, so no CORS setup is
needed in development.

### Production build

```bash
cd backend && npm run build && npm start
cd frontend && npm run build && npm run preview
```

A hosting service cannot reach an API that listens on `127.0.0.1`, so set `HOST=0.0.0.0`
there. The port comes from `PORT`, which most hosts set for you.

### Deploy

The API and the site are deployed as two services, both from this one GitHub repo.

API: root directory `backend`, build `npm ci && npm run build`, start `npm start`,
Node 24, and these variables:

```
HOST=0.0.0.0
DATABASE_PATH=<path on the mounted disk>/eventify.db
JWT_SECRET=<long random string>
ADMIN_EMAIL=<your admin email>
ADMIN_PASSWORD=<a strong password>
```

An SQLite file needs a real disk. A host with an ephemeral filesystem keeps the file only
until the next deploy or restart. Point `DATABASE_PATH` at a mounted disk.

Site: root directory `frontend`, build `npm run build`, output `dist`, and the build
variable `VITE_API_URL=https://<your API host>/api`.

Add a rewrite so that `/my-bookings` and `/admin` survive a page refresh on the static
host (see the deployed site section for the exact file).

The database file (`backend/data/eventify.db`) is created on first start. The schema is
applied automatically, and the admin account from the environment is created if it is
missing.

## Environment variables

Copy `backend/.env.example` to `backend/.env`:

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `4000` | Port the API listens on |
| `DATABASE_PATH` | `./data/eventify.db` | SQLite file, relative to `backend/` |
| `JWT_SECRET` | `change-me-in-production` | Signing secret for tokens — replace it |
| `JWT_EXPIRES_IN` | `7d` | Token lifetime |
| `ADMIN_NAME` | `Eventify Admin` | Display name of the seeded admin |
| `ADMIN_EMAIL` | `admin@eventify.dev` | Admin login email |
| `ADMIN_PASSWORD` | `Admin@12345` | Admin login password |

## Demo accounts

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@eventify.dev` | `Admin@12345` |
| User | create one on the register screen | at least 6 characters |

Registration always creates a `user` account. The role cannot be set from the request body.

## API reference

All endpoints return JSON. Protected routes need the header
`Authorization: Bearer <token>`.

### Auth

| Method | Path | Access | Body |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | public | `{ name, email, password }` |
| POST | `/api/auth/login` | public | `{ email, password }` |
| GET | `/api/auth/session` | public | Always `200`, `{ user }` or `{ user: null }` |
| GET | `/api/auth/me` | logged in | `{ user }`, `401` without a valid token |

Register and login return `{ token, user: { id, name, email, role } }`.

The app calls `/api/auth/session` on load to restore a saved login. That route always answers
`200`, so an old or broken token never shows as a failed request in the browser console.

### Events

| Method | Path | Access | Notes |
| --- | --- | --- | --- |
| GET | `/api/events` | logged in | `{ events: [...] }` |
| GET | `/api/events/search` | logged in | Query filters below |
| GET | `/api/events/:id` | logged in | `{ event }` |
| POST | `/api/events` | admin | Create, `201` |
| PUT | `/api/events/:id` | admin | Partial update |
| DELETE | `/api/events/:id` | admin | `204` |
| POST | `/api/events/:id/add-seats` | admin | `{ seats }` |
| POST | `/api/events/:id/book` | logged in | `{ tickets }` |

An event looks like this:

```json
{
  "id": "c5f0…",
  "eventCode": "DEMO-001",
  "name": "Neon Nights Live",
  "venue": "Grand Arena, Bengaluru",
  "category": "concert",
  "startsAt": "2026-12-19T13:30:00.000Z",
  "ticketPrice": 1499,
  "seatsAvailable": 120,
  "createdAt": "…",
  "updatedAt": "…"
}
```

Categories: `concert`, `conference`, `sports`, `theatre`, `workshop`.

Search filters, all optional and combined with AND:
`name`, `venue`, `category`, `from`, `to`, `minPrice`, `maxPrice`, `availableOnly`, `sort`.
Text filters match part of the value, ignoring case. `from` and `to` are ISO dates on
`startsAt`. Prices are compared in the same unit as `ticketPrice`.
`availableOnly=true` returns only events with seats left. `sort` takes `date` (default),
`price` or `seats`.

### Bookings

| Method | Path | Access | Notes |
| --- | --- | --- | --- |
| GET | `/api/bookings/me` | logged in | `{ bookings: [...] }` |
| POST | `/api/bookings/:id/cancel` | owner | `{ booking, seatsAvailable }` |

Booking and cancel return `{ booking, seatsAvailable }`. A booking looks like this:

```json
{
  "id": "9a1c…",
  "userId": "…",
  "eventId": "c5f0…",
  "tickets": 2,
  "totalPrice": 2998,
  "status": "confirmed",
  "bookedAt": "2026-12-13T09:00:00.000Z",
  "cancelledAt": null,
  "event": { "id": "…", "eventCode": "DEMO-001", "name": "…", "venue": "…", "category": "concert", "startsAt": "…", "ticketPrice": 1499 }
}
```

### Errors

Errors use one shape and the matching HTTP status:

```json
{ "error": { "message": "Only 3 seats are available for this event", "code": "BAD_REQUEST" } }
```

Validation errors add a `details` array with one entry per field.

`400` bad input or a broken rule, `401` missing or invalid token, `403` wrong owner or not
an admin, `404` not found, `409` duplicate event code.

### Example session

```bash
# Register
curl -X POST http://127.0.0.1:4000/api/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"name":"Ada","email":"ada@example.com","password":"secret123"}'

# Log in as the admin
TOKEN=$(curl -s -X POST http://127.0.0.1:4000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"admin@eventify.dev","password":"Admin@12345"}' | grep -o '"token":"[^"]*' | cut -d'"' -f4)

# List events
curl http://127.0.0.1:4000/api/events -H "Authorization: Bearer $TOKEN"

# Search concerts under ₹1000
curl "http://127.0.0.1:4000/api/events/search?category=concert&maxPrice=1000" \
  -H "Authorization: Bearer $TOKEN"
```

## Business rules

| Rule | Where it lives |
| --- | --- |
| Event code is unique on create and on update | unique index, service check returns `409` |
| `tickets` is a whole number, at least 1, at most the seats available | Zod + booking service |
| A started event cannot be booked | booking service, `400` |
| A sold-out event cannot be booked | booking service, `400` |
| The booking stores the total price at booking time | `total_cents` column, price snapshot not re-read later |
| Status is `confirmed` or `cancelled` only | column check constraint |
| A user cancels only their own booking | booking service, `403` |
| Cancel works once, and only before the event starts | status and start-time checks, `400` |
| Cancel returns the seats to the event | `incrementSeats` in the same transaction |
| Seats never go negative under two bookings at once | `UPDATE … WHERE seats_available >= ?` inside `BEGIN IMMEDIATE` |

## Testing

```bash
cd backend
npm test                  # 87 tests, 4 files
npm run test:coverage     # adds the coverage table
npm run typecheck
```

Tests run against a temporary SQLite file per suite. They exercise the real schema, the real
SQL and the real HTTP stack through Supertest — no mocks and no in-memory fake.

| Test file | Tests | Covers |
| --- | --- | --- |
| `tests/auth.test.ts` | 16 | Register, login, duplicate email, bad password, token checks, session probe, role escalation blocked |
| `tests/events.test.ts` | 32 | CRUD, admin guard, validation, unique code on create and update, add seats |
| `tests/events-search.test.ts` | 15 | Name, venue, category, price range, date range, sort, available only, combined filters |
| `tests/bookings.test.ts` | 23 | Booking, sold out, too many tickets, started event, totals, list mine, cancel rules, seat return |
| **Total** | **87** | |

## Test report

Final run on Node 26.13.0 (full output in [`docs/test-run.log`](docs/test-run.log)):

```
Test Files  4 passed (4)
     Tests  87 passed (87)
  Duration  1.82s
```

Coverage:

| Metric | Result |
| --- | --- |
| Statements | 92.06% |
| Branches | 86.84% |
| Functions | 96.55% |
| Lines | 92.06% |

The seed scripts and the 404 fallback are the main uncovered lines; they are start-up code,
not business rules.

## Test-driven development

The commit history shows the red-green cycle:

| Commit | Stage |
| --- | --- |
| `5602e80` chore: scaffold backend and frontend toolchains | project setup, no behaviour |
| `4b68920` test: add failing tests for auth, events, search and bookings | **red** — four test files fail against the empty app |
| `a6c82ab` feat: implement the booking API so the tests pass | **green** — the suite passes |

Rules were written as tests first, then implemented: unique event code, ticket bounds,
no past events, price snapshot, ownership, single cancel, seat return, and the race on the
last seat. Two bugs were found and fixed while running the app:

- Category search was case-sensitive (`?category=Concert` failed). The schema now
  lowercases the value before the enum check.
- An empty `PORT` environment value was parsed as `0`. The env parser now falls back to the
  default port.

After the kata rules were green, four extras followed the same pattern: the `sort` and
`availableOnly` search options came with four new API tests, and the bookings CSV and
calendar file are small client-side helpers.

## Design notes

- **Money as integer cents.** `ticketPrice` is a number with up to 2 decimals; the database
  stores `price_cents`. Totals are multiplied in cents, so there is no float drift.
- **Seat safety.** Booking runs in `BEGIN IMMEDIATE`, decrements with a guarded `UPDATE`, and
  inserts the booking in the same transaction. The loser of a race gets a `400` with the
  remaining seat count instead of a negative inventory.
- **No oversell after cancel.** Cancel marks the booking and adds the seats back in one
  transaction; a second cancel fails the status check inside the transaction.
- **Token storage.** The client keeps the JWT in `localStorage` under `eventify.token` and
  clears it on a `401`.
- **Server-side rules, client-side hints.** The UI disables booking for sold-out or started
  events, but every rule is enforced again in the API.

## My AI Usage

**Tool:** Freebuff Desktop, with the coding agent **Buffy** (routed by Codebuff).

**What I used it for:**

- Scaffolding both apps: npm workspaces layout, TypeScript configs, Vite and Tailwind v4,
  Vitest with coverage.
- Writing the failing test suite first, then the implementation, module by module.
- The SQLite schema, the transaction that prevents overselling, and the error envelope.
- The React pages, the booking modal, and the admin console.
- Running the tests, the build, the servers, capturing screenshots, and drafting this README.

**What I checked myself:** I read the generated code, ran the app in the browser, logged in
as admin, booked tickets, opened My Bookings, and used the admin console to add seats. The
two bugs listed above were found that way.

**Reflection:** The agent was strongest on the boring, well-specified parts — schemas,
repositories, test fixtures, and the error mapping. It needed a human eye for the things the
tests did not say: case-insensitive search, an empty env var, and the small UX details on the
booking modal. The tests are what made this safe. Because the rules were written as failing
tests first, a wrong implementation failed loudly rather than quietly. Next time I would
write the race-condition test before the implementation and check the env parsing on day
one.

**Co-author trailer on every AI-assisted commit:**

```
🤖 Generated with Codebuff
Co-Authored-By: Codebuff <noreply@codebuff.com>
```

The unedited chat history belongs in [`prompts/`](prompts/). See
[`prompts/README.md`](prompts/README.md) for what is stored there.

## Submission

1. Create a fresh GitHub repository and push `main`:

   ```bash
   git remote add origin https://github.com/<you>/<repo>.git
   git push -u origin main
   ```

2. Or send a bundle when the host does not allow a remote repository:

   ```bash
   git bundle create eventify.bundle --all
   git bundle verify eventify.bundle
   ```

3. Add the deployed link here when one exists.
4. Add the exported Freebuff chat log to `prompts/`.
