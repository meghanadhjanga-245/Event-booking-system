import { getConfig } from '../src/config.js';
import { openDatabase } from '../src/db/connection.js';
import { ensureAdmin } from '../src/db/seed.js';

/** Creates the admin account from ADMIN_* environment variables, if it is missing. */
const config = getConfig();
const db = openDatabase({
  path: config.databasePath,
  url: config.tursoUrl,
  authToken: config.tursoAuthToken,
});

await db.ready();
await ensureAdmin(db, config.admin);

console.log(`Database: ${config.tursoUrl ?? config.databasePath}`);
db.close();
