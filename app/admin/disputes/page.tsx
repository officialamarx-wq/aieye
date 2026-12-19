import { AdminShell, adminContext } from '@/components/AdminShell';
import { DisputeList, DISPUTE_SELECT, type DisputeRow } from '@/components/DisputeList';
import { supabaseServer } from '@/lib/supabase/server';

export default async function Disputes({ searchParams }: { searchParams: Promise<{ company?: string; msg?: string }> }) {
  const sp = await searchParams;
  const ctx = await adminContext(sp);
  const sb = await supabaseServer();
  const { data } = await sb.from('disputes').select(DISPUTE_SELECT).eq('company_id', ctx.companyId)
    .order('status').order('created_at', { ascending: false }).limit(200);
  return (
    <AdminShell ctx={ctx} tab="/disputes" msg={sp.msg}>
      <div className="card">
        <h3>Disputes</h3>
        <DisputeList rows={(data ?? []) as unknown as DisputeRow[]} back={`/admin/disputes${ctx.q}`} canResolve />
      </div>
    </AdminShell>
  );
}
