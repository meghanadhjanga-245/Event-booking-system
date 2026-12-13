import { createDatabase, type Db } from './database.js';
import { createTursoDatabase } from './turso-database.js';

export interface DatabaseTarget {
  /** SQLite file, used when no hosted address is set. */
  path: string;
  /** Set on a host: the API then keeps its data in Turso. */
  url?: string;
  authToken?: string;
}

/** Opens the database the settings point at: Turso when a URL is set, else a local file. */
export function openDatabase(target: DatabaseTarget): Db {
  if (target.url) {
    return createTursoDatabase({ url: target.url, authToken: target.authToken });
  }

  return createDatabase(target.path);
}
