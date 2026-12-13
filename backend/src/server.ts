import { getConfig } from './config.js';
import { createDatabase } from './db/database.js';
import { ensureAdmin } from './db/seed.js';
import { createApp } from './app.js';

const config = getConfig();
const db = createDatabase(config.databasePath);

await ensureAdmin(db, config.admin);

const app = createApp(db);

app.listen(config.port, config.host, () => {
  console.log(`Eventify API listening on http://${config.host}:${config.port}`);
  console.log(`Database file: ${config.databasePath}`);
});
