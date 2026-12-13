import type { Express } from 'express';
import { getConfig } from './config.js';
import { openDatabase } from './db/connection.js';
import { ensureAdmin } from './db/seed.js';
import { createApp } from './http/createApp.js';

let pending: Promise<Express> | undefined;

/**
 * Builds the API once per process: opens the database, makes sure the schema and
 * the admin account exist, then wires the routes. Later calls reuse the result,
 * so a hosted function pays for this only on a cold start.
 */
export function getApp(): Promise<Express> {
  pending ??= build();
  return pending;
}

async function build(): Promise<Express> {
  const config = getConfig();
  const db = openDatabase({
    path: config.databasePath,
    url: config.tursoUrl,
    authToken: config.tursoAuthToken,
  });

  await db.ready();
  await ensureAdmin(db, config.admin);

  return createApp(db);
}
