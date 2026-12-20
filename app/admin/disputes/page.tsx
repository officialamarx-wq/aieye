'use client';
import { useCallback, useEffect, useState } from 'react';
import { AdminShell, type AdminCtx } from '@/components/AdminShell';
import { DisputeList, DISPUTE_SELECT, type DisputeRow } from '@/components/DisputeList';
import { sb } from '@/lib/sb';

function Disputes({ ctx }: { ctx: AdminCtx }) {
  const [rows, setRows] = useState<DisputeRow[]>([]);
  const load = useCallback(async () => {
    const { data } = await sb().from('disputes').select(DISPUTE_SELECT).eq('company_id', ctx.companyId)
      .order('status').order('created_at', { ascending: false }).limit(200);
    setRows((data ?? []) as unknown as DisputeRow[]);
  }, [ctx.companyId]);
  useEffect(() => { load(); }, [load]);
  return (
    <div className="card">
      <h3>Disputes</h3>
      <DisputeList rows={rows} canResolve onChange={(m) => { ctx.setMsg(m); load(); }} />
    </div>
  );
}

export default function DisputesPage() {
  return <AdminShell tab="disputes/">{(ctx) => <Disputes ctx={ctx} />}</AdminShell>;
}
