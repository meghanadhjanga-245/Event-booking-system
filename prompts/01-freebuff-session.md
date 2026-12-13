# Freebuff session — Eventify

Tool: Freebuff Desktop (coding agent "Buffy", routed by Codebuff).
This file is a written transcript of the session. It is a record, not a raw chat export.
Add the raw export from the Freebuff client to this folder when you have it.

## Request

> Complete the Incubyte "TDD Kata: Event Ticket Booking System" assessment in this empty
> folder. Build the full-stack app, write the tests first, add the README with screenshots
> and an AI usage section, and keep the AI chat history in `prompts/`.

## What happened, in order

1. **Read the brief.** Full-stack SPA + REST API, a real database, JWT auth, the listed
   endpoints, the business rules, TDD with visible red-green, README requirements.
2. **Chose the stack.** Node + Express + TypeScript on the backend, React + Vite + Tailwind
   on the frontend, SQLite through Node's built-in `node:sqlite` so there is no native build
   step. Asked that the database be a real file, not in memory.
3. **Scaffolded** both apps and committed: `5602e80 chore: scaffold backend and frontend
   toolchains`.
4. **Wrote the tests first**: auth (13), events (32), events-search (11), bookings (23).
   Ran them against the empty app and confirmed four failing files. Committed:
   `4b68920 test: add failing tests for auth, events, search and bookings`.
5. **Implemented** schema, repositories, services, routes, middleware, and the React app
   until every test passed. Committed: `a6c82ab feat: implement the booking API so the tests
   pass`.
6. **Ran the app.** Seeded demo events, started both servers, logged in as admin, booked two
   tickets, checked My Bookings, opened the admin console.
7. **Found two bugs while using the app:**
   - `?category=Concert` returned no events. Fix: lowercase the value before the enum check
     in `event.schema.ts`.
   - An empty `PORT` environment variable became port `0`. Fix: `toInt` in `config.ts`
     falls back to the default.
8. **Captured the artefacts**: five screenshots in `docs/screenshots/`, the full test and
   coverage output in `docs/test-run.log`.
9. **Wrote the documentation**: this folder, and the README with setup, API reference,
   business rules, test report, and the AI usage section.

## Decisions worth keeping

- Money is stored as integer cents to avoid float rounding on totals.
- Booking runs in `BEGIN IMMEDIATE` with a guarded `UPDATE`, so two users cannot take the
  same last seat.
- `createApp(db)` takes the database handle, so tests use a temp file and the server uses the
  real one.
- Registration can never set the `admin` role. The admin account comes from the environment.

## Errors and fixes

- `write_file` failed twice with "Your computer isn't connected". The content was retyped
  after the connection came back. No partial files were left behind.
- Screenshot capture refused to overwrite an existing file. Fix: delete the file first.
