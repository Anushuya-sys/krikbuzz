import { WebSocketServer } from 'ws';
import { createHub } from './hub.js';

export const attachRealtime = ({ server, db, allowedOrigins = ['http://localhost:5173'], heartbeatMs = 30000 }) => {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 1024 });
  const hub = createHub({ db });

  server.on('upgrade', (req, socket, head) => {
    socket.on('error', () => socket.destroy());
    const { pathname, searchParams } = new URL(req.url, 'http://localhost');
    const { origin } = req.headers;
    if (pathname !== '/ws' || (origin && !allowedOrigins.includes(origin))) return socket.destroy();

    wss.handleUpgrade(req, socket, head, (ws) => {
      ws.on('error', () => ws.terminate());
      const matchId = searchParams.get('matchId');
      const since = searchParams.get('since');
      if (!matchId || (since !== null && !/^\d{1,9}$/.test(since))) {
        return ws.close(1008, 'Invalid matchId or since');
      }
      ws.isAlive = true;
      ws.on('pong', () => { ws.isAlive = true; });
      hub.join(ws, matchId, since === null ? null : Number(since)).catch((err) => {
        console.error('WebSocket:', err.message);
        ws.close(1011, 'Server error');
      });
    });
  });

  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.isAlive) ws.terminate();
      else {
        ws.isAlive = false;
        ws.ping();
      }
    }
  }, heartbeatMs);

  return {
    broadcast: hub.broadcast,
    close() {
      clearInterval(heartbeat);
      for (const ws of wss.clients) ws.terminate();
      wss.close();
    },
  };
};
