import { Router } from 'express';
import { HttpError } from '../errors.js';
import { buildSnapshot } from '../snapshot.js';
import { createSlidingWindow } from '../rateLimit.js';

export const askRouter = ({ db, requireAuth, answer }) => {
  const router = Router();
  const hit = createSlidingWindow();

  router.post('/:id/ask', requireAuth, async (req, res) => {
    const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
    if (!question || question.length > 300) throw new HttpError(400, 'Question must be 1 to 300 characters');
    const { rows: [match] } = await db.query('SELECT * FROM matches WHERE id = $1', [req.params.id]);
    if (!match) throw new HttpError(404, 'Match not found');
    const retryAfter = hit(req.user.id);
    if (retryAfter) {
      res.set('Retry-After', String(retryAfter));
      throw new HttpError(429, 'Too many questions, slow down');
    }
    const { rows } = await db.query('SELECT * FROM balls WHERE match_id = $1 ORDER BY seq', [match.id]);
    res.json({ answer: await answer(question, buildSnapshot(match, rows)) });
  });

  return router;
};
