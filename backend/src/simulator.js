import { EventEmitter } from 'node:events';
import { withTransaction } from './db.js';
import { toBallMessage } from './balls.js';
import { computeScore, isLegal } from './scoreboard.js';
import { scoreOver } from './predictions.js';
import { createDelivery, isInningsOver } from './delivery.js';

const inningsBalls = async (client, matchId, innings) => (await client.query(
  'SELECT * FROM balls WHERE match_id = $1 AND innings = $2 ORDER BY seq', [matchId, innings],
)).rows;

const reset = async (client, matchId) => {
  await client.query('DELETE FROM predictions WHERE match_id = $1', [matchId]);
  await client.query('DELETE FROM balls WHERE match_id = $1', [matchId]);
  await client.query("UPDATE matches SET status = 'live', current_innings = 1 WHERE id = $1", [matchId]);
  return { type: 'reset' };
};

const bowl = async (client, match, random) => {
  const innings = match.current_innings;
  const balls = await inningsBalls(client, match.id, innings);
  const first = innings === 2 ? await inningsBalls(client, match.id, 1) : [];
  const target = innings === 2 ? computeScore(first).runs + 1 : null;
  const [battingTeam, bowlingTeam] = innings === 1
    ? [match.team_a, match.team_b]
    : [match.team_b, match.team_a];

  const row = {
    match_id: match.id,
    seq: match.next_seq,
    innings,
    ...createDelivery({ balls, battingTeam, bowlingTeam, random }),
  };
  const columns = Object.keys(row);
  const { rows } = await client.query(
    `INSERT INTO balls (${columns.join(', ')})
     VALUES (${columns.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING *`,
    Object.values(row),
  );

  const all = [...balls, rows[0]];
  const score = computeScore(all);
  const inningsOver = isInningsOver(score, match.max_overs, target);
  const overDone = inningsOver || (isLegal(rows[0]) && score.legalBalls % 6 === 0);
  if (overDone) await scoreOver(client, { matchId: match.id, innings, over: rows[0].over_no, balls: all });
  const finished = inningsOver && innings === 2;
  await client.query(
    'UPDATE matches SET next_seq = next_seq + 1, current_innings = $2, status = $3 WHERE id = $1',
    [match.id, inningsOver ? 2 : innings, finished ? 'finished' : 'live'],
  );
  return {
    type: 'ball',
    ball: toBallMessage(rows[0]),
    overDone,
    finished,
    ended: inningsOver && {
      matchId: match.id,
      match: { ...match, status: finished ? 'finished' : 'live' },
      balls: [...first, ...all],
      finished,
    },
  };
};

export const createSimulator = ({
  db, matchId = 'demo', intervalMs = 2500, pauseMs = 5000, random = Math.random,
}) => {
  const events = new EventEmitter();
  let queue = Promise.resolve();
  let timer = null;
  let run = 0;
  let running = false;

  const advance = async () => {
    const result = await withTransaction(db, async (client) => {
      const { rows } = await client.query('SELECT * FROM matches WHERE id = $1 FOR UPDATE', [matchId]);
      if (!rows[0]) throw new Error(`Match "${matchId}" not found. Run npm run db:init.`);
      return rows[0].status === 'finished' ? reset(client, matchId) : bowl(client, rows[0], random);
    });
    if (result.type === 'reset') events.emit('reset', { matchId });
    else events.emit('ball', result.ball);
    if (result.overDone || result.type === 'reset') events.emit('leaderboard', { matchId });
    if (result.ended) events.emit('inningsEnd', result.ended);
    if (result.finished) events.emit('matchEnd', { matchId });
    const { ended, ...response } = result;
    return response;
  };

  const step = () => {
    const next = queue.then(advance);
    queue = next.catch(() => {});
    return next;
  };

  const loop = async (id) => {
    let delay = intervalMs;
    try {
      if ((await step()).finished) delay = pauseMs;
    } catch (err) {
      console.error('Simulator:', err.message);
    }
    if (running && id === run) timer = setTimeout(loop, delay, id);
  };

  return {
    events,
    step,
    isRunning: () => running,
    idle: () => queue,
    start() {
      if (running) return;
      running = true;
      loop(++run);
    },
    stop() {
      running = false;
      clearTimeout(timer);
    },
  };
};
