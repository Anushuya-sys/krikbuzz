import { Router } from 'express';
import { placePrediction } from '../predictions.js';
import { getLeaderboard } from '../leaderboard.js';

export const predictionsRouter = ({ db, requireAuth, publishLeaderboard }) => {
  const router = Router();

  router.post('/:id/predictions', requireAuth, async (req, res) => {
    const { innings, over, bucket } = req.body ?? {};
    const prediction = await placePrediction(db, {
      matchId: req.params.id, userId: req.user.id, innings, over, bucket,
    });
    publishLeaderboard(req.params.id);
    res.status(201).json({ prediction });
  });

  router.get('/:id/leaderboard', async (req, res) => {
    res.json(await getLeaderboard(db, req.params.id));
  });

  return router;
};
