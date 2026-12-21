# AI EYE setup: GitHub + Supabase (free)

Secret keys go only into GitHub's **Secrets** screen, never into code, chat or files.
The repo is **private**. The website is hosted on Cloudflare Pages (free, builds from `main`). Calls are scored by GitHub Actions every 30 minutes, which fits the free private-repo minutes (2,000/month); watch usage under Settings > Billing if call volume grows.

## 1. Supabase (login, database, recordings)
1. supabase.com > Continue with GitHub > New project > name `ai-eye`, region **Mumbai**. Save the database password somewhere safe.
2. **SQL Editor > New query**: paste `supabase/migrations/0001_init.sql` > **Run**. Then the same for `0002_worker_queue.sql`, `0003_grants.sql`, `0004_integrations.sql`, `0005_revoke_truncate.sql`, `0006_leads.sql` and `0007_teach_ai.sql`.
3. New query: paste `supabase/seed-founder.sql` with your Google email > **Run**.
4. **Project Settings > API**: note the **Project URL**, the **anon / publishable** key (public) and the **service_role / secret** key (secret).

## 2. GitHub repo settings
In the repo: **Settings > Secrets and variables > Actions**.
- **Variables** tab: `SUPABASE_URL` = Project URL, `SUPABASE_ANON_KEY` = anon key.
- **Secrets** tab: `SUPABASE_SERVICE_ROLE_KEY` = service_role key. Optional: `GROQ_API_KEY` (free key from console.groq.com) for faster, better audits.

Then **Settings > Pages > Build and deployment > Source: GitHub Actions**.
Then **Actions** tab > **Deploy site** > **Run workflow**. The site appears at `https://<your-github-name>.github.io/<repo>/`.

## 3. Google sign-in
1. console.cloud.google.com > new project `AI EYE`.
2. **Google Auth Platform > Branding**: app name, support email. **Audience**: External, then **Publish app**.
3. **Clients > Create client > Web application**. Authorized redirect URI: `https://<your-project-ref>.supabase.co/auth/v1/callback`
4. Supabase > **Authentication > Sign In / Providers > Google**: turn on, paste Client ID and secret.
5. Supabase > **Authentication > URL Configuration**: Site URL = your site address; Redirect URLs: add `https://<your-github-name>.github.io/<repo>/**` (and later `https://<your-domain>/**`).

## 4. Domain (later)
Settings > Pages > Custom domain, add the DNS records GitHub shows, then add repository variable `CUSTOM_DOMAIN` = your domain and re-run **Deploy site**. Add the domain to Supabase URL Configuration.

## Integrations (automatic call import)

Admin panel > Integrations. Connect LeadSquared (works for any dialer that sends recordings into LeadSquared) or Exotel by pasting the company's API keys. Every 30 minutes the Score calls workflow imports new recorded calls, then scores them. Keys are saved in a table no signed-in user can read; only the worker reads them.

## How scoring runs
Upload a call in the admin panel. The **Score calls** workflow checks every 30 minutes (GitHub sometimes runs it a few minutes late) and scores waiting calls. With Groq: about 1 minute per call. Without Groq: roughly 5 to 10 minutes per call. You can also run it now from Actions > Score calls > Run workflow.

## Free limits to watch
- Supabase free: 500 MB database, 1 GB recordings; the project pauses after 7 days without use.
- Groq free (optional): 100 transcriptions and about 2 hours of audio a day; 100 scorings a day.
- GitHub turns off scheduled workflows after 60 days with no commits; re-enable it in the Actions tab if that happens.
