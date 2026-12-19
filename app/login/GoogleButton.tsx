'use client';
import { useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase/client';

export function GoogleButton() {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  async function go() {
    setBusy(true);
    setErr('');
    const { error } = await supabaseBrowser().auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    if (error) { setErr(error.message); setBusy(false); }
  }
  return (
    <div className="btns">
      <button className="btn p" onClick={go} disabled={busy}>{busy ? 'Opening Google...' : 'Continue with Google'}</button>
      {err && <p className="err">{err}</p>}
    </div>
  );
}
