'use client';
import Link from 'next/link';
import { Header } from '@/components/Header';
import { useProfile } from '@/lib/useProfile';

const STATS = [
  ['100%', 'of calls audited, not a 2% sample'],
  ['2 panels', 'company admin and executive, each sees only what it should'],
  ['Minutes', 'from upload to a scored call with proof'],
  ['Free', 'audit of 2–3 of your own calls before you pay'],
];
const FEATURES = [
  ['Proof for every score', 'Each score quotes the exact moment in the call, with its timestamp.'],
  ['Your scorecard', 'Change parameters and their weight in minutes.'],
  ['Disputes that teach the AI', 'Accepted disputes become rules the AI follows on every future call.'],
  ['Coaching, not just marks', 'One clear fix per parameter with what to do better.'],
  ['English reports', 'Calls in Hindi, English and Punjabi are reported in plain English.'],
  ['Private by design', 'Executives can only open their own recordings. Companies never see each other.'],
];
const LOGOS = ['LeadSquared', 'Exotel'];
const VIA_LSQ = ['Ozonetel', 'Knowlarity', 'Tata Smartflo'];
const SOON = ['Salesforce', 'Zoho CRM', 'HubSpot', 'Slack', 'WhatsApp', 'REST API'];
const SAMPLE: [string, number][] = [['Need discovery', 9], ['Objection handling', 8], ['Urgency and offer', 5], ['Closing attempt', 9]];

export default function Home() {
  const { profile, email } = useProfile();
  return (
    <>
      <Header profile={profile} signedIn={!!email} />
      <main>
        <section className="hero band">
          <div className="wrap g2">
            <div>
              <h1>See every sales call.<br />Coach every rep.<br />Close more deals.</h1>
              <p style={{ fontSize: 18, maxWidth: '52ch' }}>
                AI EYE listens to your sales calls, scores each one on your own scorecard with proof from the call,
                and shows every executive exactly what to fix.
              </p>
              <div className="btns">
                <Link className="btn p" href="/book/">Start free trial</Link>
                <Link className="btn" href="/pricing/" style={{ borderColor: 'var(--bg)', color: 'var(--bg)' }}>See pricing</Link>
                <Link className="btn" href={profile ? '/app/' : '/login/'} style={{ borderColor: 'var(--bg)', color: 'var(--bg)' }}>{profile ? 'Open my panel' : 'Log in'}</Link>
              </div>
              <p className="note" style={{ marginTop: 12, color: 'inherit', opacity: 0.8 }}>Works on calls in Hindi, English and Punjabi. Reports are always in English.</p>
            </div>
            <div className="card" style={{ color: 'var(--ink)' }}>
              <div className="rtop">
                <div className="ring" style={{ ['--p' as string]: 82 }}><div><b>82</b><small>of 100</small></div></div>
                <div><b style={{ fontSize: 18 }}>Priya K. · Demo call · 2:40</b><br /><span className="pill warn">Demo</span> <span className="pill ok">Compliance passed</span> <span className="pill">Won</span>
                  <p className="ev" style={{ marginTop: 6 }}>Strong discovery and value-based close.</p></div>
              </div>
              {SAMPLE.map(([n, v]) => (
                <div key={n} className="par"><div className="h"><span>{n}</span><span>{v}/10</span></div>
                  <div className="bar"><i className={v < 5 ? 'lo' : v >= 8 ? 'hi' : ''} style={{ width: `${v * 10}%` }} /></div></div>
              ))}
              <div className="fix"><b>Next time</b>“The setup offer is valid until Friday.”</div>
              <p className="note">Sample report with demo data, not a real customer call.</p>
            </div>
          </div>
        </section>
        <section className="band" style={{ background: 'var(--sea)' }}>
          <div className="wrap g4">
            {STATS.map(([b, t]) => <div key={b} className="kpi"><b>{b}</b><span style={{ color: 'var(--ink)' }}>{t}</span></div>)}
          </div>
        </section>
        <section className="band">
          <div className="wrap">
            <h2>Two panels, one source of truth</h2>
            <div className="g2" style={{ marginTop: 14 }}>
              <div className="card"><h3>Company admin panel</h3><p className="mute">For owners, sales heads and QA. Your company only: all executives, calls, recordings, scorecard and disputes.</p></div>
              <div className="card"><h3>Executive panel</h3><p className="mute">For each sales executive. Your own calls only, with the recording, your coaching and a dispute button.</p></div>
            </div>
          </div>
        </section>
        <section className="band" style={{ background: 'var(--sea)' }}>
          <div className="wrap">
            <h2>Disputes make the AI smarter</h2>
            <div className="steps" style={{ marginTop: 14 }}>
              <div><b>Executive disputes</b>“I did ask for the order at 3:41.” The executive flags any score with a reason.</div>
              <div><b>Admin reviews</b>The admin listens to the moment and accepts or rejects.</div>
              <div><b>AI learns the rule</b>Accepted disputes become scoring rules, so the AI judges the next call the same way.</div>
            </div>
          </div>
        </section>
        <section className="band">
          <div className="wrap">
            <h2>Built for selling, not support</h2>
            <div className="g3" style={{ marginTop: 16 }}>
              {FEATURES.map(([h, t]) => <div key={h} className="card"><h3>{h}</h3><p className="mute" style={{ margin: 0 }}>{t}</p></div>)}
            </div>
          </div>
        </section>
        <section className="band" style={{ background: 'var(--sea)' }}>
          <div className="wrap">
            <h2>Plugs into the tools your team already uses</h2>
            <div className="logos" style={{ marginTop: 14 }}>{LOGOS.map((l) => <span key={l}>{l} <small className="tag live">Live</small></span>)}{VIA_LSQ.map((l) => <span key={l}>{l} <small className="tag">via LeadSquared</small></span>)}{SOON.map((l) => <span key={l} className="soon">{l} <small className="tag">Coming soon</small></span>)}</div>
            <p style={{ marginTop: 12 }}><Link href="/setup/">See the LeadSquared setup guide</Link></p>
          </div>
        </section>
        <section className="band">
          <div className="wrap g2 founder">
            <div>
              <h2>Built by someone who lives on sales calls</h2>
              <p>AI EYE is built by <b>Amarjeet Singh</b>, who has spent years on the phone in customer service, lead generation and sales counselling.</p>
              <p className="mute">A QA team can listen to only a few calls a day, so most executives never hear what went wrong on the rest. AI EYE was built to fix that: every call checked, every score backed by the exact moment in the call, and one clear fix for the next call.</p>
            </div>
            <div className="card">
              <span className="pill">Founder</span>
              <h3 style={{ marginTop: 10 }}>Amarjeet Singh</h3>
              <p className="mute">Founder, AI EYE · Noida, India</p>
              <div className="btns">
                <a className="btn p" href="https://wa.me/919116225442" target="_blank" rel="noopener">WhatsApp +91 91162 25442</a>
                <a className="btn" href="mailto:officialamarx@gmail.com">Email us</a>
              </div>
            </div>
          </div>
        </section>
      <section className="band" style={{ background: 'var(--sea)' }}><div className="wrap"><h2>Our Products</h2><div className="g2"><div className="card"><h3>AI EYE — Call Audit</h3><p className="mute">AI audits for every sales call. Every call scored on your own scorecard, with proof from the call and one clear fix for each executive.</p><Link className="btn p" href="/pricing/">Explore AI EYE</Link></div><div className="card"><h3>XChat CRM — WhatsApp CRM</h3><p className="mute">WhatsApp bulk messaging on the official WhatsApp Business API, with a shared team inbox, contacts, automations and a sales pipeline. Plans from ₹999/month.</p><a className="btn p" href="https://crm.thexwear.com">Explore XChat CRM</a></div></div></div></section></main>
    </>
  );
}
