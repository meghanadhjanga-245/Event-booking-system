import { getConfig } from './config.js';
import { getApp } from './runtime.js';

const config = getConfig();
const app = await getApp();

app.listen(config.port, config.host, () => {
  console.log(`Eventify API listening on http://${config.host}:${config.port}`);
  console.log(`Database: ${config.tursoUrl ?? config.databasePath}`);
});
