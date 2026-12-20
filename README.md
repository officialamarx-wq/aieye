# AI EYE

AI audits for sales calls. Next.js app on Netlify (free plan, commercial use allowed; also runs on Vercel, Hostinger or AWS), Supabase for Google login, database and recording storage, Groq for transcription (Whisper) and scoring.

## Panels and access
- **Founder**: every company, every call, every dispute. Added only by SQL (`supabase/seed-founder.sql`).
- **Company admin**: own company only. Uploads calls, invites executives, edits the scorecard, resolves disputes.
- **Executive**: own calls only. Listens, reads coaching, disputes a score.

Access is enforced inside the database with row level security (`supabase/migrations/0001_init.sql`), not just in the UI. Recordings sit in a private bucket and play through short-lived signed links.

## How a call is scored
1. Admin uploads audio. It goes straight from the browser to Supabase Storage.
2. `/api/calls/[id]/process` sends it to Groq Whisper (translated to English by default), then asks a Groq model (openai/gpt-oss-120b, free tier) to score it on the company scorecard, including every active rule learned from accepted disputes.
3. Scores, proof quotes and coaching are saved; the executive sees them right away.

## Setup
See [SETUP.md](SETUP.md).

## Tests
- `tests/rls-test.sh`: 54 access-control checks against a plain Postgres with Supabase stubs.
- `tests/e2e.mjs`: 42 browser checks against a local Supabase stack, with `tests/mock-groq.mjs` standing in for Groq.
