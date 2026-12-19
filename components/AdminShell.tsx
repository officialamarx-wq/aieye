import { redirect } from 'next/navigation';
import { Header } from './Header';
import { Msg } from './ui';
import { requireRole, companyFor, type Profile } from '@/lib/auth';
import { supabaseServer } from '@/lib/supabase/server';

export type AdminCtx = { profile: Profile; companyId: string; companyName: string; q: string };

// Loads the company an admin page is about. Admins get their own company;
// founders pass ?company=<id>.
export async function adminContext(sp: { company?: string }): Promise<AdminCtx> {
  const profile = await requireRole('founder', 'admin');
  const companyId = companyFor(profile, sp.company);
  if (!companyId) redirect('/founder');
  const sb = await supabaseServer();
  const { data } = await sb.from('companies').select('name').eq('id', companyId).single();
  if (!data) redirect(profile.role === 'founder' ? '/founder' : '/pending');
  const q = profile.role === 'founder' ? `?company=${companyId}` : '';
  return { profile, companyId, companyName: data.name, q };
}

const TABS = [
  ['', 'Calls'], ['/team', 'Team'], ['/scorecard', 'Scorecard and rules'], ['/disputes', 'Disputes'],
] as const;

export function AdminShell({ ctx, tab, msg, children }: { ctx: AdminCtx; tab: string; msg?: string; children: React.ReactNode }) {
  return (
    <>
      <Header profile={ctx.profile} />
      <main className="band">
        <div className="wrap">
          {ctx.profile.role === 'founder' && <p className="note"><a href="/founder">Founder panel</a> › viewing as company admin</p>}
          <h1 style={{ fontSize: 34 }}>{ctx.companyName}</h1>
          <div className="side" style={{ marginTop: 16 }}>
            <aside>
              {TABS.map(([path, label]) => (
                <a key={path} href={`/admin${path}${ctx.q}`} className={tab === path ? 'on' : ''}>{label}</a>
              ))}
            </aside>
            <section>
              <Msg msg={msg} />
              {children}
            </section>
          </div>
        </div>
      </main>
    </>
  );
}
