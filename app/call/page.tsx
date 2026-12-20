'use client';
import Link from 'next/link';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Gate } from '@/components/Gate';
import { Msg, Ring, Status, fmtDate, fmtDur, isBusy } from '@/components/ui';
import { DisputeList, DISPUTE_SELECT, type DisputeRow } from '@/components/DisputeList';
import { sb } from '@/lib/sb';
import { usePoll } from '@/lib/usePoll';
import type { Profile } from '@/lib/useProfile';

type Call = {
  id: string; company_id: string; customer_name: string | null; lead_ref: string | null; status: string;
  overall_score: number | null; duration_seconds: number | null; created_at: string; outcome: string | null;
  summary: string | null; transcript: string | null; error: string | null; recording_path: string | null;
  executive: { full_name: string | null; email: string } | null; company: { name: string } | null;
};
type Score = { id: string; parameter_name: string; score: number; max_score: number; original_score: number | null; evidence: string | null; comment: string | null };

function DisputeForm({ call, score, profile, onDone }: { call: Call; score: Score; profile: Profile; onDone: (m: string) => void }) {
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const reason = String(new FormData(e.currentTarget).get('reason')).trim();
    if (reason.length < 5) return onDone('Please explain your dispute in a sentence.');
    const { error } = await sb().from('disputes').insert({
      call_id: call.id, call_score_id: score.id, company_id: profile.company_id, executive_id: profile.id, reason,
    });
    onDone(error ? (error.code === '23505' ? 'You already have an open dispute on this score.' : 'Could not send the dispute.') : 'Dispute sent to your admin.');
  }
  return (
    <details>
      <summary>Dispute this score</summary>
      <form onSubmit={submit} className="dform">
        <label htmlFor={`r-${score.id}`}>Why is this score wrong?</label>
        <textarea id={`r-${score.id}`} name="reason" required minLength={5} placeholder="e.g. I asked for the order at 3:41." />
        <div className="btns"><button className="btn s p" type="submit">Send to admin</button></div>
      </form>
    </details>
  );
}

function CallView({ profile }: { profile: Profile }) {
  const router = useRouter();
  const id = useSearchParams().get('id') ?? '';
  const [call, setCall] = useState<Call | null | undefined>(undefined);
  const [scores, setScores] = useState<Score[]>([]);
  const [disputes, setDisputes] = useState<DisputeRow[]>([]);
  const [audio, setAudio] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const load = useCallback(async () => {
    // Access rules return nothing if this person may not see the call.
    const { data: c } = await sb().from('calls')
      .select('*, executive:profiles!calls_executive_id_fkey(full_name, email), company:companies(name)').eq('id', id).maybeSingle();
    setCall((c as Call) ?? null);
    if (!c) return;
    const [{ data: s }, { data: d }] = await Promise.all([
      sb().from('call_scores').select('*').eq('call_id', id).order('position'),
      sb().from('disputes').select(DISPUTE_SELECT).eq('call_id', id).order('created_at', { ascending: false }),
    ]);
    setScores((s ?? []) as Score[]);
    setDisputes((d ?? []) as unknown as DisputeRow[]);
  }, [id]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!call?.recording_path) return;
    sb().storage.from('recordings').createSignedUrl(call.recording_path, 3600).then(({ data }) => setAudio(data?.signedUrl ?? null));
  }, [call?.recording_path]);
  usePoll(!!call && isBusy(call.status), load);

  const isExec = profile.role === 'executive';
  const back = profile.role === 'founder' && call ? `/admin/?company=${call.company_id}` : profile.role === 'admin' ? '/admin/' : '/me/';
  if (call === undefined) return <main className="band"><div className="wrap"><p className="mute">Loading...</p></div></main>;
  if (call === null) return <main className="band"><div className="wrap"><h2>Call not found</h2><p className="mute">It does not exist or you do not have access to it.</p></div></main>;
  const openParams = new Set(disputes.filter((d) => d.status === 'open').map((d) => d.score?.parameter_name));

  async function rescore(fresh: boolean) {
    const { error } = await sb().from('calls').update({ status: 'uploaded', claimed_at: null, error: null, ...(fresh ? { transcript: null } : {}) }).eq('id', id);
    setMsg(error ? error.message : 'Queued. The new score usually appears within 5 to 10 minutes.');
    load();
  }
  async function del() {
    if (call!.recording_path) await sb().storage.from('recordings').remove([call!.recording_path]);
    await sb().from('calls').delete().eq('id', id);
    router.replace(back);
  }
  const done = (m: string) => { setMsg(m); load(); };
  return (
    <main className="band">
      <div className="wrap">
        <p className="note"><Link href={back}>← Back to calls</Link></p>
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
            {isBusy(call.status) && <p className="note">The AI is working on this call. This page updates by itself.</p>}
            {call.outcome && <p><b>Outcome:</b> {call.outcome}</p>}
            {call.error && <p className="err">{call.error}</p>}
            {!isExec && (
              <div className="btns">
                {call.recording_path && !isBusy(call.status) && <button className="btn s" type="button" onClick={() => rescore(false)}>Score again</button>}
                {call.recording_path && !isBusy(call.status) && <button className="btn s" type="button" onClick={() => rescore(true)}>Transcribe and score again</button>}
                <button className="btn s" type="button" onClick={del}>Delete call</button>
              </div>
            )}
          </div>
        </div>
        {audio && <div className="card" style={{ marginTop: 16 }}><audio controls preload="metadata" src={audio} /></div>}
        <div className="g2" style={{ marginTop: 16 }}>
          <div className="card">
            <h3>Scorecard</h3>
            {call.summary && <p>{call.summary}</p>}
            {!scores.length && <p className="mute">Not scored yet.</p>}
            {scores.map((s) => {
              const pct = (100 * s.score) / s.max_score;
              return (
                <div key={s.id} className="par">
                  <div className="h"><span>{s.parameter_name}</span><span>{s.score}/{s.max_score}{s.original_score != null && <span className="note"> (AI gave {s.original_score})</span>}</span></div>
                  <div className="bar"><i className={pct < 60 ? 'lo' : pct >= 80 ? 'hi' : ''} style={{ width: `${pct}%` }} /></div>
                  {s.evidence && <p className="ev">Proof: <q>{s.evidence}</q></p>}
                  {s.comment && <p className="ev">{s.comment}</p>}
                  {isExec && call.status === 'done' && (openParams.has(s.parameter_name)
                    ? <p className="note">Dispute open</p>
                    : <DisputeForm call={call} score={s} profile={profile} onDone={done} />)}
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
          <DisputeList rows={disputes} canResolve={!isExec} onChange={done} />
        </div>
      </div>
    </main>
  );
}

export default function CallPage() {
  return <Gate roles={['founder', 'admin', 'executive']}>{(p) => <Suspense fallback={null}><CallView profile={p} /></Suspense>}</Gate>;
}
