import { Header } from '@/components/Header';
import { CallsTable, CALL_SELECT, Ring, type CallRow } from '@/components/ui';
import { AutoRefresh } from '@/components/AutoRefresh';
import { requireRole } from '@/lib/auth';
import { supabaseServer } from '@/lib/supabase/server';

export default async function MyCalls() {
  const profile = await requireRole('executive');
  const sb = await supabaseServer();
  // Access rules already limit an executive to their own calls; the filter is belt and braces.
  const { data } = await sb.from('calls').select(CALL_SELECT).eq('executive_id', profile.id).order('created_at', { ascending: false }).limit(200);
  const rows = (data ?? []) as unknown as CallRow[];
  const scored = rows.filter((c) => c.overall_score != null);
  const avg = scored.length ? Math.round(scored.reduce((a, c) => a + Number(c.overall_score), 0) / scored.length) : null;
  const last5 = scored.slice(0, 5);
  const recent = last5.length ? Math.round(last5.reduce((a, c) => a + Number(c.overall_score), 0) / last5.length) : null;
  return (
    <>
      <Header profile={profile} />
      <main className="band">
        <AutoRefresh active={rows.some((c) => ['uploaded', 'transcribing', 'scoring'].includes(c.status))} />
        <div className="wrap">
          <h1 style={{ fontSize: 34 }}>My calls</h1>
          <p className="mute">Only you and your admins can see these calls.</p>
          <div className="g4" style={{ margin: '16px 0' }}>
            <div className="card rtop"><Ring value={avg} /><div><b>Average score</b><p className="note">All your scored calls</p></div></div>
            <div className="card kpi"><b>{recent ?? '–'}</b><span>Last 5 calls</span></div>
            <div className="card kpi"><b>{rows.length}</b><span>Calls</span></div>
          </div>
          <div className="card"><CallsTable calls={rows} showExec={false} /></div>
        </div>
      </main>
    </>
  );
}
