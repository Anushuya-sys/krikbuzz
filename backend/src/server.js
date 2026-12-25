import { config } from './config.js';
import { createPool } from './db.js';
import { createApp } from './app.js';

const db = createPool(config.databaseUrl);
db.on('error', (err) => console.error('Database error:', err.message));

const server = createApp({ db, ...config }).listen(config.port, () =>
  console.log(`API listening on http://localhost:${config.port}`),
);

const shutdown = () => server.close(() => db.end().then(() => process.exit(0)));
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
