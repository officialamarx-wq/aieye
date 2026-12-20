'use client';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { sb } from '@/lib/sb';
import { Status, fmtDate } from './ui';

export type DisputeRow = {
  id: string; reason: string; status: string; admin_note: string | null; created_at: string; call_id: string;
  executive: { full_name: string | null; email: string } | null;
  score: { parameter_name: string; score: number; max_score: number; original_score: number | null } | null;
  company?: { name: string } | null;
};
export const DISPUTE_SELECT =
  'id, reason, status, admin_note, created_at, call_id, executive:profiles!disputes_executive_id_fkey(full_name, email), score:call_scores(parameter_name, score, max_score, original_score), company:companies(name)';

function Resolve({ d, onDone }: { d: DisputeRow; onDone: (msg: string) => void }) {
  const ref = useRef<HTMLFormElement>(null);
  const [busy, setBusy] = useState(false);
  async function decide(accept: boolean) {
    const f = new FormData(ref.current!);
    const ns = String(f.get('new_score') ?? '').trim();
    setBusy(true);
    const { error } = await sb().rpc('resolve_dispute', {
      p_dispute: d.id,
      p_accept: accept,
      p_new_score: accept && ns !== '' ? Number(ns) : null,
      p_note: String(f.get('note') ?? '').trim() || null,
      p_rule: accept ? String(f.get('rule') ?? '').trim() || null : null,
    });
    setBusy(false);
    onDone(error ? error.message : accept ? 'Dispute accepted.' : 'Dispute rejected.');
  }
  return (
    <form ref={ref} className="dform" onSubmit={(e) => { e.preventDefault(); decide(true); }}>
      <div className="row">
        <div><label>New score (if accepting)</label><input name="new_score" type="number" step="0.5" min={0} max={d.score!.max_score} placeholder={`0 to ${d.score!.max_score}`} /></div>
        <div style={{ gridColumn: 'span 2' }}><label>Note to executive</label><input name="note" /></div>
      </div>
      <label>Rule for the AI to learn (optional, used on all future calls)</label>
      <input name="rule" placeholder="e.g. An introduction in the first 10 seconds counts as a full opening." />
      <div className="btns">
        <button className="btn s p" type="submit" disabled={busy}>Accept</button>
        <button className="btn s" type="button" disabled={busy} onClick={() => decide(false)}>Reject</button>
      </div>
    </form>
  );
}

export function DisputeList({ rows, canResolve, showCompany = false, onChange }: { rows: DisputeRow[]; canResolve: boolean; showCompany?: boolean; onChange?: (msg: string) => void }) {
  if (!rows.length) return <p className="mute">No disputes.</p>;
  return (
    <>
      {rows.map((d) => (
        <div key={d.id} className="par">
          <div className="h">
            <span>{d.score?.parameter_name} · {d.score?.score}/{d.score?.max_score}{d.score?.original_score != null && <span className="mute"> (was {d.score.original_score})</span>}</span>
            <Status s={d.status} />
          </div>
          <p className="ev">
            {showCompany && <>{d.company?.name} · </>}
            {d.executive?.full_name || d.executive?.email} · {fmtDate(d.created_at)} · <Link href={`/call/?id=${d.call_id}`}>Open call</Link>
          </p>
          <p>“{d.reason}”</p>
          {d.admin_note && <p className="ev">Admin: {d.admin_note}</p>}
          {canResolve && d.status === 'open' && d.score && <Resolve d={d} onDone={(m) => onChange?.(m)} />}
        </div>
      ))}
    </>
  );
}
