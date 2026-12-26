import { config } from './config.js';
import { createShutdown } from './shutdown.js';
import { createPool } from './db.js';
import { createApp } from './app.js';
import { createSimulator } from './simulator.js';
import { attachRealtime } from './realtime.js';
import { createGemini } from './gemini.js';
import { createModerator } from './moderation.js';
import { createAnswerer, createCommentator, createSummariser } from './ai.js';
import { getLeaderboard } from './leaderboard.js';

const db = createPool(config.databaseUrl);
db.on('error', (err) => console.error('Database error:', err.message));

const simulator = createSimulator({ db, intervalMs: 8000 });
let publishing = Promise.resolve();
const publishLeaderboard = (matchId) => {
  publishing = publishing
    .then(async () => realtime.broadcast(matchId, { type: 'leaderboard', ...await getLeaderboard(db, matchId) }))
    .catch((err) => console.error('Leaderboard:', err.message));
};

const gemini = createGemini({ apiKey: config.geminiApiKey, model: config.geminiModel });
const publishChat = (matchId, message) => realtime.broadcast(matchId, message);

const server = createApp({
  db, simulator, publishLeaderboard, publishChat, moderate: createModerator(gemini),
  answer: createAnswerer(gemini), ...config,
}).listen(config.port, (err) => {
  if (err) {
    console.error('Cannot start server:', err.message);
    process.exit(1);
  }
  console.log(`API listening on http://localhost:${config.port}`);
  simulator.start();
});

const realtime = attachRealtime({ server, db, allowedOrigins: config.allowedOrigins });
const commentate = createCommentator({ db, gemini, publish: realtime.broadcast });
const summarise = createSummariser({ gemini, publish: realtime.broadcast });
simulator.events.on('ball', (ball) => {
  realtime.broadcast('demo', ball);
  commentate('demo', ball);
});
simulator.events.on('reset', ({ matchId }) => {
  realtime.broadcast(matchId, { type: 'reset' });
});
simulator.events.on('inningsEnd', (ended) => {
  summarise(ended).catch((err) => console.error('Summary:', err.message));
});

simulator.events.on('leaderboard', ({ matchId }) => publishLeaderboard(matchId));

const shutdown = createShutdown({ simulator, realtime, server, db });
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);