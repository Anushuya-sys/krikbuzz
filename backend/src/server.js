import { config } from './config.js';
import { createPool } from './db.js';
import { createApp } from './app.js';
import { createSimulator } from './simulator.js';
import { attachRealtime } from './realtime.js';
import { createGemini } from './gemini.js';
import { createModerator } from './moderation.js';
import { getLeaderboard } from './leaderboard.js';

const db = createPool(config.databaseUrl);
db.on('error', (err) => console.error('Database error:', err.message));

const simulator = createSimulator({ db });
let publishing = Promise.resolve();
const publishLeaderboard = (matchId) => {
  publishing = publishing
    .then(async () => realtime.broadcast(matchId, { type: 'leaderboard', ...await getLeaderboard(db, matchId) }))
    .catch((err) => console.error('Leaderboard:', err.message));
};

const gemini = createGemini({ apiKey: config.geminiApiKey, model: config.geminiModel });
const publishChat = (matchId, message) => realtime.broadcast(matchId, message);

const server = createApp({
  db, simulator, publishLeaderboard, publishChat, moderate: createModerator(gemini), ...config,
}).listen(config.port, () => {
  console.log(`API listening on http://localhost:${config.port}`);
  simulator.start();
});

const realtime = attachRealtime({ server, db, frontendUrl: config.frontendUrl });
simulator.events.on('ball', (ball) => realtime.broadcast('demo', ball));

simulator.events.on('leaderboard', ({ matchId }) => publishLeaderboard(matchId));

const shutdown = () => {
  simulator.stop();
  realtime.close();
  server.close(() => db.end().then(() => process.exit(0)));
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
