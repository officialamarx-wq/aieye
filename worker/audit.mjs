// Transcription and scoring helpers for the GitHub Actions worker.
// Works with Groq (when GROQ_API_KEY is set) or with free open-source models
// running inside the Actions machine (faster-whisper + llama.cpp).
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Agent } from 'undici';

// A local model on a 2-core runner can take more than 5 minutes before it answers;
// Node's built-in fetch gives up after 5 minutes without response headers ("fetch failed").
const slow = new Agent({ headersTimeout: 0, bodyTimeout: 0, connectTimeout: 60_000 });

const run = promisify(execFile);
const here = dirname(fileURLToPath(import.meta.url));
const GROQ = process.env.GROQ_BASE_URL || 'https://api.groq.com/openai/v1';
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export const useGroq = () => !!process.env.GROQ_API_KEY;

export async function transcribe(audio, fileName) {
  return useGroq() ? transcribeGroq(audio, fileName) : transcribeLocal(audio, fileName);
}

async function transcribeGroq(audio, fileName) {
  const fd = new FormData();
  fd.append('file', audio, fileName);
  fd.append('model', 'whisper-large-v3'); // translation needs the full model
  fd.append('response_format', 'verbose_json');
  fd.append('temperature', '0');
  const res = await fetch(`${GROQ}/audio/translations`, {
    method: 'POST', headers: { Authorization: `Bearer ${process.env.GROQ_API_KEY}` }, body: fd,
  });
  if (!res.ok) throw new Error(`Transcription failed (${res.status}): ${(await res.text()).slice(0, 200)}`);
  return fromSegments(await res.json());
}

async function transcribeLocal(audio, fileName) {
  const path = join(tmpdir(), `call-${Date.now()}-${fileName.replace(/[^a-zA-Z0-9._-]/g, '_')}`);
  await writeFile(path, Buffer.from(await audio.arrayBuffer()));
  try {
    const py = process.env.PYTHON || 'python3';
    const { stdout } = await run(py, [join(here, 'transcribe.py'), path], { maxBuffer: 64 * 1024 * 1024, timeout: 50 * 60_000 });
    return fromSegments(JSON.parse(stdout));
  } finally {
    await rm(path, { force: true });
  }
}

function fromSegments(j) {
  const text = j.segments?.length ? j.segments.map((s) => `[${mmss(s.start)}] ${String(s.text).trim()}`).join('\n') : j.text;
  return { text, duration: j.duration ?? null };
}

export function buildPrompt(transcript, params, rules) {
  const system = [
    'You are AI EYE, a strict but fair quality auditor for SALES calls.',
    'Score the sales executive on each parameter using only what is in the transcript.',
    'Write everything in plain English. Never use Hindi or any other language, even if the call had it; translate quotes to English.',
    'For each parameter give: a score from 0 to its max_score (halves allowed), evidence as a short quote with its [m:ss] timestamp, and one specific coaching sentence.',
    'If the parameter never came up in the call, give a low score and say what was missing.',
    'The transcript has no speaker labels; work out who is the executive and who is the customer from context.',
    rules.length ? 'Rules taught by the company and the AI EYE team. They may be written in Hindi, Hinglish or English: understand what each one means and always apply it. A rule tagged [Parameter name] is about that parameter. If a rule conflicts with a parameter description, the rule wins:\n' + rules.map((r, i) => `${i + 1}. ${r}`).join('\n') : '',
    'Reply with JSON only, shaped exactly like: {"summary": "2 to 3 sentences", "outcome": "short phrase, e.g. Demo booked for Friday 4 pm", "scores": [{"parameter_id": "...", "score": 0, "evidence": "...", "comment": "..."}]}',
  ].filter(Boolean).join('\n\n');
  const user = `Scorecard parameters:\n${JSON.stringify(params, null, 1)}\n\nTranscript:\n${transcript.slice(0, 20000)}`;
  return { system, user };
}

export async function scoreCall(transcript, params, rules) {
  const { system, user } = buildPrompt(transcript, params, rules);
  const groq = useGroq();
  const base = groq ? GROQ : (process.env.LOCAL_LLM_URL || 'http://127.0.0.1:8080/v1');
  const model = groq ? (process.env.GROQ_SCORING_MODEL || 'openai/gpt-oss-120b') : 'local';
  const body = {
    model, temperature: 0.1, response_format: { type: 'json_object' },
    messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
    ...(model.startsWith('openai/gpt-oss') ? { reasoning_effort: 'low' } : {}),
  };
  const res = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(groq ? { Authorization: `Bearer ${process.env.GROQ_API_KEY}` } : {}) },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30 * 60_000),
    dispatcher: slow,
  });
  if (!res.ok) throw new Error(`Scoring failed (${res.status}): ${(await res.text()).slice(0, 200)}`);
  const j = await res.json();
  let content = j.choices[0].message.content || '';
  const m = content.match(/\{[\s\S]*\}/);
  return normalise(JSON.parse(m ? m[0] : content), params);
}

// Keeps only known parameters, clamps scores, fills any the model skipped.
export function normalise(raw, params) {
  const r = raw ?? {};
  const got = new Map((Array.isArray(r.scores) ? r.scores : []).map((s) => [String(s.parameter_id), s]));
  const scores = params.map((p) => {
    const s = got.get(p.id);
    const n = Number(s?.score);
    const score = Number.isFinite(n) ? Math.round(Math.max(0, Math.min(p.max_score, n)) * 2) / 2 : 0;
    return {
      parameter_id: p.id, score,
      evidence: String(s?.evidence ?? '').slice(0, 500),
      comment: s ? String(s.comment ?? '').slice(0, 500) : 'The AI did not return a score for this parameter.',
    };
  });
  return { summary: String(r.summary ?? '').slice(0, 1200), outcome: String(r.outcome ?? '').slice(0, 200), scores };
}
