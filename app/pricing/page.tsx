'use client';
import Link from 'next/link';
import { useState } from 'react';
import { PublicPage } from '@/lib/PublicPage';

const PLANS: [string, number, string, string[]][] = [
  ['Starter', 1500, 'Up to 10 executives', ['Your own scorecard', 'Admin and executive panels', 'Upload calls from your panel']],
  ['Team', 2500, 'Recommended', ['Everything in Starter', 'LeadSquared and dialer sync', 'Disputes that train the AI', 'Coaching dashboard']],
  ['Enterprise', 0, 'For 100+ executives', ['Custom scorecards per campaign', 'Single sign-on', 'Calibration with your QA team']],
];
const inr = (n: number) => '₹' + n.toLocaleString('en-IN');

export default function Pricing() {
  const [yearly, setYearly] = useState(false);
  return (
    <PublicPage>
      <section className="band"><div className="wrap">
        <h2>Pricing</h2>
        <p className="mute">Pay per executive. Every plan audits all your calls. Prices exclude 18% GST.</p>
        <div className="fix" style={{ marginBottom: 14 }}><b>Free trial: 2–3 calls audited free</b>Send us 2–3 of your own sales calls and see the full reports before you pay. <Link href="/book/">Book your free trial</Link> or <a href="https://wa.me/919116225242" target="_blank" rel="noopener">message us on WhatsApp</a>.</div>
        <div className="btns" role="group" aria-label="Billing" style={{ marginBottom: 14 }}>
          <button className={`btn tog ${!yearly ? 'on' : ''}`} type="button" aria-pressed={!yearly} onClick={() => setYearly(false)}>Monthly</button>
          <button className={`btn tog ${yearly ? 'on' : ''}`} type="button" aria-pressed={yearly} onClick={() => setYearly(true)}>Yearly (2 months free)</button>
        </div>
        <div className="g3 price">
          {PLANS.map(([name, price, tag, items], i) => (
            <div key={name} className={`card ${i === 1 ? 'hl' : ''}`}>
              <span className={`pill ${i === 1 ? 'ok' : ''}`}>{tag}</span>
              <h3 style={{ marginTop: 8 }}>{name}</h3>
              <b className="v">{price ? inr(yearly ? price * 10 : price) : 'Custom'}</b>
              <span className="mute">{price ? (yearly ? 'per executive / year' : 'per executive / month') : 'talk to us'}</span>
              <ul>{items.map((x) => <li key={x}>{x}</li>)}</ul>
              <Link className={`btn ${i === 1 ? 'p' : ''}`} href={`/book/?plan=${name}${yearly ? '&billing=yearly' : ''}`}>{price ? `Start with ${name}` : 'Contact sales'}</Link>
            </div>
          ))}
        </div>
        <p className="note" style={{ marginTop: 14 }}>We set up your account with you on a short call, then send a payment link (UPI, cards, net banking). Not ready yet? <Link href="/book/">Book a free audit of 2–3 calls</Link>.</p>
      </div></section>
    </PublicPage>
  );
}
