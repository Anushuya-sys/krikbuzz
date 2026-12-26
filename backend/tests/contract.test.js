import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import WebSocket from 'ws';
import { createApp } from '../src/app.js';
import { attachRealtime } from '../src/realtime.js';

const balls = [1, 2, 3].map((seq) => ({ seq, innings: 1, over_no: 1, ball_no: seq, runs_batter: 1, extras: 0 }));
const match = { id: 'demo', team_a: 'IND', team_b: 'AUS', status: 'live', current_innings: 1, max_overs: 20 };

const query = async (sql, params) => {
  if (sql.includes('FROM users')) return { rows: [{ id: 1, name: 'A', role: 'fan' }] };
  if (sql.includes('FROM matches')) return { rows: params[0] === 'demo' ? [match] : [] };
  if (sql.includes('FROM balls')) {
    if (sql.includes('seq > $2')) return { rows: balls.filter((ball) => ball.seq > params[1]) };
    if (sql.includes('over_no = $3')) return { rows: balls.filter((ball) => ball.over_no === params[2]) };
    return { rows: balls };
  }
  return { rows: [] };
};
const db = { query, connect: async () => ({ query, release() {} }) };

let server;
let realtime;
let host;
before(async () => {
  server = createApp({ db, jwtSecret: 'test', answer: async () => 'ok' }).listen(0);
  realtime = attachRealtime({ server, db, frontendUrl: 'http://localhost:5173' });
  await new Promise((resolve) => server.once('listening', resolve));
  host = `localhost:${server.address().port}`;
});
after(() => {
  realtime.close();
  server.close();
});

const headers = {
  'Content-Type': 'application/json',
  Authorization: `Bearer ${jwt.sign({}, 'test', { subject: '1' })}`,
};
const post = (path, body, custom = headers) => fetch(`http://${host}/api/matches/${path}`, {
  method: 'POST', headers: custom, body: JSON.stringify(body),
});

test('balls returns everything after since, in order', async () => {
  const response = await fetch(`http://${host}/api/matches/demo/balls?since=1`);
  assert.deepEqual((await response.json()).balls.map((ball) => ball.seq), [2, 3]);
  assert.equal((await fetch(`http://${host}/api/matches/demo/balls?since=x`)).status, 400);
  assert.equal((await fetch(`http://${host}/api/matches/nope/balls`)).status, 404);
});

test('websocket replays missed balls', async () => {
  const socket = new WebSocket(`ws://${host}/ws?matchId=demo&since=1`);
  const received = [];
  await new Promise((resolve, reject) => {
    socket.on('error', reject);
    socket.on('message', (data) => {
      received.push(JSON.parse(data));
      if (received.length === 2) resolve();
    });
  });
  socket.close();
  assert.deepEqual(received.map((m) => [m.type, m.seq, m.replayed]), [['ball', 2, true], ['ball', 3, true]]);
});

test('predictions: auth, validation, lock and success', async () => {
  const entry = { innings: 1, over: 2, bucket: '6-10' };
  assert.equal((await post('demo/predictions', entry, { 'Content-Type': 'application/json' })).status, 401);
  assert.equal((await post('demo/predictions', { ...entry, bucket: '4' })).status, 400);
  assert.equal((await post('demo/predictions', { ...entry, over: 1 })).status, 409);
  assert.equal((await post('demo/predictions', entry)).status, 201);
});

test('ask returns an answer and validates the question', async () => {
  const response = await post('demo/ask', { question: 'Score?' });
  assert.deepEqual(await response.json(), { answer: 'ok' });
  assert.equal((await post('demo/ask', { question: '' })).status, 400);
});
