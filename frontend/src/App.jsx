import { useEffect, useState } from 'react';
import { api } from './api.js';
import { useMatch } from './useMatch.js';
import Auth from './Auth.jsx';
import Header from './Header.jsx';
import Live from './tabs/Live.jsx';
import Predict from './tabs/Predict.jsx';
import Chat from './tabs/Chat.jsx';
import Ask from './tabs/Ask.jsx';
import Scorecard from './tabs/Scorecard.jsx';

const TABS = { Live, Scorecard, Predict, Chat, 'Ask AI': Ask };

function Match({ token, onLogout }) {
  const match = useMatch();
  const [tab, setTab] = useState('Live');
  const [teams, setTeams] = useState(['IND', 'AUS']);
  const [error, setError] = useState('');
  const { balls, board, status, setBoard } = match;
  const last = balls.at(-1);
  const started = Boolean(board?.crowd && last?.innings === board.crowd.innings && last.over === board.crowd.over);

  useEffect(() => {
    api('/matches').then(({ matches }) => {
      const demo = matches.find((m) => m.id === 'demo');
      if (demo) setTeams([demo.teamA, demo.teamB]);
    }).catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    api('/matches/demo/leaderboard').then((b) => { setBoard(b); setError(''); }).catch((e) => setError(e.message));
  }, [started, status === 'LIVE']);

  return (
    <div className="mx-auto max-w-md pb-24">
      <Header {...match} teams={teams} onLogout={onLogout} />
      <main className="p-4">
        {error && <p role="alert" className="mb-3 text-leather">{error}</p>}
        {Object.entries(TABS).map(([name, View]) => (
          <div key={name} hidden={tab !== name}><View {...match} token={token} active={tab === name} /></div>
        ))}
      </main>
      <nav className="fixed inset-x-0 bottom-0 mx-auto grid max-w-md grid-cols-5 text-sm bg-board pb-[env(safe-area-inset-bottom)] text-chalk">
        {Object.keys(TABS).map((name) => (
          <button key={name} onClick={() => setTab(name)} aria-current={tab === name ? 'page' : undefined}
            className="border-t-4 border-transparent py-3 aria-[current=page]:border-willow">{name}</button>
        ))}
      </nav>
    </div>
  );
}

export default function App() {
  const [token, setToken] = useState(() => localStorage.getItem('krikbuzz:token'));
  const logout = () => { localStorage.removeItem('krikbuzz:token'); setToken(null); };

  useEffect(() => {
    window.addEventListener('logout', logout);
    return () => window.removeEventListener('logout', logout);
  }, []);

  if (!token) return <Auth onAuth={({ token: t }) => { localStorage.setItem('krikbuzz:token', t); setToken(t); }} />;
  return <Match token={token} onLogout={logout} />;
}
