'use client';
import { useCallback, useEffect, useState } from 'react';
import { Gate } from '@/components/Gate';
import { CallsTable, CALL_SELECT, Ring, avgScore, isBusy, type CallRow } from '@/components/ui';
import { sb } from '@/lib/sb';
import { usePoll } from '@/lib/usePoll';
import type { Profile } from '@/lib/useProfile';

function MyCalls({ profile }: { profile: Profile }) {
  const [rows, setRows] = useState<CallRow[]>([]);
  // Access rules already limit an executive to their own calls; the filter is belt and braces.
  const load = useCallback(async () => {
    const { data } = await sb().from('calls').select(CALL_SELECT).eq('executive_id', profile.id).order('created_at', { ascending: false }).limit(200);
    setRows((data ?? []) as unknown as CallRow[]);
  }, [profile.id]);
  useEffect(() => { load(); }, [load]);
  usePoll(rows.some((c) => isBusy(c.status)), load);
  const scored = rows.filter((c) => c.overall_score != null);
  return (
    <main className="band">
      <div className="wrap">
        <h1 style={{ fontSize: 34 }}>My calls</h1>
        <p className="mute">Only you and your admins can see these calls.</p>
        <div className="g4" style={{ margin: '16px 0' }}>
          <div className="card rtop"><Ring value={avgScore(rows)} /><div><b>Average score</b><p className="note">All your scored calls</p></div></div>
          <div className="card kpi"><b>{avgScore(scored.slice(0, 5)) ?? '–'}</b><span>Last 5 calls</span></div>
          <div className="card kpi"><b>{rows.length}</b><span>Calls</span></div>
        </div>
        <div className="card"><CallsTable calls={rows} showExec={false} /></div>
      </div>
    </main>
  );
}

export default function MePage() {
  return <Gate roles={['executive']}>{(p) => <MyCalls profile={p} />}</Gate>;
}
