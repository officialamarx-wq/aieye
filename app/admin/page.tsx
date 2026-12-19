import { AdminShell, adminContext } from '@/components/AdminShell';
import { CallsTable, CALL_SELECT, type CallRow } from '@/components/ui';
import { Upload } from '@/components/Upload';
import { AutoRefresh } from '@/components/AutoRefresh';
import { supabaseServer } from '@/lib/supabase/server';

export default async function AdminCalls({ searchParams }: { searchParams: Promise<{ company?: string; msg?: string; exec?: string }> }) {
  const sp = await searchParams;
  const ctx = await adminContext(sp);
  const sb = await supabaseServer();
  let query = sb.from('calls').select(CALL_SELECT).eq('company_id', ctx.companyId).order('created_at', { ascending: false }).limit(200);
  if (sp.exec) query = query.eq('executive_id', sp.exec);
  const [{ data: calls }, { data: team }, { count: openDisputes }] = await Promise.all([
    query,
    sb.from('profiles').select('id, full_name, email, role').eq('company_id', ctx.companyId).eq('active', true).order('full_name'),
    sb.from('disputes').select('id', { count: 'exact', head: true }).eq('company_id', ctx.companyId).eq('status', 'open'),
  ]);
  const rows = (calls ?? []) as unknown as CallRow[];
  const scored = rows.filter((c) => c.overall_score != null);
  const avg = scored.length ? Math.round(scored.reduce((a, c) => a + Number(c.overall_score), 0) / scored.length) : null;
  const execs = (team ?? []).filter((t) => t.role === 'executive').map((t) => ({ id: t.id, label: t.full_name || t.email }));
  const pending = rows.some((c) => ['uploaded', 'transcribing', 'scoring'].includes(c.status) && Date.now() - new Date(c.created_at).getTime() < 10 * 60_000);
  return (
    <AdminShell ctx={ctx} tab="" msg={sp.msg}>
      <AutoRefresh active={pending} />
      <div className="g4" style={{ marginBottom: 16 }}>
        <div className="card kpi"><b>{rows.length}</b><span>Calls</span></div>
        <div className="card kpi"><b>{avg ?? '–'}</b><span>Average score</span></div>
        <div className="card kpi"><b>{execs.length}</b><span>Active executives</span></div>
        <div className="card kpi"><b>{openDisputes ?? 0}</b><span>Open disputes</span></div>
      </div>
      <Upload companyId={ctx.companyId} executives={execs} />
      <div className="card" style={{ marginTop: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 8 }}>
          <h3 style={{ margin: 0 }}>All calls</h3>
          <form method="get" className="btns" style={{ margin: 0 }}>
            {ctx.profile.role === 'founder' && <input type="hidden" name="company" value={ctx.companyId} />}
            <select name="exec" defaultValue={sp.exec ?? ''} aria-label="Filter by executive" style={{ width: 'auto' }}>
              <option value="">All executives</option>
              {execs.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
            </select>
            <button className="btn s" type="submit">Filter</button>
          </form>
        </div>
        <CallsTable calls={rows} />
      </div>
    </AdminShell>
  );
}
