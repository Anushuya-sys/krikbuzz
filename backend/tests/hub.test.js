import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHub } from '../src/hub.js';

const row = (seq) => ({ seq });
const live = (seq) => ({ type: 'ball', seq });

test('replays missed balls first, then buffered ones, without duplicates', async () => {
  let release;
  const db = {
    query: (sql) => (sql.includes('FROM matches')
      ? Promise.resolve({ rows: [{}] })
      : new Promise((resolve) => { release = resolve; })),
  };
  const sent = [];
  const socket = { readyState: 1, bufferedAmount: 0, on() {}, send: (data) => sent.push(JSON.parse(data)) };
  const hub = createHub({ db });

  const joined = hub.join(socket, 'demo', 2);
  await new Promise(setImmediate);
  hub.broadcast('demo', live(4));
  hub.broadcast('demo', live(5));
  release({ rows: [row(3), row(4)] });
  await joined;
  hub.broadcast('demo', live(6));

  assert.deepEqual(sent.map((m) => [m.seq, Boolean(m.replayed)]), [[3, true], [4, true], [5, false], [6, false]]);
});
