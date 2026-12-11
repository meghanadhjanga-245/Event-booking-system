import { getConfig } from '../src/config.js';
import { createDatabase } from '../src/db/database.js';
import { ensureAdmin } from '../src/db/seed.js';

/** Creates the admin account from ADMIN_* environment variables, if it is missing. */
const config = getConfig();
const db = createDatabase(config.databasePath);

await ensureAdmin(db, config.admin);

console.log(`Database: ${config.databasePath}`);
db.close();
