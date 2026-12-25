import WebSocket from 'ws';

const url = process.env.WS_URL || 'ws://localhost:4000/ws?matchId=demo';
const CLIENTS = 50;
const BALLS = 3;
const sockets = [];
const received = Array.from({ length: CLIENTS }, () => new Map());
let readyAt = Infinity;
let maxLatency = 0;

const finish = (error) => {
  for (const socket of sockets) socket.terminate();
  if (error) console.error(`FAIL: ${error}`);
  process.exit(error ? 1 : 0);
};

const check = () => {
  const [first] = received;
  if (first.size < BALLS) return;
  const expected = [...first.keys()].slice(0, BALLS);
  if (!received.every((seen) => expected.every((seq) => seen.has(seq)))) return;
  console.log(`${CLIENTS} clients, ${BALLS} balls, max delivery latency: ${maxLatency}ms`);
  finish(maxLatency < 1000 ? null : 'latency is 1000ms or more');
};

setTimeout(() => finish('timed out; is the server running and simulating?'), 30000);

await Promise.all(received.map((seen) => new Promise((resolve) => {
  const socket = new WebSocket(url);
  sockets.push(socket);
  socket.on('open', resolve);
  socket.on('error', (err) => finish(err.message));
  socket.on('close', (code) => finish(`socket closed early (${code})`));
  socket.on('message', (data) => {
    const message = JSON.parse(data);
    if (message.type !== 'ball' || !(message.sentAt >= readyAt)) return;
    maxLatency = Math.max(maxLatency, Date.now() - message.sentAt);
    seen.set(message.seq, true);
    check();
  });
})));
readyAt = Date.now();
