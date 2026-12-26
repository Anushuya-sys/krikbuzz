import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';

test('health returns 503 without a database, with security headers and CORS allowlist', async () => {
  const db = { query: async () => { throw new Error('down'); } };
  const server = createApp({ db, jwtSecret: 'test', allowedOrigins: ['https://ok.example'] }).listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const get = (origin) => fetch(`http://localhost:${server.address().port}/api/health`, { headers: { Origin: origin } });

  const allowed = await get('https://ok.example');
  assert.equal(allowed.status, 503);
  assert.equal(allowed.headers.get('access-control-allow-origin'), 'https://ok.example');
  assert.equal(allowed.headers.get('x-content-type-options'), 'nosniff');
  assert.equal((await get('https://bad.example')).headers.get('access-control-allow-origin'), null);
  server.close();
});
