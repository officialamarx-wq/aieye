import 'server-only';

// GROQ_BASE_URL lets tests (or another OpenAI-compatible provider) stand in for Groq.
const GROQ = process.env.GROQ_BASE_URL || 'https://api.groq.com/openai/v1';

function key() {
  const k = process.env.GROQ_API_KEY;
  if (!k) throw new Error('GROQ_API_KEY is not set on the server');
  return k;
}

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export async function transcribe(audio: Blob, fileName: string): Promise<{ text: string; duration: number | null }> {
  const translate = (process.env.TRANSCRIPT_MODE ?? 'translate') === 'translate';
  const fd = new FormData();
  fd.append('file', audio, fileName);
  // Translation needs the full whisper-large-v3 model; turbo cannot translate.
  fd.append('model', translate ? 'whisper-large-v3' : process.env.GROQ_TRANSCRIBE_MODEL || 'whisper-large-v3');
  fd.append('response_format', 'verbose_json');
  fd.append('temperature', '0');
  const res = await fetch(`${GROQ}/audio/${translate ? 'translations' : 'transcriptions'}`, {
    method: 'POST', headers: { Authorization: `Bearer ${key()}` }, body: fd,
  });
  if (!res.ok) throw new Error(`Transcription failed (${res.status}): ${(await res.text()).slice(0, 300)}`);
  const j = await res.json() as { text: string; duration?: number; segments?: { start: number; text: string }[] };
  const text = j.segments?.length
    ? j.segments.map((s) => `[${mmss(s.start)}] ${s.text.trim()}`).join('\n')
    : j.text;
  return { text, duration: j.duration ?? null };
}

export type Param = { id: string; name: string; description: string; max_score: number };
export type ScoreOut = { parameter_id: string; score: number; evidence: string; comment: string };
export type AuditOut = { summary: string; outcome: string; scores: ScoreOut[] };

export async function scoreCall(transcript: string, params: Param[], rules: string[]): Promise<AuditOut> {
  const system = [
    'You are AI EYE, a strict but fair quality auditor for SALES calls.',
    'Score the sales executive on each parameter using only what is in the transcript.',
    'Write everything in plain English. Never use Hindi or any other language, even if the call had it; translate quotes to English.',
    'For each parameter give: a score from 0 to its max_score (halves allowed), evidence as a short quote with its [m:ss] timestamp, and one specific coaching sentence.',
    'If the parameter never came up in the call, give a low score and say what was missing.',
    'The transcript has no speaker labels; work out who is the executive and who is the customer from context.',
    rules.length ? 'Company rules learned from past disputes. Always apply them:\n' + rules.map((r, i) => `${i + 1}. ${r}`).join('\n') : '',
    'Reply with JSON only, shaped exactly like: {"summary": "2 to 3 sentences", "outcome": "short phrase, e.g. Demo booked for Friday 4 pm", "scores": [{"parameter_id": "...", "score": 0, "evidence": "...", "comment": "..."}]}',
  ].filter(Boolean).join('\n\n');
  const user = `Scorecard parameters:\n${JSON.stringify(params, null, 1)}\n\nTranscript:\n${transcript.slice(0, 20000)}`;
  // Free Groq plan (Dec 2026): gpt-oss-120b is free; llama-3.3-70b no longer is.
  const model = process.env.GROQ_SCORING_MODEL || 'openai/gpt-oss-120b';
  const res = await fetch(`${GROQ}/chat/completions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      temperature: 0.1,
      // gpt-oss is a reasoning model; low effort keeps it inside the free 8K tokens/minute.
      ...(model.startsWith('openai/gpt-oss') ? { reasoning_effort: 'low' } : {}),
      response_format: { type: 'json_object' },
      messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
    }),
  });
  if (!res.ok) throw new Error(`Scoring failed (${res.status}): ${(await res.text()).slice(0, 300)}`);
  const j = await res.json() as { choices: { message: { content: string } }[] };
  return normalise(JSON.parse(j.choices[0].message.content), params);
}

// Keeps only known parameters, clamps scores, fills any the model skipped.
export function normalise(raw: unknown, params: Param[]): AuditOut {
  const r = (raw ?? {}) as Partial<AuditOut>;
  const got = new Map((Array.isArray(r.scores) ? r.scores : []).map((s) => [String(s.parameter_id), s]));
  const scores = params.map((p) => {
    const s = got.get(p.id);
    const n = Number(s?.score);
    const score = Number.isFinite(n) ? Math.round(Math.max(0, Math.min(p.max_score, n)) * 2) / 2 : 0;
    return {
      parameter_id: p.id,
      score,
      evidence: String(s?.evidence ?? '').slice(0, 500),
      comment: s ? String(s.comment ?? '').slice(0, 500) : 'The AI did not return a score for this parameter.',
    };
  });
  return { summary: String(r.summary ?? '').slice(0, 1200), outcome: String(r.outcome ?? '').slice(0, 200), scores };
}
