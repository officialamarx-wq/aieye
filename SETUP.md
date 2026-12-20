# AI EYE setup (free tier)

Hosting: **Netlify free plan** (allows commercial use, no card needed). The app also runs on Vercel, Hostinger (Node.js hosting) or AWS without code changes.

Never paste secret keys into chat, code or GitHub. Secret keys go only into Netlify's Environment variables screen.

## 1. Supabase (database, login, recordings)
1. supabase.com > New project > name `ai-eye`, region **Mumbai (ap-south-1)**. Save the database password somewhere safe.
2. **SQL Editor > New query**: paste all of `supabase/migrations/0001_init.sql` > **Run**.
3. New query: paste `supabase/seed-founder.sql`, put your Google email in it > **Run**.
4. **Project Settings > API**: note the Project URL, the **anon / publishable** key (public) and the **service_role / secret** key (secret).

## 2. Google sign-in
1. console.cloud.google.com > create a project called `AI EYE`.
2. **Google Auth Platform > Branding**: app name `AI EYE`, your support email. **Audience**: External, then **Publish app**.
3. **Clients > Create client > Web application**.
   - Authorized redirect URI: `https://<your-project-ref>.supabase.co/auth/v1/callback`
4. Copy the Client ID and Client secret.
5. Supabase > **Authentication > Sign In / Providers > Google**: turn on, paste both, save.
6. Supabase > **Authentication > URL Configuration**:
   - Site URL: your live address (the `.netlify.app` address first, your domain later).
   - Redirect URLs: add `https://<your-app>.netlify.app/**` and later `https://<your-domain>/**`.

## 3. Groq (transcription and scoring, free tier)
console.groq.com > API Keys > Create. Copy it straight into Netlify (next step).

## 4. Netlify (hosting)
1. netlify.com > sign up with GitHub > Add new project > Import an existing project > GitHub > `ai-eye`.
2. Before deploying, open **Environment variables** and add:
   - `NEXT_PUBLIC_SUPABASE_URL` = Project URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = anon / publishable key
   - `SUPABASE_SERVICE_ROLE_KEY` = service_role / secret key
   - `GROQ_API_KEY` = Groq key
3. Deploy. Open the `.netlify.app` address and sign in with your founder Google account.

## 5. Domain
Netlify > Project > Domain management > Add a domain, then follow the DNS records it shows (free HTTPS included). Then add the domain to Supabase URL Configuration (step 2.6).

## Free-tier limits to watch
- Supabase free: 500 MB database, 1 GB recordings, project pauses after 7 days with no activity.
- Groq free: transcription up to 2 hours of audio a day (100 files), scoring up to 100 calls a day; files up to 25 MB. Very long calls are scored on their first ~20,000 characters of transcript.
- Netlify free: 300 credits a month. If they run out, the site pauses until next month, so watch the usage emails.
- Each call is processed as two short requests (transcribe, then score) to fit Netlify's short function time limit.
