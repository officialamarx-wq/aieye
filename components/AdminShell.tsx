'use client';
import Link from 'next/link';
import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Gate } from './Gate';
import { Msg } from './ui';
import { sb } from '@/lib/sb';
import type { Profile } from '@/lib/useProfile';

export type AdminCtx = {
  profile: Profile; companyId: string; companyName: string; q: string;
  msg: string; setMsg: (m: string) => void;
};

const TABS = [
  ['', 'Calls'], ['team/', 'Team'], ['scorecard/', 'Scorecard and rules'], ['disputes/', 'Disputes'], ['integrations/', 'Integrations'],
] as const;

function Inner({ profile, tab, children }: { profile: Profile; tab: string; children: (c: AdminCtx) => React.ReactNode }) {
  const router = useRouter();
  const params = useSearchParams();
  // Admins always get their own company; founders choose one with ?company=<id>.
  const companyId = profile.role === 'founder' ? params.get('company') : profile.company_id;
  const [companyName, setCompanyName] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  useEffect(() => {
    if (!companyId) { router.replace('/founder/'); return; }
    sb().from('companies').select('name').eq('id', companyId).maybeSingle().then(({ data }) => {
      if (!data) router.replace(profile.role === 'founder' ? '/founder/' : '/pending/');
      else setCompanyName(data.name);
    });
  }, [companyId, profile.role, router]);
  if (!companyId || !companyName) return <main className="band"><div className="wrap"><p className="mute">Loading...</p></div></main>;
  const q = profile.role === 'founder' ? `?company=${companyId}` : '';
  return (
    <main className="band">
      <div className="wrap">
        {profile.role === 'founder' && <p className="note"><Link href="/founder/">Founder panel</Link> › viewing as company admin</p>}
        <h1 style={{ fontSize: 34 }}>{companyName}</h1>
        <div className="side" style={{ marginTop: 16 }}>
          <aside>
            {TABS.map(([path, label]) => (
              <Link key={path} href={`/admin/${path}${q}`} className={tab === path ? 'on' : ''}>{label}</Link>
            ))}
          </aside>
          <section>
            <Msg msg={msg} />
            {children({ profile, companyId, companyName, q, msg, setMsg })}
          </section>
        </div>
      </div>
    </main>
  );
}

export function AdminShell({ tab, children }: { tab: string; children: (c: AdminCtx) => React.ReactNode }) {
  return (
    <Gate roles={['founder', 'admin']}>
      {(p) => <Suspense fallback={null}><Inner profile={p} tab={tab}>{children}</Inner></Suspense>}
    </Gate>
  );
}
