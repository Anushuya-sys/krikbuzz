import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';

const users = [];
const db = {
  async query(sql, params) {
    if (sql === 'SELECT 1') return { rows: [] };
    if (sql.startsWith('INSERT')) {
      const [email, name, password_hash] = params;
      if (users.some((u) => u.email === email)) throw Object.assign(new Error('dup'), { code: '23505' });
      const user = { id: users.length + 1, email, name, password_hash, role: 'fan' };
      users.push(user);
      return { rows: [user] };
    }
    const key = sql.includes('WHERE email') ? 'email' : 'id';
    return { rows: users.filter((u) => String(u[key]) === String(params[0])) };
  },
};

let server;
let base;
before(() => new Promise((resolve) => {
  server = createApp({ db, jwtSecret: 'test', simulator: { step: async () => null, isRunning: () => false } }).listen(0, () => {
    base = `http://localhost:${server.address().port}/api`;
    resolve();
  });
}));
after(() => server.close());

const post = (path, body, token) => fetch(base + path, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
  body: JSON.stringify(body ?? {}),
});

const account = { email: 'a@b.com', password: 'password123', name: 'A' };

test('health', async () => {
  assert.deepEqual(await (await fetch(`${base}/health`)).json(), { status: 'ok' });
});

test('signup ignores role, login works, admin route is protected', async () => {
  const signup = await post('/auth/signup', { ...account, role: 'admin' });
  assert.equal(signup.status, 201);
  const { token, user } = await signup.json();
  assert.equal(user.role, 'fan');
  assert.equal(user.password_hash, undefined);

  assert.equal((await post('/auth/signup', account)).status, 409);
  assert.equal((await post('/auth/login', account)).status, 200);
  assert.equal((await post('/auth/login', { ...account, password: 'wrong-pass' })).status, 401);

  assert.equal((await post('/matches/demo/simulate')).status, 401);
  assert.equal((await post('/matches/demo/simulate', {}, token)).status, 403);
  users[0].role = 'admin';
  assert.equal((await post('/matches/demo/simulate', {}, token)).status, 200);
});
