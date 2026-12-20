'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Header } from '@/components/Header';
import { sb, BASE } from '@/lib/sb';

const ROLES = [
  { key: 'founder', av: 'f', letter: 'AI', title: 'AI EYE team login', sub: 'Founders and staff: every customer company' },
  { key: 'admin', av: '', letter: 'A', title: 'Company admin login', sub: 'Owners, sales heads and QA: your whole company' },
  { key: 'executive', av: 'e', letter: 'E', title: 'Executive login', sub: 'Sales executives: your own calls only' },
] as const;

export default function Login() {
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  async function go(role: string) {
    setBusy(role);
    setErr('');
    const { error } = await sb().auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}${BASE}/app/` },
    });
    if (error) { setErr(error.message); setBusy(''); }
  }
  return (
    <>
      <Header />
      <main className="band">
        <div className="wrap" style={{ maxWidth: 560 }}>
          <div className="card">
            <h2>Log in</h2>
            <p className="mute">Choose your login and continue with the Google account you were invited with.</p>
            <div className="roles">
              {ROLES.map((r) => (
                <button key={r.key} type="button" className="role" onClick={() => go(r.key)} disabled={!!busy}>
                  <span className={`av ${r.av}`}>{r.letter}</span>
                  <span><b>{busy === r.key ? 'Opening Google...' : r.title}</b><small>{r.sub}</small></span>
                </button>
              ))}
            </div>
            {err && <p className="err">{err}</p>}
            <p className="note" style={{ marginTop: 14 }}>
              Your access is set by your invite, so you always land in your own panel and see only what your role allows.
              New company? <Link href="/pricing/">See plans</Link> or <Link href="/book/">book a free audit</Link>.
            </p>
          </div>
        </div>
      </main>
    </>
  );
}
