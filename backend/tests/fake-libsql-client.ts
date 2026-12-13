import { DatabaseSync } from 'node:sqlite';
import type { SqlArg } from '../src/db/database.js';
import type { TursoClient, TursoResult, TursoTransaction } from '../src/db/turso-database.js';

/**
 * A small stand-in for the libSQL client: same calls, same result shape, but the
 * rows come from a local SQLite file. It lets the hosted-database driver be tested
 * without a Turso account, and without the native module libSQL needs for local files.
 */
export function createFakeLibsqlClient(filename: string): TursoClient & { database(): DatabaseSync } {
  const database = new DatabaseSync(filename);

  const execute = (sql: string, args: SqlArg[] = []): TursoResult => {
    const statement = database.prepare(sql);

    if (/^\s*(select|pragma|with)/i.test(sql)) {
      return { rows: statement.all(...args) as unknown[], rowsAffected: 0 };
    }

    const result = statement.run(...args);
    return { rows: [], rowsAffected: Number(result.changes) };
  };

  return {
    async execute({ sql, args }): Promise<TursoResult> {
      return execute(sql, args ?? []);
    },

    async executeMultiple(sql: string): Promise<unknown> {
      database.exec(sql);
      return undefined;
    },

    async transaction(): Promise<TursoTransaction> {
      database.exec('BEGIN IMMEDIATE');
      let finished = false;

      return {
        async execute({ sql, args }): Promise<TursoResult> {
          return execute(sql, args ?? []);
        },
        async commit(): Promise<void> {
          database.exec('COMMIT');
          finished = true;
        },
        async rollback(): Promise<void> {
          if (!finished) {
            database.exec('ROLLBACK');
            finished = true;
          }
        },
        close(): void {
          if (!finished) {
            database.exec('COMMIT');
            finished = true;
          }
        },
      };
    },

    close(): void {
      database.close();
    },

    database(): DatabaseSync {
      return database;
    },
  };
}
