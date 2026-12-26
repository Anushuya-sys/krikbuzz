import { useState } from 'react';
import { api } from '../api.js';

export default function Chat({ chat, token }) {
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const send = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api('/matches/demo/chat', { token, body: { text } });
      setText('');
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  };

  return (
    <>
      {!chat.length && <p>No messages yet. Say something about the match.</p>}
      <ul aria-live="polite" className="space-y-2">
        {chat.map((m) => <li key={m.id} className="break-words"><strong>{m.user.name}</strong> {m.text}</li>)}
      </ul>
      {error && <p role="alert" className="mt-2 text-leather">{error}</p>}
      <form onSubmit={send} className="mt-4 flex gap-2">
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Message" aria-label="Message" maxLength={500} />
        <button className="btn" disabled={busy || !text.trim()}>Send</button>
      </form>
    </>
  );
}
