'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { sb } from './sb';

export type Role = 'founder' | 'admin' | 'executive';
export type Profile = {
  id: string; email: string; full_name: string | null; role: Role;
  company_id: string | null; active: boolean;
};

export function homeFor(role: Role) {
  return role === 'founder' ? '/founder/' : role === 'admin' ? '/admin/' : '/me/';
}

// Loads the signed-in person's profile (claiming their invite on first sign-in).
// With `roles`, sends anyone else to the right page. The database enforces access
// either way; this only keeps people on screens they can use.
export function useProfile(roles?: Role[]) {
  const router = useRouter();
  const [state, setState] = useState<{ loading: boolean; profile: Profile | null; email?: string }>({ loading: true, profile: null });
  useEffect(() => {
    let off = false;
    (async () => {
      const { data: { session } } = await sb().auth.getSession();
      if (!session) {
        if (roles) { router.replace('/login/'); return; }
        if (!off) setState({ loading: false, profile: null });
        return;
      }
      const { data } = await sb().rpc('claim_invite');
      const p = (data && (data as Profile).id && (data as Profile).active ? data : null) as Profile | null;
      if (roles) {
        if (!p) { router.replace('/pending/'); return; }
        if (!roles.includes(p.role)) { router.replace(homeFor(p.role)); return; }
      }
      if (!off) setState({ loading: false, profile: p, email: session.user.email });
    })();
    return () => { off = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return state;
}
