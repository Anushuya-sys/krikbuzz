import { useEffect, useState } from 'react';
import { api } from '../api.js';

function Table({ head, rows }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm tabular-nums">
        <thead>
          <tr className="border-b border-board/30">
            {head.map((h, i) => <th key={h} scope="col" className={`py-2 ${i ? 'px-1 text-right' : 'text-left'}`}>{h}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map(([key, ...cells]) => (
            <tr key={key} className="border-b border-board/10">
              {cells.map((c, i) => <td key={i} className={`py-2 ${i ? 'px-1 text-right' : 'text-left'}`}>{c}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function Scorecard({ balls, active }) {
  const [innings, setInnings] = useState(null);
  const [error, setError] = useState('');
  const seq = balls.at(-1)?.seq;

  useEffect(() => {
    if (!active) return undefined;
    let stale = false;
    const timer = setTimeout(() => {
      api('/matches/demo/scorecard')
        .then((data) => { if (!stale) { setInnings(data.innings); setError(''); } })
        .catch((e) => { if (!stale) setError(e.message); });
    }, 300);
    return () => { stale = true; clearTimeout(timer); };
  }, [seq, active]);

  return (
    <>
      {error && <p role="alert" className="mb-3 text-leather">{error}</p>}
      {!innings && !error && <p>Loading scorecard…</p>}
      {innings && !innings.length && <p>No balls yet. The scorecard starts with the first one.</p>}
      {innings?.map((i) => (
        <section key={i.innings} className="mb-8 space-y-4">
          <h2 className="font-score text-2xl">{i.battingTeam} {i.runs}/{i.wickets} ({i.overs})</h2>
          <Table head={['Batter', 'R', 'B', '4s', '6s', 'SR']} rows={i.batting.map((b) => [
            b.name,
            <><span className="font-semibold">{b.name}</span><span className="block text-xs">{b.dismissal}</span></>,
            b.runs, b.balls, b.fours, b.sixes, b.strikeRate,
          ])} />
          <p className="text-sm">
            Extras {i.extras.total}: wides {i.extras.wides}, no-balls {i.extras.noballs}, byes {i.extras.byes}, leg byes {i.extras.legbyes}
          </p>
          <Table head={['Bowler', 'O', 'M', 'R', 'W', 'Econ']} rows={i.bowling.map((b) => [
            b.name, b.name, b.overs, b.maidens, b.runs, b.wickets, b.economy,
          ])} />
          {i.fallOfWickets.length > 0 && (
            <Table head={['Fall of wickets', 'Score', 'Over']} rows={i.fallOfWickets.map((w) => [
              w.wicketNumber, `${w.wicketNumber}. ${w.playerOut}`, w.score, w.over,
            ])} />
          )}
        </section>
      ))}
    </>
  );
}
