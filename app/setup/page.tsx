import Link from 'next/link';
import { PublicPage } from '@/lib/PublicPage';

export default function Setup() {
  return (
    <PublicPage>
      <section className="band"><div className="wrap" style={{ maxWidth: 900 }}>
        <h2>Connect LeadSquared to AI EYE</h2>
        <p className="mute">Once connected, recorded calls in LeadSquared are audited automatically. You need LeadSquared admin access. Our team does the connection with you on a short setup call.</p>
        <ol className="guide">
          <li><b>Make sure calls are recorded in LeadSquared.</b>Your telephony connector (Exotel, Ozonetel, Knowlarity, Tata Smartflo or another) must be set up in LeadSquared with call recording on, so each phone call activity carries a recording link.</li>
          <li><b>Create an API user (recommended).</b>Add a separate LeadSquared user such as “AI EYE Integration”, so you can switch access off without touching a real person’s login.</li>
          <li><b>Copy your API keys.</b>As that user, open My Profile → Settings → API and Webhooks. Note the API host, access key and secret key.</li>
          <li><b>Find your call activity codes.</b>Open Settings → Customizations → Activities and Scores and note the event codes of your inbound and outbound phone call activities.</li>
          <li><b>Connect on the setup call.</b>Enter the keys yourself on the call; we never ask for them by email or chat.</li>
          <li><b>Match executives.</b>AI EYE matches each LeadSquared user to an executive by email, so every executive sees only their own calls.</li>
          <li><b>Check it works.</b>Make one test call of at least 30 seconds and watch it appear, scored, in your admin panel.</li>
        </ol>
        <p className="note">Not on LeadSquared? You can start today by uploading recordings in the admin panel.</p>
        <div className="btns"><Link className="btn p" href="/pricing/">Buy AI EYE</Link><Link className="btn" href="/book/">Book a setup call</Link></div>
      </div></section>
    </PublicPage>
  );
}
