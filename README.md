# AI EYE

AI audits for sales calls. Runs on **GitHub + Supabase** only, all on free plans:

- **Cloudflare Pages** serves the website (a static Next.js export), built from `main` with `npm run build` into `out/`.
- **Supabase** handles Google login, the database and the private recordings bucket.
- **GitHub Actions** (`.github/workflows/score-calls.yml`) transcribes and scores uploaded calls every 30 minutes. It uses Groq if the `GROQ_API_KEY` secret is set (fast, best quality); otherwise free open-source models (faster-whisper + Qwen 2.5 7B) run inside the Actions machine.

## Panels and access
- **Founder**: every company, every call, every dispute. Added only by SQL (`supabase/seed-founder.sql`).
- **Company admin**: own company only. Uploads calls, invites executives, edits the scorecard, resolves disputes.
- **Executive**: own calls only. Listens, reads coaching, disputes a score.

Access is enforced inside the database with row level security (`supabase/migrations/`), so the public website code holds no secrets. Recordings play through short-lived signed links.

## Tests
- `tests/rls-test.sh`: 54 access-control checks.
- `tests/e2e.mjs`: 45 browser checks against a local Supabase stack, with `tests/mock-groq.mjs` standing in for Groq.

Setup: see [SETUP.md](SETUP.md).
