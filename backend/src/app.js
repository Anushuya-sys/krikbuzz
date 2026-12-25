import express from 'express';
import cors from 'cors';
import { authRouter } from './routes/auth.js';
import { createAuth } from './middleware/auth.js';
import { errorHandler, notFound } from './errors.js';

export const createApp = ({ db, jwtSecret, frontendUrl }) => {
  const app = express();
  const { requireAuth, requireRole } = createAuth({ db, jwtSecret });

  app.use(cors({ origin: frontendUrl }));
  app.use(express.json({ limit: '10kb' }));

  app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
  app.use('/api/auth', authRouter({ db, jwtSecret }));
  app.post('/api/matches/:id/simulate', requireAuth, requireRole('admin'), (req, res) =>
    res.status(501).json({ error: 'Simulator not implemented yet' }),
  );

  app.use(notFound);
  app.use(errorHandler);
  return app;
};
