import { AdminShell, adminContext } from '@/components/AdminShell';
import { supabaseServer } from '@/lib/supabase/server';
import { saveParameter, archiveParameter, toggleRule } from '@/app/actions';
import { fmtDate } from '@/components/ui';

export default async function Scorecard({ searchParams }: { searchParams: Promise<{ company?: string; msg?: string }> }) {
  const sp = await searchParams;
  const ctx = await adminContext(sp);
  const sb = await supabaseServer();
  const back = `/admin/scorecard${ctx.q}`;
  const [{ data: params }, { data: rules }] = await Promise.all([
    sb.from('scorecard_parameters').select('*').eq('company_id', ctx.companyId).eq('active', true).order('position'),
    sb.from('learned_rules').select('id, rule, active, created_at, parameter:scorecard_parameters(name)').eq('company_id', ctx.companyId).order('created_at', { ascending: false }),
  ]);
  const total = (params ?? []).reduce((a, p) => a + p.max_score, 0);
  return (
    <AdminShell ctx={ctx} tab="/scorecard" msg={sp.msg}>
      <div className="card">
        <h3>Scorecard</h3>
        <p className="mute">The AI scores every call on these parameters. Points add up to {total}; the call score is shown out of 100. A bigger maximum means the parameter counts more.</p>
        {(params ?? []).map((p) => (
          <form key={p.id} action={saveParameter} className="par">
            <input type="hidden" name="id" value={p.id} /><input type="hidden" name="back" value={back} />
            <div className="row">
              <div style={{ gridColumn: 'span 2' }}><label>Parameter</label><input name="name" defaultValue={p.name} required /></div>
              <div><label>Max points</label><input name="max_score" type="number" min={1} max={100} defaultValue={p.max_score} /></div>
              <div><label>Order</label><input name="position" type="number" defaultValue={p.position} /></div>
            </div>
            <label>What good looks like</label>
            <textarea name="description" defaultValue={p.description} style={{ minHeight: 60 }} />
            <div className="btns">
              <button className="btn s p" type="submit">Save</button>
              <button className="btn s" type="submit" formAction={archiveParameter}>Remove</button>
            </div>
          </form>
        ))}
        <form action={saveParameter} className="dform" style={{ marginTop: 12 }}>
          <input type="hidden" name="company_id" value={ctx.companyId} /><input type="hidden" name="back" value={back} />
          <b>Add a parameter</b>
          <div className="row">
            <div style={{ gridColumn: 'span 2' }}><label>Parameter</label><input name="name" required /></div>
            <div><label>Max points</label><input name="max_score" type="number" min={1} max={100} defaultValue={10} /></div>
            <div><label>Order</label><input name="position" type="number" defaultValue={(params?.length ?? 0) + 1} /></div>
          </div>
          <label>What good looks like</label><textarea name="description" style={{ minHeight: 60 }} />
          <div className="btns"><button className="btn s p" type="submit">Add</button></div>
        </form>
      </div>
      <div className="card" style={{ marginTop: 16 }}>
        <h3>Rules the AI has learned</h3>
        <p className="mute">Each accepted dispute can add a rule. Active rules go into every future audit for this company.</p>
        {!rules?.length && <p className="mute">No rules yet.</p>}
        {(rules ?? []).map((r) => (
          <div key={r.id} className="par">
            <div className="h"><span>{r.rule}</span>
              <form action={toggleRule}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="active" value={String(!r.active)} /><input type="hidden" name="back" value={back} />
                <button className="btn s" type="submit">{r.active ? 'Turn off' : 'Turn on'}</button></form>
            </div>
            <p className="note">{(r.parameter as unknown as { name: string } | null)?.name ?? 'General'} · {fmtDate(r.created_at)} · {r.active ? 'Active' : 'Off'}</p>
          </div>
        ))}
      </div>
    </AdminShell>
  );
}
