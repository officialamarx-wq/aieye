import Link from 'next/link';

export function Msg({ msg }: { msg?: string }) {
  if (!msg) return null;
  return <p className="card" role="status" style={{ borderColor: 'var(--acc)', marginBottom: 16 }}>{msg}</p>;
}

export function Ring({ value }: { value: number | null }) {
  const v = value ?? 0;
  return (
    <div className="ring" style={{ ['--p' as string]: v }}>
      <div><b>{value == null ? '–' : Math.round(v)}</b><small>of 100</small></div>
    </div>
  );
}

const STATUS: Record<string, [string, string]> = {
  uploaded: ['In queue', 'warn'], transcribing: ['Transcribing', 'warn'], scoring: ['Scoring', 'warn'],
  done: ['Scored', 'ok'], failed: ['Failed', 'bad'],
  open: ['Open', 'warn'], accepted: ['Accepted', 'ok'], rejected: ['Rejected', 'bad'],
};
export function Status({ s }: { s: string }) {
  const [label, cls] = STATUS[s] ?? [s, ''];
  return <span className={`pill ${cls}`}>{label}</span>;
}

export function ScoreCell({ v }: { v: number | null }) {
  if (v == null) return <span className="mute">–</span>;
  const cls = v < 60 ? 'lo' : v >= 80 ? 'hi' : '';
  return (
    <div style={{ minWidth: 80 }}>
      <b>{Math.round(v)}</b>
      <div className="bar"><i className={cls} style={{ width: `${v}%` }} /></div>
    </div>
  );
}

export const fmtDate = (d: string) =>
  new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });

export const fmtDur = (s: number | null) =>
  s == null ? '–' : `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

export type CallRow = {
  id: string; customer_name: string | null; status: string; overall_score: number | null;
  duration_seconds: number | null; created_at: string; outcome: string | null;
  executive: { full_name: string | null; email: string } | null;
  company?: { name: string } | null;
};

export function CallsTable({ calls, showExec = true, showCompany = false }: { calls: CallRow[]; showExec?: boolean; showCompany?: boolean }) {
  if (!calls.length) return <p className="mute">No calls yet.</p>;
  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            <th>When</th>{showCompany && <th>Company</th>}{showExec && <th>Executive</th>}
            <th>Customer</th><th>Length</th><th>Status</th><th>Score</th>
          </tr>
        </thead>
        <tbody>
          {calls.map((c) => (
            <tr key={c.id}>
              <td><Link href={`/call/?id=${c.id}`}>{fmtDate(c.created_at)}</Link></td>
              {showCompany && <td>{c.company?.name}</td>}
              {showExec && <td>{c.executive?.full_name || c.executive?.email || <span className="mute">Unassigned</span>}</td>}
              <td>{c.customer_name || '–'}</td>
              <td>{fmtDur(c.duration_seconds)}</td>
              <td><Status s={c.status} /></td>
              <td><ScoreCell v={c.overall_score} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export const CALL_SELECT =
  'id, customer_name, status, overall_score, duration_seconds, created_at, outcome, executive:profiles!calls_executive_id_fkey(full_name, email), company:companies(name)';

export const isBusy = (s: string) => ['uploaded', 'transcribing', 'scoring'].includes(s);

export function avgScore(rows: { overall_score: number | null }[]) {
  const s = rows.filter((c) => c.overall_score != null);
  return s.length ? Math.round(s.reduce((a, c) => a + Number(c.overall_score), 0) / s.length) : null;
}
