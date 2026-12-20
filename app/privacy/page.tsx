import { Header } from '@/components/Header';

export const metadata = { title: 'Privacy Policy · AI EYE' };

export default function Privacy() {
  return (
    <>
      <Header />
      <main className="band">
        <div className="wrap" style={{ maxWidth: 760 }}>
          <div className="card">
            <h2>Privacy Policy</h2>
            <p className="note">Last updated: 21 December 2026</p>

            <p>AI EYE scores sales calls for the companies that use it. This page explains what we collect, why, and what you can do about it.</p>

            <h3>What we collect</h3>
            <ul>
              <li><b>Your Google account basics</b>: your name, email address and profile picture, when you sign in with Google. We do not get your Google password.</li>
              <li><b>Call recordings</b> that your company uploads, plus the transcripts, scores and notes AI EYE makes from them.</li>
              <li><b>Role and company</b>: which company you belong to and whether you are a founder, admin or executive.</li>
            </ul>

            <h3>How we use it</h3>
            <ul>
              <li>To sign you in and show you only what your role allows.</li>
              <li>To transcribe and score calls against your company&apos;s scorecard.</li>
              <li>We do not sell your data, and we do not use it for advertising.</li>
            </ul>

            <h3>Where it is stored and who processes it</h3>
            <ul>
              <li>Data and recordings are stored in Supabase, with database rules so each company sees only its own data.</li>
              <li>Calls may be sent to Groq for transcription and scoring, only to produce the audit.</li>
              <li>Sign-in is handled by Google.</li>
            </ul>

            <h3>Keeping and deleting data</h3>
            <p>We keep data while your company uses AI EYE. You or your company admin can ask us to delete your account and data at any time by emailing us.</p>

            <h3>Contact</h3>
            <p>Questions or deletion requests: <a href="mailto:officialamarx@gmail.com">officialamarx@gmail.com</a></p>
          </div>
        </div>
      </main>
    </>
  );
}
