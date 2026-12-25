import { config } from './config.js';
import { createPool } from './db.js';
import { createApp } from './app.js';
import { createSimulator } from './simulator.js';
import { attachRealtime } from './realtime.js';

const db = createPool(config.databaseUrl);
db.on('error', (err) => console.error('Database error:', err.message));

const simulator = createSimulator({ db });
const server = createApp({ db, simulator, ...config }).listen(config.port, () => {
  console.log(`API listening on http://localhost:${config.port}`);
  simulator.start();
});

const realtime = attachRealtime({ server, db, frontendUrl: config.frontendUrl });
simulator.events.on('ball', (ball) => realtime.broadcast('demo', ball));

const shutdown = () => {
  simulator.stop();
  realtime.close();
  server.close(() => db.end().then(() => process.exit(0)));
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
