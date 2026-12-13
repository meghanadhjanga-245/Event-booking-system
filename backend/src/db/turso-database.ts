import { createClient } from '@libsql/client/web';
import type { Db, RunResult, SqlArg } from './database.js';
import { SCHEMA_SQL } from './schema.js';

export interface TursoResult {
  rows: unknown[];
  rowsAffected: number;
}

export interface TursoTransaction {
  execute(statement: { sql: string; args?: SqlArg[] }): Promise<TursoResult>;
  commit(): Promise<void>;
  rollback(): Promise<void>;
  close(): void;
}

/** The part of the libSQL client this project uses. */
export interface TursoClient {
  execute(statement: { sql: string; args?: SqlArg[] }): Promise<TursoResult>;
  executeMultiple(sql: string): Promise<unknown>;
  transaction(mode?: 'write'): Promise<TursoTransaction>;
  close(): void;
}

export interface TursoOptions {
  /** A `libsql://` (or `https://`) address of the hosted database. */
  url: string;
  authToken?: string;
  /** Only for tests: a stand-in that speaks the same calls. */
  client?: TursoClient;
}

/**
 * Talks to a hosted libSQL database (Turso) over plain HTTP.
 * A serverless host has no lasting disk, so the data lives there instead.
 */
export function createTursoDatabase({ url, authToken, client }: TursoOptions): Db {
  const connection =
    client ??
    (createClient({ url, authToken }) as unknown as TursoClient);

  let schemaApplied: Promise<void> | undefined;
  const ready = (): Promise<void> => {
    schemaApplied ??= connection.executeMultiple(SCHEMA_SQL).then(() => undefined);
    return schemaApplied;
  };

  /** A view of the same database that runs inside one transaction. */
  const scopedTo = (transaction: TursoTransaction): Db => {
    const scoped: Db = {
      async get<T>(sql: string, args: SqlArg[] = []): Promise<T | undefined> {
        const result = await transaction.execute({ sql, args });
        return result.rows[0] as T | undefined;
      },

      async all<T>(sql: string, args: SqlArg[] = []): Promise<T[]> {
        const result = await transaction.execute({ sql, args });
        return result.rows as T[];
      },

      async run(sql: string, args: SqlArg[] = []): Promise<RunResult> {
        const result = await transaction.execute({ sql, args });
        return { changes: result.rowsAffected };
      },

      transaction<T>(work: (tx: Db) => Promise<T>): Promise<T> {
        return work(scoped);
      },

      async ready(): Promise<void> {},

      close(): void {},
    };

    return scoped;
  };

  return {
    async get<T>(sql: string, args: SqlArg[] = []): Promise<T | undefined> {
      await ready();
      const result = await connection.execute({ sql, args });
      return result.rows[0] as T | undefined;
    },

    async all<T>(sql: string, args: SqlArg[] = []): Promise<T[]> {
      await ready();
      const result = await connection.execute({ sql, args });
      return result.rows as T[];
    },

    async run(sql: string, args: SqlArg[] = []): Promise<RunResult> {
      await ready();
      const result = await connection.execute({ sql, args });
      return { changes: result.rowsAffected };
    },

    async transaction<T>(work: (tx: Db) => Promise<T>): Promise<T> {
      await ready();
      const transaction = await connection.transaction('write');

      try {
        const result = await work(scopedTo(transaction));
        await transaction.commit();
        return result;
      } catch (error) {
        await transaction.rollback().catch(() => undefined);
        throw error;
      } finally {
        transaction.close();
      }
    },

    ready,

    close(): void {
      connection.close();
    },
  };
}
