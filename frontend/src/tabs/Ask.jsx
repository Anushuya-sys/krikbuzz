import { useState } from 'react';
import { api } from '../api.js';

const CHIPS = ['Who is the top scorer?', 'Who has the most wickets?', 'What is the run rate?', 'How did the last wicket fall?'];
const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;

export default function Ask({ token }) {
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);

  const ask = async (q) => {
    if (!q.trim() || busy) return;
    setQuestion(q);
    setBusy(true);
    setAnswer('');
    try {
      setAnswer((await api('/matches/demo/ask', { token, body: { question: q } })).answer);
    } catch (err) {
      setAnswer(err.message);
    }
    setBusy(false);
  };

  const listen = () => {
    const recognition = new Speech();
    recognition.lang = 'en-IN';
    recognition.onresult = (e) => ask(e.results[0][0].transcript);
    recognition.onerror = () => setAnswer('Could not hear you. Check microphone access or type instead.');
    recognition.onend = () => setListening(false);
    setListening(true);
    recognition.start();
  };

  return (
    <>
      <div className="mb-3 flex flex-wrap gap-2">
        {CHIPS.map((c) => <button key={c} onClick={() => ask(c)} disabled={busy} className="rounded-full border border-board px-3 py-1">{c}</button>)}
      </div>
      <form onSubmit={(e) => { e.preventDefault(); ask(question); }} className="flex gap-2">
        <input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Ask about this match" aria-label="Question" maxLength={300} />
        {Speech && <button type="button" onClick={listen} disabled={listening || busy} aria-label="Ask by voice" className="btn">{listening ? '…' : '🎤'}</button>}
        <button className="btn" disabled={busy}>Ask</button>
      </form>
      <p aria-live="polite" className="mt-4">{busy ? 'Checking the scorecard…' : answer}</p>
    </>
  );
}
