import { resolveDispute } from '@/app/actions';
import { Status, fmtDate } from './ui';

export type DisputeRow = {
  id: string; reason: string; status: string; admin_note: string | null; created_at: string; call_id: string;
  executive: { full_name: string | null; email: string } | null;
  score: { parameter_name: string; score: number; max_score: number; original_score: number | null } | null;
  company?: { name: string } | null;
};
export const DISPUTE_SELECT =
  'id, reason, status, admin_note, created_at, call_id, executive:profiles!disputes_executive_id_fkey(full_name, email), score:call_scores(parameter_name, score, max_score, original_score), company:companies(name)';

export function DisputeList({ rows, back, canResolve, showCompany = false }: { rows: DisputeRow[]; back: string; canResolve: boolean; showCompany?: boolean }) {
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
            {d.executive?.full_name || d.executive?.email} · {fmtDate(d.created_at)} · <a href={`/calls/${d.call_id}`}>Open call</a>
          </p>
          <p>“{d.reason}”</p>
          {d.admin_note && <p className="ev">Admin: {d.admin_note}</p>}
          {canResolve && d.status === 'open' && d.score && (
            <form action={resolveDispute} className="dform">
              <input type="hidden" name="dispute_id" value={d.id} /><input type="hidden" name="back" value={back} />
              <div className="row">
                <div><label>New score (if accepting)</label><input name="new_score" type="number" step="0.5" min={0} max={d.score.max_score} placeholder={`0 to ${d.score.max_score}`} /></div>
                <div style={{ gridColumn: 'span 2' }}><label>Note to executive</label><input name="note" /></div>
              </div>
              <label>Rule for the AI to learn (optional, used on all future calls)</label>
              <input name="rule" placeholder="e.g. An introduction in the first 10 seconds counts as a full opening." />
              <div className="btns">
                <button className="btn s p" type="submit" name="decision" value="accept">Accept</button>
                <button className="btn s" type="submit" name="decision" value="reject">Reject</button>
              </div>
            </form>
          )}
        </div>
      ))}
    </>
  );
}
