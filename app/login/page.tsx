'use client';
import { useState } from 'react';
import { Header } from '@/components/Header';
import { sb, BASE } from '@/lib/sb';

export default function Login() {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  async function go() {
    setBusy(true);
    setErr('');
    const { error } = await sb().auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}${BASE}/app/` },
    });
    if (error) { setErr(error.message); setBusy(false); }
  }
  return (
    <>
      <Header />
      <main className="band">
        <div className="wrap" style={{ maxWidth: 460 }}>
          <div className="card">
            <h2>Sign in</h2>
            <p className="mute">Use the Google account your company admin invited. You will only see what your role allows.</p>
            <div className="btns">
              <button className="btn p" onClick={go} disabled={busy}>{busy ? 'Opening Google...' : 'Continue with Google'}</button>
            </div>
            {err && <p className="err">{err}</p>}
          </div>
        </div>
      </main>
    </>
  );
}
