import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeScore } from '../src/scoreboard.js';
import { isInningsOver } from '../src/delivery.js';

const ball = (extra = {}) => ({ runs_batter: 0, extras: 0, extra_type: null, is_wicket: false, ...extra });

test('wides and no-balls add runs but not legal balls', () => {
  const score = computeScore([
    ball({ runs_batter: 4 }),
    ball({ extras: 1, extra_type: 'wide' }),
    ball({ runs_batter: 2, extras: 1, extra_type: 'noball' }),
    ball({ extras: 1, extra_type: 'legbye' }),
    ball({ is_wicket: true }),
  ]);
  assert.deepEqual(score, { runs: 9, wickets: 1, legalBalls: 3, overs: '0.3', runRate: 18 });
});

test('innings ends on overs, wickets or target', () => {
  const score = { runs: 100, wickets: 2, legalBalls: 60 };
  assert.equal(isInningsOver(score, 20, null), false);
  assert.equal(isInningsOver(score, 10, null), true);
  assert.equal(isInningsOver({ ...score, wickets: 10 }, 20, null), true);
  assert.equal(isInningsOver(score, 20, 100), true);
});
