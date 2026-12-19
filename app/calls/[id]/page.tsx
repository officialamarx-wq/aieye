import { notFound } from 'next/navigation';
import { Header } from '@/components/Header';
import { Msg, Ring, Status, fmtDate, fmtDur } from '@/components/ui';
import { DisputeList, DISPUTE_SELECT, type DisputeRow } from '@/components/DisputeList';
import { Rescore } from '@/components/Rescore';
import { AutoRefresh } from '@/components/AutoRefresh';
import { requireRole } from '@/lib/auth';
import { supabaseServer } from '@/lib/supabase/server';
import { createDispute, deleteCall } from '@/app/actions';

export default async function CallPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ msg?: string }> }) {
  const { id } = await params;
  const { msg } = await searchParams;
  const profile = await requireRole('founder', 'admin', 'executive');
  const sb = await supabaseServer();
  // Access rules return nothing if this person may not see the call.
  const { data: call } = await sb.from('calls')
    .select('*, executive:profiles!calls_executive_id_fkey(full_name, email), company:companies(name)')
    .eq('id', id).maybeSingle();
  if (!call) notFound();
  const [{ data: scores }, { data: disputes }, audio] = await Promise.all([
    sb.from('call_scores').select('*').eq('call_id', id).order('position'),
    sb.from('disputes').select(DISPUTE_SELECT).eq('call_id', id).order('created_at', { ascending: false }),
    call.recording_path ? sb.storage.from('recordings').createSignedUrl(call.recording_path, 3600) : Promise.resolve({ data: null }),
  ]);
  const isExec = profile.role === 'executive';
  const manage = !isExec;
  const { data: openRows } = await sb.from('disputes').select('call_score_id').eq('call_id', id).eq('status', 'open');
  const openScoreIds = new Set((openRows ?? []).map((r) => r.call_score_id as string));
  const back = profile.role === 'founder' ? `/admin?company=${call.company_id}` : profile.role === 'admin' ? '/admin' : '/me';
  const busy = ['uploaded', 'transcribing', 'scoring'].includes(call.status) && Date.now() - new Date(call.created_at).getTime() < 10 * 60_000;
  return (
    <>
      <Header profile={profile} />
      <main className="band">
        <AutoRefresh active={busy} />
        <div className="wrap">
          <p className="note"><a href={back}>← Back to calls</a></p>
          <Msg msg={msg} />
          <div className="card rtop">
            <Ring value={call.overall_score} />
            <div style={{ flex: 1 }}>
              <h2 style={{ margin: 0 }}>{call.customer_name || 'Call'} <Status s={call.status} /></h2>
              <p className="mute">
                {call.executive?.full_name || call.executive?.email || 'Unassigned'} · {fmtDate(call.created_at)} · {fmtDur(call.duration_seconds)}
                {profile.role === 'founder' && <> · {call.company?.name}</>}
                {call.lead_ref && <> · Lead {call.lead_ref}</>}
              </p>
              {call.outcome && <p><b>Outcome:</b> {call.outcome}</p>}
              {call.error && <p className="err">{call.error}</p>}
              {manage && (
                <div className="btns">
                  {call.recording_path && <Rescore callId={call.id} label={call.status === 'done' ? 'Score again' : 'Score now'} />}
                  <form action={deleteCall}><input type="hidden" name="id" value={call.id} /><input type="hidden" name="back" value={back} /><button className="btn s" type="submit">Delete call</button></form>
                </div>
              )}
            </div>
          </div>
          {audio.data?.signedUrl && (
            <div className="card" style={{ marginTop: 16 }}><audio controls preload="metadata" src={audio.data.signedUrl} /></div>
          )}
          <div className="g2" style={{ marginTop: 16 }}>
            <div className="card">
              <h3>Scorecard</h3>
              {call.summary && <p>{call.summary}</p>}
              {!scores?.length && <p className="mute">Not scored yet.</p>}
              {(scores ?? []).map((s) => {
                const pct = (100 * s.score) / s.max_score;
                return (
                  <div key={s.id} className="par">
                    <div className="h"><span>{s.parameter_name}</span><span>{s.score}/{s.max_score}{s.original_score != null && <span className="note"> (AI gave {s.original_score})</span>}</span></div>
                    <div className="bar"><i className={pct < 60 ? 'lo' : pct >= 80 ? 'hi' : ''} style={{ width: `${pct}%` }} /></div>
                    {s.evidence && <p className="ev">Proof: <q>{s.evidence}</q></p>}
                    {s.comment && <p className="ev">{s.comment}</p>}
                    {isExec && call.status === 'done' && (openScoreIds.has(s.id)
                      ? <p className="note">Dispute open</p>
                      : (
                        <details>
                          <summary>Dispute this score</summary>
                          <form action={createDispute} className="dform">
                            <input type="hidden" name="call_id" value={call.id} /><input type="hidden" name="call_score_id" value={s.id} />
                            <label htmlFor={`r-${s.id}`}>Why is this score wrong?</label>
                            <textarea id={`r-${s.id}`} name="reason" required minLength={5} placeholder="e.g. I asked for the order at 3:41." />
                            <div className="btns"><button className="btn s p" type="submit">Send to admin</button></div>
                          </form>
                        </details>
                      ))}
                  </div>
                );
              })}
            </div>
            <div className="card">
              <h3>Transcript</h3>
              {call.transcript ? <div className="tx">{call.transcript}</div> : <p className="mute">No transcript yet.</p>}
            </div>
          </div>
          <div className="card" style={{ marginTop: 16 }}>
            <h3>Disputes on this call</h3>
            <DisputeList rows={(disputes ?? []) as unknown as DisputeRow[]} back={`/calls/${call.id}`} canResolve={manage} />
          </div>
        </div>
      </main>
    </>
  );
}
