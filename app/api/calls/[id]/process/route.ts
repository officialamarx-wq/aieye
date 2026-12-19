import { NextResponse } from 'next/server';
import { supabaseServer } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { transcribe, scoreCall, type Param } from '@/lib/scoring';

export const maxDuration = 60;

// Transcribes (if needed) and scores one call. Only founders and the call's
// company admins may run it. Add ?fresh=1 to transcribe again.
// ?step=transcribe or ?step=score runs one half, so each request stays short
// on hosts with tight function time limits (Netlify free: about 10 seconds).
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Not signed in' }, { status: 401 });
  const { data: role } = await sb.rpc('auth_role');
  if (role !== 'founder' && role !== 'admin') return NextResponse.json({ error: 'Not allowed' }, { status: 403 });
  // Access rules: this returns the call only if the user may manage it.
  const { data: call } = await sb.from('calls').select('id, company_id, recording_path, transcript').eq('id', id).maybeSingle();
  if (!call) return NextResponse.json({ error: 'Call not found' }, { status: 404 });
  if (!call.recording_path) return NextResponse.json({ error: 'No recording uploaded' }, { status: 400 });

  const db = supabaseAdmin();
  const sp = new URL(request.url).searchParams;
  const fresh = sp.get('fresh') === '1';
  const step = sp.get('step');
  try {
    let transcript = call.transcript as string | null;
    let duration: number | null = null;
    if ((!transcript || fresh) && step !== 'score') {
      await db.from('calls').update({ status: 'transcribing', error: null }).eq('id', id);
      const { data: file, error } = await db.storage.from('recordings').download(call.recording_path);
      if (error || !file) throw new Error('Could not read the recording');
      const t = await transcribe(file, call.recording_path.split('/').pop() || 'call.mp3');
      transcript = t.text;
      duration = t.duration;
      await db.from('calls').update({
        transcript, ...(duration != null ? { duration_seconds: Math.round(duration) } : {}),
      }).eq('id', id);
    }
    if (step === 'transcribe') {
      await db.from('calls').update({ status: 'scoring', error: null }).eq('id', id);
      return NextResponse.json({ ok: true, step: 'transcribed' });
    }
    if (!transcript) throw new Error('No transcript yet');
    await db.from('calls').update({ status: 'scoring', error: null }).eq('id', id);
    const [{ data: ps }, { data: rules }] = await Promise.all([
      db.from('scorecard_parameters').select('id, name, description, max_score, position').eq('company_id', call.company_id).eq('active', true).order('position'),
      db.from('learned_rules').select('rule').eq('company_id', call.company_id).eq('active', true).order('created_at'),
    ]);
    const plist = (ps ?? []) as (Param & { position: number })[];
    if (!plist.length) throw new Error('The scorecard has no parameters');
    const audit = await scoreCall(transcript!, plist.map(({ id, name, description, max_score }) => ({ id, name, description, max_score })), (rules ?? []).map((r) => r.rule));

    await db.from('call_scores').delete().eq('call_id', id);
    const rows = audit.scores.map((s) => {
      const p = plist.find((x) => x.id === s.parameter_id)!;
      return { call_id: id, company_id: call.company_id, parameter_id: p.id, parameter_name: p.name, score: s.score, max_score: p.max_score, evidence: s.evidence, comment: s.comment, position: p.position };
    });
    const { error: insErr } = await db.from('call_scores').insert(rows);
    if (insErr) throw new Error(insErr.message);
    const total = rows.reduce((a, r) => a + r.max_score, 0);
    const got = rows.reduce((a, r) => a + r.score, 0);
    await db.from('calls').update({
      status: 'done', error: null, summary: audit.summary, outcome: audit.outcome,
      overall_score: Math.round((1000 * got) / total) / 10, scored_at: new Date().toISOString(),
    }).eq('id', id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    const message = (e as Error).message.slice(0, 500);
    await db.from('calls').update({ status: 'failed', error: message }).eq('id', id);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
