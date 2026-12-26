import { useState } from 'react';
import { api } from '../api.js';
import { isLegal, position } from '../score.js';

export default function Predict({ balls, board, loop, token }) {
  const [picks, setPicks] = useState({});
  const [error, setError] = useState('');
  if (!board) return <p>Loading predictions…</p>;

  const { crowd, leaderboard } = board;
  const last = balls.at(-1);
  const locked = !crowd || (last && position(last) >= crowd.innings * 10000 + crowd.over * 10);
  const bowled = balls.filter((b) => b.innings === last?.innings && isLegal(b)).length;
  const seconds = Math.ceil(((6 - (bowled % 6)) % 6 || 1) * 2.5);
  const key = crowd && `${loop}-${crowd.innings}-${crowd.over}`;

  const pick = async (bucket) => {
    setError('');
    try {
      await api('/matches/demo/predictions', { token, body: { innings: crowd.innings, over: crowd.over, bucket } });
      setPicks((p) => ({ ...p, [key]: bucket }));
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <>
      {crowd ? (
        <section>
          <h2 className="font-score text-2xl">Runs in innings {crowd.innings}, over {crowd.over}</h2>
          <p className="mb-3">{locked ? 'Locked' : `Locks in about ${seconds}s`}</p>
          {['0-5', '6-10', '11+'].map((bucket) => (
            <button key={bucket} onClick={() => pick(bucket)} disabled={locked || Boolean(picks[key])}
              aria-pressed={picks[key] === bucket}
              className="relative mb-2 flex w-full justify-between overflow-hidden rounded border border-board/30 bg-white p-3 aria-pressed:border-2 aria-pressed:border-board disabled:cursor-default">
              <span className="absolute inset-y-0 left-0 bg-willow/40" style={{ width: `${crowd.percentages[bucket]}%` }} />
              <span className="relative font-semibold">{bucket} runs{picks[key] === bucket && ' (your pick)'}</span>
              <span className="relative">{crowd.percentages[bucket]}%</span>
            </button>
          ))}
        </section>
      ) : <p>Predictions reopen when the next match starts.</p>}
      {error && <p role="alert" className="text-leather">{error}</p>}
      <h2 className="font-score mt-5 text-2xl">Leaderboard</h2>
      {!leaderboard.length && <p>No predictions yet. Make the first one.</p>}
      <ol>{leaderboard.map((r) => <li key={r.userId} className="flex justify-between py-1"><span>{r.rank}. {r.name}</span><span>{r.points} pts</span></li>)}</ol>
    </>
  );
}
