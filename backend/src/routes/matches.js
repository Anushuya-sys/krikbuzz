import { Router } from 'express';
import { HttpError } from '../errors.js';
import { toBallMessage } from '../balls.js';
import { matchScorecard } from '../scorecard.js';
import { matchScoreboard } from '../scoreboard.js';

export const matchesRouter = ({ db, simulator, requireAuth, requireRole }) => {
  const router = Router();

  router.get('/', async (req, res) => {
    const { rows: matches } = await db.query('SELECT * FROM matches ORDER BY id');
    res.json({
      matches: await Promise.all(matches.map(async (match) => {
        const { rows } = await db.query('SELECT * FROM balls WHERE match_id = $1', [match.id]);
        return {
          id: match.id,
          teamA: match.team_a,
          teamB: match.team_b,
          status: match.status,
          maxOvers: match.max_overs,
          scoreboard: matchScoreboard(match, rows),
        };
      })),
    });
  });

  router.get('/:id/balls', async (req, res) => {
    const since = req.query.since ?? '0';
    if (typeof since !== 'string' || !/^\d{1,9}$/.test(since)) {
      throw new HttpError(400, 'since must be a non-negative integer');
    }
    const match = await db.query('SELECT 1 FROM matches WHERE id = $1', [req.params.id]);
    if (!match.rows.length) throw new HttpError(404, 'Match not found');
    const { rows } = await db.query(
      'SELECT * FROM balls WHERE match_id = $1 AND seq > $2 ORDER BY seq', [req.params.id, Number(since)],
    );
    res.json({ balls: rows.map(toBallMessage) });
  });

  router.get('/:id/scorecard', async (req, res) => {
    const { rows: [match] } = await db.query('SELECT * FROM matches WHERE id = $1', [req.params.id]);
    if (!match) throw new HttpError(404, 'Match not found');
    const { rows } = await db.query('SELECT * FROM balls WHERE match_id = $1 ORDER BY seq', [match.id]);
    res.json({ matchId: match.id, innings: matchScorecard(match, rows) });
  });

  router.post('/:id/simulate', requireAuth, requireRole('admin'), async (req, res) => {
    if (req.params.id !== 'demo') throw new HttpError(404, 'Only the demo match can be simulated');
    const action = req.body?.action ?? 'ball';
    if (!['ball', 'start', 'stop'].includes(action)) {
      throw new HttpError(400, 'action must be ball, start or stop');
    }
    if (action === 'ball') {
      return res.json({ running: simulator.isRunning(), result: await simulator.step() });
    }
    simulator[action]();
    res.json({ running: simulator.isRunning() });
  });

  return router;
};
