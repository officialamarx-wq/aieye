'use client';
import { Header } from '@/components/Header';
import { useProfile } from '@/lib/useProfile';

export default function Pending() {
  const { email } = useProfile();
  return (
    <>
      <Header signedIn={!!email} />
      <main className="band">
        <div className="wrap" style={{ maxWidth: 560 }}>
          <div className="card">
            <h2>You are signed in, but not invited yet</h2>
            <p>Signed in as <b>{email}</b>. Ask your company admin to invite this exact email address, then sign in again.</p>
          </div>
        </div>
      </main>
    </>
  );
}
