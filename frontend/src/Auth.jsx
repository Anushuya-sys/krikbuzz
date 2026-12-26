import { useState } from 'react';
import { api } from './api.js';

export default function Auth({ onAuth }) {
  const [signup, setSignup] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      onAuth(await api(`/auth/${signup ? 'signup' : 'login'}`, { body: Object.fromEntries(new FormData(e.target)) }));
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto max-w-sm p-6">
      <h1 className="font-score mb-6 text-5xl">Krikbuzz Live</h1>
      <form onSubmit={submit} className="space-y-3">
        {signup && <input name="name" placeholder="Name" aria-label="Name" required maxLength={50} />}
        <input name="email" type="email" placeholder="Email" aria-label="Email" required />
        <input name="password" type="password" placeholder="Password" aria-label="Password" required minLength={8} />
        {error && <p role="alert" className="text-leather">{error}</p>}
        <button className="btn w-full" disabled={busy}>{busy ? 'Please wait…' : signup ? 'Create account' : 'Log in'}</button>
      </form>
      <button className="mt-4 underline" onClick={() => setSignup(!signup)}>{signup ? 'I have an account' : 'Create an account'}</button>
    </main>
  );
}
