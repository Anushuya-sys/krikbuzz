import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bucketFor, placePrediction, pointsFor } from '../src/predictions.js';

test('buckets score 10, 3 or 0', () => {
  assert.deepEqual([0, 5, 6, 10, 11].map(bucketFor), ['0-5', '0-5', '6-10', '6-10', '11+']);
  assert.equal(pointsFor('6-10', '6-10'), 10);
  assert.equal(pointsFor('0-5', '6-10'), 3);
  assert.equal(pointsFor('11+', '6-10'), 3);
  assert.equal(pointsFor('0-5', '11+'), 0);
});

const pool = (ballExists) => ({
  connect: async () => ({
    release() {},
    async query(sql) {
      if (sql.includes('FROM matches')) return { rows: [{ max_overs: 20, current_innings: 1, status: 'live' }] };
      if (sql.includes('FROM balls')) return { rows: ballExists ? [{}] : [] };
      return { rows: [] };
    },
  }),
});

const entry = { matchId: 'demo', userId: 1, innings: 1, over: 3, bucket: '6-10' };

test('accepts a prediction before the over starts', async () => {
  assert.deepEqual(await placePrediction(pool(false), entry), { innings: 1, over: 3, bucket: '6-10' });
});

test('locks once the first ball of the over exists', async () => {
  await assert.rejects(placePrediction(pool(true), entry), { status: 409 });
});
