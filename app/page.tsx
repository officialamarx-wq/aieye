'use client';
import Link from 'next/link';
import { Header } from '@/components/Header';
import { useProfile } from '@/lib/useProfile';

export default function Home() {
  const { profile, email } = useProfile();
  return (
    <>
      <Header profile={profile} signedIn={!!email} />
      <main>
        <section className="hero band">
          <div className="wrap">
            <h1>See every sales call.<br />Coach every rep.<br />Close more deals.</h1>
            <p style={{ fontSize: 18, maxWidth: '52ch' }}>
              AI EYE listens to your sales calls, scores each one on your own scorecard with proof from the call,
              and shows every executive exactly what to fix.
            </p>
            <div className="btns">
              <Link className="btn p" href={profile ? '/app/' : '/login/'}>{profile ? 'Open my panel' : 'Sign in with Google'}</Link>
            </div>
          </div>
        </section>
        <section className="band">
          <div className="wrap g3">
            <div className="card"><h3>Founder panel</h3><p className="mute">For the AI EYE team. Every customer company, every call and every dispute in one place.</p></div>
            <div className="card"><h3>Company admin panel</h3><p className="mute">For owners, sales heads and QA. Your company only: all executives, calls, recordings, scorecard and disputes.</p></div>
            <div className="card"><h3>Executive panel</h3><p className="mute">For each sales executive. Your own calls only, with the recording, your coaching and a dispute button.</p></div>
          </div>
        </section>
        <section className="band" style={{ background: 'var(--sea)' }}>
          <div className="wrap">
            <h2>Disputes make the AI smarter</h2>
            <div className="steps" style={{ marginTop: 14 }}>
              <div><b>Executive disputes</b>The executive flags any score with a reason.</div>
              <div><b>Admin reviews</b>The admin listens to the moment and accepts or rejects.</div>
              <div><b>AI learns the rule</b>Accepted disputes become scoring rules for every future call.</div>
            </div>
          </div>
        </section>
      </main>
    </>
  );
}
