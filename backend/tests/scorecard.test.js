import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inningsScorecard } from '../src/scorecard.js';

const ball = (extra = {}) => ({
  over_no: 1, batter: 'A', bowler: 'B', runs_batter: 0, extras: 0, extra_type: null, is_wicket: false, ...extra,
});

test('batting, bowling, extras and fall of wickets', () => {
  const card = inningsScorecard([
    ball({ runs_batter: 4 }),
    ball({ extras: 1, extra_type: 'wide' }),
    ball({ extras: 2, extra_type: 'legbye' }),
    ball({ is_wicket: true, wicket_type: 'caught', fielder: 'C', player_out: 'A' }),
  ]);
  assert.deepEqual(card.batting[0], {
    name: 'A', runs: 4, balls: 3, fours: 1, sixes: 0, dismissal: 'c C b B', strikeRate: 133.33,
  });
  assert.deepEqual(card.bowling[0], { name: 'B', overs: '0.3', maidens: 0, runs: 5, wickets: 1, economy: 10 });
  assert.deepEqual(card.extras, { wides: 1, noballs: 0, byes: 0, legbyes: 2, total: 3 });
  assert.deepEqual(card.fallOfWickets, [{ wicketNumber: 1, score: 7, over: '0.3', playerOut: 'A' }]);
});

test('counts maidens and keeps run outs off the bowler', () => {
  const dots = Array.from({ length: 5 }, () => ball());
  const card = inningsScorecard([...dots, ball({ is_wicket: true, wicket_type: 'run out', player_out: 'A' })]);
  assert.equal(card.bowling[0].maidens, 1);
  assert.equal(card.bowling[0].wickets, 0);
  assert.equal(card.batting[0].dismissal, 'run out');
});
