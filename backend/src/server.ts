import { getConfig } from './config.js';
import { createDatabase } from './db/database.js';
import { ensureAdmin } from './db/seed.js';
import { createApp } from './app.js';

const config = getConfig();
const db = createDatabase(config.databasePath);

await ensureAdmin(db, config.admin);

const app = createApp(db);

app.listen(config.port, '127.0.0.1', () => {
  console.log(`Eventify API listening on http://127.0.0.1:${config.port}`);
  console.log(`Database file: ${config.databasePath}`);
});
