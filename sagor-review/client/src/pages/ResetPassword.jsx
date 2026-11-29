import { useState } from 'react';

const API = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

export default function ResetPassword() {
  const token = new URLSearchParams(window.location.search).get('token') || '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (password !== confirm) { setMsg({ type: 'error', text: 'Passwords do not match' }); return; }
    setBusy(true); setMsg({ type: '', text: '' });
    try {
      const r = await fetch(`${API}/auth/reset-password`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token, password }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.message || 'Could not reset password');
      setDone(true); window.history.replaceState({}, '', '/reset-password');
    } catch (err) { setMsg({ type: 'error', text: err.message }); } finally { setBusy(false); }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f8f6ef] p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-7 shadow-xl">
        <h1 className="display-font text-2xl">Set a new password</h1>
        {done ? (
          <><p className="mt-4 text-sm text-emerald-700">Password updated. You can now log in with your new password.</p><a href="/?login=1" className="mt-5 block rounded-full bg-[#173329] py-3 text-center text-sm font-semibold text-white">Go to login</a></>
        ) : !token ? (
          <p className="mt-4 text-sm text-red-600">This reset link is incomplete. Please request a new one from the login screen.</p>
        ) : (
          <form onSubmit={submit}>
            <input className="mt-5 w-full rounded-lg border p-3" type="password" minLength={8} required placeholder="New password (minimum 8 characters)" value={password} onChange={(e) => setPassword(e.target.value)} />
            <input className="mt-3 w-full rounded-lg border p-3" type="password" minLength={8} required placeholder="Confirm new password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
            {msg.text && <p className="mt-3 text-sm text-red-600">{msg.text}</p>}
            <button disabled={busy} className="mt-5 w-full rounded-full bg-[#173329] py-3 text-sm font-semibold text-white disabled:opacity-60">{busy ? 'Please wait…' : 'Update password'}</button>
          </form>
        )}
      </div>
    </div>
  );
}
