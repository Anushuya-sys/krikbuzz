import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSnapshot } from '../src/snapshot.js';
import { createAnswerer, REFUSAL } from '../src/ai.js';

const match = { team_a: 'IND', team_b: 'AUS', status: 'live', max_overs: 20, current_innings: 1 };
const ball = (extra) => ({
  innings: 1, over_no: 1, batter: 'A', bowler: 'B', runs_batter: 0, extras: 0, extra_type: null, is_wicket: false, ...extra,
});
const snapshot = buildSnapshot(match, [
  ball({ runs_batter: 4 }),
  ball({ extras: 1, extra_type: 'wide' }),
  ball({ is_wicket: true, wicket_type: 'bowled', player_out: 'A' }),
]);

test('snapshot totals', () => {
  const [innings] = snapshot.innings;
  assert.equal(innings.runs, 5);
  assert.equal(innings.legalBalls, 2);
  assert.equal(innings.topScorers[0].balls, 2);
  assert.equal(innings.topBowlers[0].wickets, 1);
  assert.equal(innings.fallOfWickets[0].teamRuns, 5);
});

test('rejects answers with numbers missing from the snapshot', async () => {
  const reply = (text) => createAnswerer(async () => ({ text }))('score?', snapshot);
  assert.equal(await reply('IND have 5 runs.'), 'IND have 5 runs.');
  assert.equal(await reply('IND have 97 runs.'), REFUSAL);
});
