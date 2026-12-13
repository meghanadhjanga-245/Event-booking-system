import { createLocalDatabase, type LocalDatabase } from './local-database.js';

/** Values a query may carry. Money is stored in cents, so numbers are enough. */
export type SqlArg = string | number | null;

export interface RunResult {
  changes: number;
}

/**
 * Every query goes through this small interface, so the API runs on a local
 * SQLite file in development and tests, and on Turso in production.
 * All calls are asynchronous because a hosted database answers over the network.
 */
export interface Db {
  get<T>(sql: string, args?: SqlArg[]): Promise<T | undefined>;
  all<T>(sql: string, args?: SqlArg[]): Promise<T[]>;
  run(sql: string, args?: SqlArg[]): Promise<RunResult>;
  /** Runs `work` inside one write transaction; a throw rolls everything back. */
  transaction<T>(work: (tx: Db) => Promise<T>): Promise<T>;
  /** Resolves when the schema exists, so the first request never races it. */
  ready(): Promise<void>;
  close(): void;
}

/**
 * Opens (and creates when needed) a SQLite database file with Node's built-in driver.
 * Used by tests, scripts and local development.
 */
export function createDatabase(filename: string): LocalDatabase {
  return createLocalDatabase(filename);
}
