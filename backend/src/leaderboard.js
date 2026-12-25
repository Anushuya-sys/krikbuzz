import { BUCKETS } from './predictions.js';
import { HttpError } from './errors.js';

const upcomingOver = async (db, match) => {
  if (match.status === 'finished') return null;
  const { rows: [{ last }] } = await db.query(
    'SELECT COALESCE(MAX(over_no), 0)::int AS last FROM balls WHERE match_id = $1 AND innings = $2',
    [match.id, match.current_innings],
  );
  if (last < match.max_overs) return { innings: match.current_innings, over: last + 1 };
  return match.current_innings === 1 ? { innings: 2, over: 1 } : null;
};

const crowdFor = async (db, matchId, next) => {
  if (!next) return null;
  const { rows } = await db.query(
    `SELECT bucket, COUNT(*)::int AS votes FROM predictions
     WHERE match_id = $1 AND innings = $2 AND over_no = $3 GROUP BY bucket`,
    [matchId, next.innings, next.over],
  );
  const total = rows.reduce((sum, row) => sum + row.votes, 0);
  const percentages = Object.fromEntries(BUCKETS.map((bucket) => {
    const votes = rows.find((row) => row.bucket === bucket)?.votes ?? 0;
    return [bucket, total ? Math.round((votes * 100) / total) : 0];
  }));
  return { ...next, total, percentages };
};

export const getLeaderboard = async (db, matchId) => {
  const { rows: [match] } = await db.query('SELECT * FROM matches WHERE id = $1', [matchId]);
  if (!match) throw new HttpError(404, 'Match not found');
  const { rows } = await db.query(
    `SELECT u.id AS "userId", u.name, COALESCE(SUM(p.points), 0)::int AS points,
            RANK() OVER (ORDER BY COALESCE(SUM(p.points), 0) DESC)::int AS rank
     FROM predictions p JOIN users u ON u.id = p.user_id
     WHERE p.match_id = $1 GROUP BY u.id, u.name ORDER BY points DESC, u.name LIMIT 20`,
    [matchId],
  );
  return { leaderboard: rows, crowd: await crowdFor(db, matchId, await upcomingOver(db, match)) };
};
