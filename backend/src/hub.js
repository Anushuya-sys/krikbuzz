import { toBallMessage } from './balls.js';

const OPEN = 1;
const MAX_BACKLOG = 1024 * 1024;

export const createHub = ({ db }) => {
  const rooms = new Map();

  const send = (client, message) => {
    const { socket } = client;
    if (socket.readyState !== OPEN) return;
    if (socket.bufferedAmount > MAX_BACKLOG) return socket.terminate();
    socket.send(JSON.stringify(message));
  };

  const deliver = (client, message) => {
    if (message.type === 'ball') {
      if (message.seq <= client.lastSeq) return;
      client.lastSeq = message.seq;
    }
    send(client, message);
  };

  const join = async (socket, matchId, since) => {
    const client = { socket, lastSeq: since ?? 0, buffer: [] };
    if (!rooms.has(matchId)) rooms.set(matchId, new Set());
    const room = rooms.get(matchId);
    room.add(client);
    socket.on('close', () => {
      room.delete(client);
      if (!room.size && rooms.get(matchId) === room) rooms.delete(matchId);
    });

    const match = await db.query('SELECT 1 FROM matches WHERE id = $1', [matchId]);
    if (!match.rows.length) return socket.close(1008, 'Match not found');

    if (since !== null) {
      const { rows } = await db.query(
        'SELECT * FROM balls WHERE match_id = $1 AND seq > $2 ORDER BY seq', [matchId, since],
      );
      for (const row of rows) deliver(client, { ...toBallMessage(row), replayed: true });
    }
    for (const message of client.buffer) deliver(client, message);
    client.buffer = null;
  };

  const broadcast = (matchId, message) => {
    const stamped = { ...message, sentAt: Date.now() };
    for (const client of rooms.get(matchId) ?? []) {
      if (client.buffer) client.buffer.push(stamped);
      else deliver(client, stamped);
    }
  };

  return { join, broadcast };
};
