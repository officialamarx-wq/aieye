'use client';
import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { AdminShell, type AdminCtx } from '@/components/AdminShell';
import { CallsTable, CALL_SELECT, avgScore, isBusy, type CallRow } from '@/components/ui';
import { Upload } from '@/components/Upload';
import { sb } from '@/lib/sb';
import { usePoll } from '@/lib/usePoll';

function Calls({ ctx }: { ctx: AdminCtx }) {
  const [rows, setRows] = useState<CallRow[]>([]);
  const [execs, setExecs] = useState<{ id: string; label: string }[]>([]);
  const [open, setOpen] = useState(0);
  const [exec, setExec] = useState(useSearchParams().get('exec') ?? '');
  const load = useCallback(async () => {
    let q = sb().from('calls').select(CALL_SELECT).eq('company_id', ctx.companyId).order('created_at', { ascending: false }).limit(200);
    if (exec) q = q.eq('executive_id', exec);
    const [{ data: calls }, { data: team }, { count }] = await Promise.all([
      q,
      sb().from('profiles').select('id, full_name, email, role').eq('company_id', ctx.companyId).eq('active', true).order('full_name'),
      sb().from('disputes').select('id', { count: 'exact', head: true }).eq('company_id', ctx.companyId).eq('status', 'open'),
    ]);
    setRows((calls ?? []) as unknown as CallRow[]);
    setExecs((team ?? []).filter((t) => t.role === 'executive').map((t) => ({ id: t.id, label: t.full_name || t.email })));
    setOpen(count ?? 0);
  }, [ctx.companyId, exec]);
  useEffect(() => { load(); }, [load]);
  usePoll(rows.some((c) => isBusy(c.status)), load);
  return (
    <>
      <div className="g4" style={{ marginBottom: 16 }}>
        <div className="card kpi"><b>{rows.length}</b><span>Calls</span></div>
        <div className="card kpi"><b>{avgScore(rows) ?? '–'}</b><span>Average score</span></div>
        <div className="card kpi"><b>{execs.length}</b><span>Active executives</span></div>
        <div className="card kpi"><b>{open}</b><span>Open disputes</span></div>
      </div>
      <Upload companyId={ctx.companyId} executives={execs} onDone={load} />
      <div className="card" style={{ marginTop: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 8 }}>
          <h3 style={{ margin: 0 }}>All calls</h3>
          <select value={exec} onChange={(e) => setExec(e.target.value)} aria-label="Filter by executive" style={{ width: 'auto' }}>
            <option value="">All executives</option>
            {execs.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
          </select>
        </div>
        <CallsTable calls={rows} />
      </div>
    </>
  );
}

export default function AdminCalls() {
  return <AdminShell tab="">{(ctx) => <Calls ctx={ctx} />}</AdminShell>;
}
