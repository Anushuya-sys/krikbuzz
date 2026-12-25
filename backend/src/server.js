import { config } from './config.js';
import { createPool } from './db.js';
import { createApp } from './app.js';
import { createSimulator } from './simulator.js';

const db = createPool(config.databaseUrl);
db.on('error', (err) => console.error('Database error:', err.message));

const simulator = createSimulator({ db });
const server = createApp({ db, simulator, ...config }).listen(config.port, () => {
  console.log(`API listening on http://localhost:${config.port}`);
  simulator.start();
});

const shutdown = () => {
  simulator.stop();
  server.close(() => db.end().then(() => process.exit(0)));
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
