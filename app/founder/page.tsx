import { Header } from '@/components/Header';
import { Msg, CallsTable, CALL_SELECT, type CallRow } from '@/components/ui';
import { DisputeList, DISPUTE_SELECT, type DisputeRow } from '@/components/DisputeList';
import { requireRole } from '@/lib/auth';
import { supabaseServer } from '@/lib/supabase/server';
import { createCompany } from '@/app/actions';

export default async function Founder({ searchParams }: { searchParams: Promise<{ msg?: string }> }) {
  const { msg } = await searchParams;
  const profile = await requireRole('founder');
  const sb = await supabaseServer();
  const [{ data: companies }, { data: calls }, { data: disputes }, { data: people }, { data: founders }] = await Promise.all([
    sb.from('companies').select('id, name, plan, created_at').order('created_at', { ascending: false }),
    sb.from('calls').select(CALL_SELECT + ', company_id').order('created_at', { ascending: false }).limit(500),
    sb.from('disputes').select(DISPUTE_SELECT).eq('status', 'open').order('created_at', { ascending: false }).limit(50),
    sb.from('profiles').select('company_id, role').eq('active', true),
    sb.from('profiles').select('id, full_name, email').eq('role', 'founder'),
  ]);
  const rows = (calls ?? []) as unknown as (CallRow & { company_id: string })[];
  const scored = rows.filter((c) => c.overall_score != null);
  const avg = scored.length ? Math.round(scored.reduce((a, c) => a + Number(c.overall_score), 0) / scored.length) : null;
  const stat = (cid: string) => {
    const cc = rows.filter((c) => c.company_id === cid);
    const s = cc.filter((c) => c.overall_score != null);
    return {
      calls: cc.length,
      avg: s.length ? Math.round(s.reduce((a, c) => a + Number(c.overall_score), 0) / s.length) : null,
      execs: (people ?? []).filter((p) => p.company_id === cid && p.role === 'executive').length,
    };
  };
  return (
    <>
      <Header profile={profile} />
      <main className="band">
        <div className="wrap">
          <h1 style={{ fontSize: 34 }}>Founder panel</h1>
          <p className="mute">Every customer company. Only founders can see this page.</p>
          <Msg msg={msg} />
          <div className="g4" style={{ margin: '16px 0' }}>
            <div className="card kpi"><b>{companies?.length ?? 0}</b><span>Companies</span></div>
            <div className="card kpi"><b>{rows.length}</b><span>Calls (latest 500)</span></div>
            <div className="card kpi"><b>{avg ?? '–'}</b><span>Average score</span></div>
            <div className="card kpi"><b>{disputes?.length ?? 0}</b><span>Open disputes</span></div>
          </div>
          <div className="g2">
            <form className="card" action={createCompany}>
              <h3>Add a customer company</h3>
              <label htmlFor="name">Company name</label><input id="name" name="name" required />
              <div className="row">
                <div><label htmlFor="admin_name">Admin name</label><input id="admin_name" name="admin_name" /></div>
                <div><label htmlFor="admin_email">Admin email (Google)</label><input id="admin_email" name="admin_email" type="email" required /></div>
              </div>
              <div className="btns"><button className="btn p" type="submit">Create company</button></div>
            </form>
            <div className="card">
              <h3>Founders</h3>
              <ul>{(founders ?? []).map((f) => <li key={f.id}>{f.full_name || f.email} <span className="mute">{f.email}</span></li>)}</ul>
              <p className="note">Founders see every company, so new founders are added only from the database (see the setup guide), not with a button.</p>
            </div>
          </div>
          <div className="card" style={{ marginTop: 16 }}>
            <h3>Companies</h3>
            <div className="scroll"><table>
              <thead><tr><th>Company</th><th>Plan</th><th>Executives</th><th>Calls</th><th>Avg score</th><th></th></tr></thead>
              <tbody>
                {(companies ?? []).map((c) => { const s = stat(c.id); return (
                  <tr key={c.id}><td><b>{c.name}</b></td><td>{c.plan}</td><td>{s.execs}</td><td>{s.calls}</td><td>{s.avg ?? '–'}</td>
                    <td><a className="btn s" href={`/admin?company=${c.id}`}>Open as admin</a></td></tr>
                ); })}
              </tbody>
            </table></div>
          </div>
          <div className="card" style={{ marginTop: 16 }}>
            <h3>Open disputes, all companies</h3>
            <DisputeList rows={(disputes ?? []) as unknown as DisputeRow[]} back="/founder" canResolve showCompany />
          </div>
          <div className="card" style={{ marginTop: 16 }}>
            <h3>Latest calls, all companies</h3>
            <CallsTable calls={rows.slice(0, 50)} showCompany />
          </div>
        </div>
      </main>
    </>
  );
}
