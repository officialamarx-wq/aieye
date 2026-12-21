import Link from 'next/link';
import { Header } from '@/components/Header';

export const metadata = { title: 'Terms of Service · AI EYE' };

export default function Terms() {
  return (
    <>
      <Header />
      <main className="band">
        <div className="wrap" style={{ maxWidth: 760 }}>
          <div className="card">
            <h2>Terms of Service</h2>
            <p className="note">Effective date: 21 December 2026</p>

            <p>
              These terms apply when a company or person (&quot;you&quot;) uses AI EYE at aieye.thexwear.com and the AI EYE
              platform (the &quot;Services&quot;). By using the Services you agree to these terms and to our{' '}
              <Link href="/privacy/">Privacy Policy</Link>.
            </p>

            <h3>1. The Services</h3>
            <p>AI EYE transcribes and scores sales calls that your company uploads or connects, against the scorecard your company sets, and shows the results in the admin and executive panels. Features marked &quot;Coming soon&quot; are not yet available.</p>

            <h3>2. Free trial and free audit</h3>
            <p>We may offer a free trial, which is a free audit of 2 to 3 of your calls. Any other limits are agreed with you before it starts. We may end or change a free trial at any time. Nothing is charged unless you choose a paid plan.</p>

            <h3>3. Plans and payment</h3>
            <p>Paid plans are billed per executive, monthly or yearly, as shown on the <Link href="/pricing/">pricing page</Link> or agreed in writing. Prices exclude GST, which is added as required by law. We send a payment link before your plan starts. If a payment is not made, we may pause access until it is.</p>

            <h3>4. Your responsibilities</h3>
            <ul>
              <li>You upload only calls your company has the right to record and use, and you tell the people on those calls that calls may be recorded and reviewed, as required by law.</li>
              <li>You keep your logins safe and give access only to your own team.</li>
              <li>You do not use the Services for anything unlawful, or try to access another company&apos;s data.</li>
            </ul>

            <h3>5. Your data</h3>
            <p>Your calls, transcripts, scores and reports belong to your company. We use them only to provide the Services to you, as described in the Privacy Policy. You can ask us to delete your data at any time.</p>

            <h3>6. AI scores</h3>
            <p>Scores and coaching are produced by AI and can be wrong. They are meant to help your team review calls, not to replace human judgement. Executives can dispute a score and your admin decides. Please do not take decisions about an employee on AI scores alone.</p>

            <h3>7. Availability</h3>
            <p>We work to keep the Services running and accurate, but we do not promise they will always be available or free of errors.</p>

            <h3>8. Limitation of liability</h3>
            <p>To the extent the law allows, our total liability for any claim about the Services is limited to the amount you paid us for the Services in the three months before the claim.</p>

            <h3>9. Ending the Services</h3>
            <p>You can stop using the Services at any time. We may suspend an account that breaks these terms. When an account ends, we delete its data as described in the Privacy Policy.</p>

            <h3>10. Changes</h3>
            <p>We may update these terms. We will post the new version on this page with a new effective date.</p>

            <h3>11. Law</h3>
            <p>These terms are governed by the laws of India.</p>

            <h3>12. Contact</h3>
            <p>
              Amarjeet Singh, Founder, AI EYE: <a href="mailto:officialamarx@gmail.com">officialamarx@gmail.com</a> or WhatsApp{' '}
              <a href="https://wa.me/919116225242">+91 91162 25242</a>.
            </p>
          </div>
        </div>
      </main>
    </>
  );
}
