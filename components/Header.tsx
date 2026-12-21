'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Logo } from './Logo';
import { sb } from '@/lib/sb';
import type { Profile } from '@/lib/useProfile';

const ROLE_LABEL = { founder: 'AI EYE team', admin: 'Company admin', executive: 'Executive' } as const;

export function Header({ profile, signedIn }: { profile?: Profile | null; signedIn?: boolean }) {
  const router = useRouter();
  async function signOut() {
    await sb().auth.signOut();
    router.replace('/');
  }
  return (
    <header className="top">
      <div className="wrap">
        <Logo />
        <nav>
          <Link href="/pricing/">Pricing</Link>
          <Link href="/setup/">LeadSquared setup</Link>
          <Link href="/book/">Free trial</Link>
          {profile && (
            <>
              {profile.role === 'founder' && <Link href="/founder/">AI EYE team panel</Link>}
              {profile.role === 'admin' && <Link href="/admin/">Admin panel</Link>}
              {profile.role === 'executive' && <Link href="/me/">My calls</Link>}
              <span className="chip">{profile.full_name || profile.email} · {ROLE_LABEL[profile.role]}</span>
            </>
          )}
          {profile || signedIn
            ? <button className="btn s" type="button" onClick={signOut}>Sign out</button>
            : <Link className="btn s p" href="/login/">Log in</Link>}
        </nav>
      </div>
    </header>
  );
}
