import { useEffect, useRef, useState } from 'react';
import { position } from './score.js';

const WS = import.meta.env.VITE_WS_URL || 'ws://localhost:4000/ws';

export const useMatch = () => {
  const store = useRef({ balls: new Map(), lastSeq: 0, loop: 0 });
  const [data, setData] = useState({ balls: [], chat: [], summary: null, board: null, loop: 0, flash: null });
  const [status, setStatus] = useState('RECONNECTING...');

  useEffect(() => {
    let socket;
    let retry;
    let settle;
    let attempts = 0;
    let closed = false;
    const update = (patch) => setData((d) => ({ ...d, ...patch }));
    const sync = () => update({ balls: [...store.current.balls.values()], loop: store.current.loop });

    const connect = () => {
      let missed = 0;
      socket = new WebSocket(`${WS}?matchId=demo&since=${store.current.lastSeq}`);
      socket.onopen = () => { attempts = 0; setStatus('LIVE'); };
      socket.onmessage = ({ data: raw }) => {
        const m = JSON.parse(raw);
        const s = store.current;
        if (m.type === 'ball') {
          if (s.balls.has(m.seq)) return;
          const last = [...s.balls.values()].at(-1);
          if (last && position(m) < position(last)) { s.balls.clear(); s.loop += 1; }
          s.balls.set(m.seq, m);
          s.lastSeq = Math.max(s.lastSeq, m.seq);
          sync();
          clearTimeout(settle);
          if (m.replayed) {
            setStatus(`CATCHING UP (+${++missed} balls)`);
            settle = setTimeout(() => setStatus('LIVE'), 800);
          } else {
            setStatus('LIVE');
            const kind = m.isWicket ? 'W' : [4, 6].includes(m.runsBatter) ? m.runsBatter : null;
            if (kind) update({ flash: { kind, seq: m.seq } });
          }
        } else if (m.type === 'commentary' && s.balls.has(m.seq)) {
          s.balls.set(m.seq, { ...s.balls.get(m.seq), commentary: m.text });
          sync();
        } else if (m.type === 'chat') setData((d) => ({ ...d, chat: [...d.chat.slice(-99), m] }));
        else if (m.type === 'summary') update({ summary: m });
        else if (m.type === 'leaderboard') update({ board: m });
      };
      socket.onclose = () => {
        if (closed) return;
        clearTimeout(settle);
        setStatus('RECONNECTING...');
        retry = setTimeout(connect, Math.min(1000 * 2 ** attempts++, 10000));
      };
    };
    connect();
    return () => { closed = true; clearTimeout(retry); clearTimeout(settle); socket.close(); };
  }, []);

  return { ...data, status, setBoard: (board) => setData((d) => ({ ...d, board })) };
};
