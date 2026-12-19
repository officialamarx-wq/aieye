# AI EYE setup (free tier)

Never paste secret keys into chat, code or GitHub. Secret keys go only into Vercel's Environment Variables screen.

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
   - Site URL: your live address (Vercel address first, your domain later).
   - Redirect URLs: add `https://<your-app>.vercel.app/**` and later `https://<your-domain>/**`.

## 3. Groq (transcription and scoring, free tier)
console.groq.com > API Keys > Create. Copy it straight into Vercel (next step).

## 4. Vercel (hosting)
1. vercel.com > Add New > Project > import the `ai-eye` GitHub repo.
2. Environment Variables:
   - `NEXT_PUBLIC_SUPABASE_URL` = Project URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = anon / publishable key
   - `SUPABASE_SERVICE_ROLE_KEY` = service_role / secret key
   - `GROQ_API_KEY` = Groq key
3. Deploy. Open the address, sign in with your founder Google account.

## 5. Domain
Vercel > Project > Settings > Domains > add your domain and follow the DNS records it shows. Then add the domain to Supabase URL Configuration (step 2.6).

## Free-tier limits to watch
- Supabase free: 500 MB database, 1 GB recordings, project pauses after 7 days with no activity.
- Groq free: rate limited (roughly a few hours of audio per day); files up to 25 MB.
- Vercel Hobby is for non-commercial use. Upgrade or move before charging customers.
