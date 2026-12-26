import { useEffect, useState } from 'react';
import { mark, score } from './score.js';

const color = (b) => (b.isWicket ? 'bg-leather text-white animate-pulse'
  : b.runsBatter === 6 ? 'bg-willow text-board' : b.runsBatter === 4 ? 'bg-green-600 text-white'
  : b.runsBatter + b.extras > 0 ? 'bg-blue-600 text-white' : 'bg-gray-300 text-board');

export default function Header({ balls, status, flash, teams, onLogout }) {
  const [cached] = useState(() => localStorage.getItem('krikbuzz:score'));
  const innings = balls.at(-1)?.innings ?? 1;
  const now = score(balls.filter((b) => b.innings === innings));
  const line = balls.length ? `${teams[innings - 1]} ${now.runs}/${now.wickets} (${now.overs}) | CRR ${now.crr}` : cached;
  const target = innings === 2 ? score(balls.filter((b) => b.innings === 1)).runs + 1 : null;

  useEffect(() => {
    if (balls.length) localStorage.setItem('krikbuzz:score', line);
  }, [line]);

  return (
    <header className="sticky top-0 z-10 bg-board pt-[env(safe-area-inset-top)] text-chalk">
      <div key={flash?.seq} className={`px-4 py-3 ${flash ? `flash-${flash.kind}` : ''}`}>
        <div className="flex justify-between text-sm">
          <span role="status">{status}</span>
          <button onClick={onLogout} className="underline">Log out</button>
        </div>
        <p aria-live="polite" className="font-score text-3xl tabular-nums">{line || 'Waiting for the first ball'}</p>
        {target && <p className="text-willow">Target {target}</p>}
      </div>
      <ol aria-label="Last 12 balls" className="flex gap-2 overflow-x-auto px-4 pb-3">
        {balls.slice(-12).map((b) => (
          <li key={b.seq} className={`grid size-8 shrink-0 place-items-center rounded-full text-sm font-semibold ${color(b)}`}>{mark(b)}</li>
        ))}
      </ol>
    </header>
  );
}
