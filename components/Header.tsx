import { Logo } from './Logo';
import type { Profile } from '@/lib/auth';

const ROLE_LABEL = { founder: 'Founder', admin: 'Company admin', executive: 'Executive' } as const;

export function Header({ profile }: { profile?: Profile | null }) {
  return (
    <header className="top">
      <div className="wrap">
        <Logo />
        <nav>
          {profile ? (
            <>
              {profile.role === 'founder' && <a href="/founder">Founder panel</a>}
              {profile.role === 'admin' && <a href="/admin">Admin panel</a>}
              {profile.role === 'executive' && <a href="/me">My calls</a>}
              <span className="chip">{profile.full_name || profile.email} · {ROLE_LABEL[profile.role]}</span>
              <form action="/auth/signout" method="post">
                <button className="btn s" type="submit">Sign out</button>
              </form>
            </>
          ) : (
            <a className="btn s" href="/login">Sign in</a>
          )}
        </nav>
      </div>
    </header>
  );
}
