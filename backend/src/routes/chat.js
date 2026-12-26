import { Router } from 'express';
import { HttpError } from '../errors.js';
import { createSlidingWindow } from '../rateLimit.js';

export const chatRouter = ({ db, requireAuth, moderate, publishChat }) => {
  const router = Router();
  const hit = createSlidingWindow();

  router.post('/:id/chat', requireAuth, async (req, res) => {
    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    if (!text || [...text].length > 500) throw new HttpError(400, 'Text must be 1 to 500 characters');
    const match = await db.query('SELECT 1 FROM matches WHERE id = $1', [req.params.id]);
    if (!match.rows.length) throw new HttpError(404, 'Match not found');

    const retryAfter = hit(req.user.id);
    if (retryAfter) {
      res.set('Retry-After', String(retryAfter));
      throw new HttpError(429, 'Too many messages, slow down');
    }
    if (!await moderate(text)) throw new HttpError(422, 'Message rejected by moderation');

    const { rows: [saved] } = await db.query(
      'INSERT INTO chat_messages (match_id, user_id, text) VALUES ($1, $2, $3) RETURNING id, created_at',
      [req.params.id, req.user.id, text],
    );
    const message = {
      type: 'chat',
      id: saved.id,
      user: { id: req.user.id, name: req.user.name },
      text,
      createdAt: saved.created_at,
    };
    publishChat(req.params.id, message);
    res.status(201).json({ message });
  });

  return router;
};
