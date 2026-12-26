import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { healthCheck } from './health.js';
import { authRouter } from './routes/auth.js';
import { matchesRouter } from './routes/matches.js';
import { predictionsRouter } from './routes/predictions.js';
import { chatRouter } from './routes/chat.js';
import { createModerator } from './moderation.js';
import { askRouter } from './routes/ask.js';
import { createAnswerer } from './ai.js';
import { createAuth } from './middleware/auth.js';
import { errorHandler, notFound } from './errors.js';

export const createApp = ({ db, jwtSecret, allowedOrigins = ['http://localhost:5173'], simulator, publishLeaderboard = () => {},
  moderate = createModerator(null), publishChat = () => {},
  answer = createAnswerer(null) }) => {
  const app = express();
  const auth = createAuth({ db, jwtSecret });

  app.use(helmet());
  app.use(cors({ origin: allowedOrigins }));
  app.use(express.json({ limit: '10kb' }));

  app.get('/api/health', healthCheck(db));
  app.use('/api/auth', authRouter({ db, jwtSecret }));
  app.use('/api/matches', matchesRouter({ db, simulator, ...auth }));

  app.use('/api/matches', predictionsRouter({ db, publishLeaderboard, ...auth }));

  app.use('/api/matches', chatRouter({ db, moderate, publishChat, ...auth }));

  app.use('/api/matches', askRouter({ db, answer, ...auth }));

  app.use(notFound);
  app.use(errorHandler);
  return app;
};
