import { mark } from '../score.js';

export default function Live({ balls, summary }) {
  return (
    <>
      {summary && (
        <section className="mb-4 rounded border-l-4 border-willow bg-white p-4">
          <h2 className="font-score text-2xl">{summary.scope === 'match' ? 'Match' : 'Innings'} summary</h2>
          <ul className="list-disc pl-5">{summary.highlights.map((h) => <li key={h}>{h}</li>)}</ul>
        </section>
      )}
      {!balls.length && <p>No balls yet. They’ll appear here as they’re bowled.</p>}
      <ul className="divide-y divide-board/10">
        {balls.slice(-30).reverse().map((b) => (
          <li key={b.seq} className="flex gap-3 py-3">
            <span className="font-score w-12 text-xl">{b.over - 1}.{b.ball}</span>
            <div>
              <p className="font-semibold">{b.bowler} to {b.batter}: {mark(b)}</p>
              {b.commentary && <p>{b.commentary}</p>}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
