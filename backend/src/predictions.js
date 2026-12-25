import { withTransaction } from './db.js';
import { HttpError } from './errors.js';

export const BUCKETS = ['0-5', '6-10', '11+'];

export const bucketFor = (runs) => BUCKETS[runs <= 5 ? 0 : runs <= 10 ? 1 : 2];

export const pointsFor = (predicted, actual) =>
  [10, 3, 0][Math.abs(BUCKETS.indexOf(predicted) - BUCKETS.indexOf(actual))];

export const placePrediction = (pool, { matchId, userId, innings, over, bucket }) =>
  withTransaction(pool, async (client) => {
    const { rows: [match] } = await client.query('SELECT * FROM matches WHERE id = $1 FOR UPDATE', [matchId]);
    if (!match) throw new HttpError(404, 'Match not found');
    if (![1, 2].includes(innings) || !Number.isInteger(over) || over < 1 || over > match.max_overs
      || !BUCKETS.includes(bucket)) {
      throw new HttpError(400, 'Invalid innings, over or bucket');
    }
    const started = await client.query(
      'SELECT 1 FROM balls WHERE match_id = $1 AND innings = $2 AND over_no = $3 LIMIT 1',
      [matchId, innings, over],
    );
    if (match.status === 'finished' || innings < match.current_innings || started.rows.length) {
      throw new HttpError(409, 'Predictions are locked for this over');
    }
    try {
      await client.query(
        'INSERT INTO predictions (match_id, user_id, innings, over_no, bucket) VALUES ($1, $2, $3, $4, $5)',
        [matchId, userId, innings, over, bucket],
      );
    } catch (err) {
      if (err.code === '23505') throw new HttpError(409, 'You already predicted this over');
      throw err;
    }
    return { innings, over, bucket };
  });

export const scoreOver = async (client, { matchId, innings, over, balls }) => {
  const runs = balls
    .filter((ball) => ball.over_no === over)
    .reduce((sum, ball) => sum + ball.runs_batter + ball.extras, 0);
  const actual = bucketFor(runs);
  await client.query(
    `UPDATE predictions SET points = CASE bucket WHEN '0-5' THEN $4::int WHEN '6-10' THEN $5::int ELSE $6::int END
     WHERE match_id = $1 AND innings = $2 AND over_no = $3`,
    [matchId, innings, over, ...BUCKETS.map((bucket) => pointsFor(bucket, actual))],
  );
};
