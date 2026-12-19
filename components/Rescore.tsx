'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export function Rescore({ callId, label = 'Score again' }: { callId: string; label?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  async function go() {
    setBusy(true); setMsg('Working, about a minute...');
    const res = await fetch(`/api/calls/${callId}/process`, { method: 'POST' });
    const body = await res.json().catch(() => ({}));
    setMsg(res.ok ? 'Done.' : `Failed: ${body.error || res.statusText}`);
    setBusy(false);
    router.refresh();
  }
  return (
    <span className="btns" style={{ margin: 0 }}>
      <button className="btn s" onClick={go} disabled={busy}>{busy ? 'Working...' : label}</button>
      {msg && <span className="note" role="status">{msg}</span>}
    </span>
  );
}
