// GitHub Actions worker: picks up uploaded calls, transcribes and scores them.
// Usage: node worker/run.mjs check   -> prints pending=<n> (fast exit when idle)
//        node worker/run.mjs          -> processes waiting calls
// Logs only call ids and timings: this repo's Actions logs may be public.
import { createClient } from '@supabase/supabase-js';
import { appendFileSync } from 'node:fs';
import { transcribe, scoreCall, useGroq } from './audit.mjs';

const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const short = (id) => id.slice(0, 8);
const MAX_CALLS = Number(process.env.MAX_CALLS_PER_RUN || 20);
const DEADLINE = Date.now() + Number(process.env.MAX_MINUTES || 50) * 60_000;

async function check() {
  const { data, error } = await db.rpc('pending_call_count');
  if (error) throw new Error('Could not reach the database: ' + error.message);
  console.log(`pending=${data}`);
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `pending=${data}\n`);
}

async function processOne(call) {
  const t0 = Date.now();
  let transcript = call.transcript;
  if (!transcript) {
    const { data: file, error } = await db.storage.from('recordings').download(call.recording_path);
    if (error || !file) throw new Error('Could not read the recording');
    const t = await transcribe(file, call.recording_path.split('/').pop() || 'call.mp3');
    transcript = t.text;
    await db.from('calls').update({
      transcript, ...(t.duration != null ? { duration_seconds: Math.round(t.duration) } : {}),
    }).eq('id', call.id);
  }
  await db.from('calls').update({ status: 'scoring' }).eq('id', call.id);
  const [{ data: ps }, { data: rules }] = await Promise.all([
    db.from('scorecard_parameters').select('id, name, description, max_score, position').eq('company_id', call.company_id).eq('active', true).order('position'),
    db.from('learned_rules').select('rule, company_id, parameter:scorecard_parameters(name)').or(`company_id.eq.${call.company_id},company_id.is.null`).eq('active', true).order('created_at'),
  ]);
  if (!ps?.length) throw new Error('The scorecard has no parameters');
  const audit = await scoreCall(transcript, ps.map(({ id, name, description, max_score }) => ({ id, name, description, max_score })), (rules ?? []).map((r) => (r.parameter?.name ? `[${r.parameter.name}] ` : '') + r.rule));
  await db.from('call_scores').delete().eq('call_id', call.id);
  const rows = audit.scores.map((s) => {
    const p = ps.find((x) => x.id === s.parameter_id);
    return { call_id: call.id, company_id: call.company_id, parameter_id: p.id, parameter_name: p.name, score: s.score, max_score: p.max_score, evidence: s.evidence, comment: s.comment, position: p.position };
  });
  const { error: insErr } = await db.from('call_scores').insert(rows);
  if (insErr) throw new Error(insErr.message);
  const total = rows.reduce((a, r) => a + r.max_score, 0);
  const got = rows.reduce((a, r) => a + r.score, 0);
  await db.from('calls').update({
    status: 'done', error: null, summary: audit.summary, outcome: audit.outcome,
    overall_score: Math.round((1000 * got) / total) / 10, scored_at: new Date().toISOString(),
  }).eq('id', call.id);
  console.log(`call ${short(call.id)} scored in ${Math.round((Date.now() - t0) / 1000)}s`);
}

async function main() {
  console.log(`AI provider: ${useGroq() ? 'Groq' : 'open-source models on this machine'}`);
  for (let n = 0; n < MAX_CALLS && Date.now() < DEADLINE; n++) {
    const { data: call, error } = await db.rpc('claim_next_call');
    if (error) throw new Error('Could not claim a call: ' + error.message);
    if (!call?.id) break;
    try {
      await processOne(call);
    } catch (e) {
      const message = String(e.message || e).slice(0, 500);
      console.log(`call ${short(call.id)} failed`);
      await db.from('calls').update({ status: 'failed', error: message }).eq('id', call.id);
    }
  }
}

(process.argv[2] === 'check' ? check() : main()).catch((e) => { console.error(e.message); process.exit(1); });
