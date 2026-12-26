import { test } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app.js';
import { createModerator } from '../src/moderation.js';
import { createSlidingWindow } from '../src/rateLimit.js';

test('window slides', () => {
  let time = 0;
  const hit = createSlidingWindow({ now: () => time });
  for (let i = 0; i < 5; i += 1) assert.equal(hit('u'), 0);
  assert.equal(hit('u'), 10);
  time = 10000;
  assert.equal(hit('u'), 0);
});

test('chat publishes clean messages only: 201, 422, 429', async () => {
  const published = [];
  const db = {
    query: async (sql) => ({
      rows: sql.includes('FROM users') ? [{ id: 1, name: 'A', role: 'fan' }] : [{ id: 1 }],
    }),
  };
  const moderate = createModerator(async () => ({ text: '{"abusive":false}' }));
  const app = createApp({ db, jwtSecret: 'test', moderate, publishChat: (id, m) => published.push(m) });
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));

  const token = jwt.sign({}, 'test', { subject: '1' });
  const send = async (text) => (await fetch(`http://localhost:${server.address().port}/api/matches/demo/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ text }),
  })).status;

  assert.equal(await send('you 1diot'), 422);
  for (let i = 0; i < 4; i += 1) assert.equal(await send('what a six'), 201);
  assert.equal(await send('one more'), 429);
  assert.equal(published.length, 4);
  server.close();
});
