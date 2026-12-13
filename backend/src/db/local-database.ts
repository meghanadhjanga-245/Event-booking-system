import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync, type StatementSync } from 'node:sqlite';
import type { Db, RunResult, SqlArg } from './database.js';
import { SCHEMA_SQL } from './schema.js';

export interface LocalDatabase extends Db {
  /** Synchronous handle, kept for tests and scripts that write fixtures. */
  prepare(sql: string): StatementSync;
}

/**
 * Opens (and creates when needed) an SQLite database file with Node's built-in driver.
 * The file is real on purpose: the assessment asks for a real database.
 */
export function createLocalDatabase(filename: string): LocalDatabase {
  if (filename !== ':memory:') {
    mkdirSync(dirname(filename), { recursive: true });
  }

  const connection = new DatabaseSync(filename);
  connection.exec('PRAGMA journal_mode = WAL');
  connection.exec('PRAGMA foreign_keys = ON');
  connection.exec(SCHEMA_SQL);

  const statements = new Map<string, StatementSync>();
  const statement = (sql: string): StatementSync => {
    let cached = statements.get(sql);
    if (!cached) {
      cached = connection.prepare(sql);
      statements.set(sql, cached);
    }
    return cached;
  };

  // One connection cannot hold two transactions at once, so they queue up.
  let tail: Promise<unknown> = Promise.resolve();

  const database: LocalDatabase = {
    async get<T>(sql: string, args: SqlArg[] = []): Promise<T | undefined> {
      return statement(sql).get(...args) as T | undefined;
    },

    async all<T>(sql: string, args: SqlArg[] = []): Promise<T[]> {
      return statement(sql).all(...args) as T[];
    },

    async run(sql: string, args: SqlArg[] = []): Promise<RunResult> {
      const result = statement(sql).run(...args);
      return { changes: Number(result.changes) };
    },

    transaction<T>(work: (tx: Db) => Promise<T>): Promise<T> {
      const run = tail.then(async () => {
        connection.exec('BEGIN IMMEDIATE');
        try {
          const result = await work(database);
          connection.exec('COMMIT');
          return result;
        } catch (error) {
          connection.exec('ROLLBACK');
          throw error;
        }
      });

      tail = run.then(
        () => undefined,
        () => undefined,
      );

      return run;
    },

    async ready(): Promise<void> {
      // The schema is applied when the file opens.
    },

    close(): void {
      statements.clear();
      connection.close();
    },

    prepare(sql: string): StatementSync {
      return statement(sql);
    },
  };

  return database;
}
