'use client';
import { useCallback, useEffect, useState } from 'react';
import { AdminShell, type AdminCtx } from '@/components/AdminShell';
import { fmtDate } from '@/components/ui';
import { sb } from '@/lib/sb';

type Param = { id: string; name: string; description: string; max_score: number; position: number };
type Rule = { id: string; rule: string; active: boolean; created_at: string; parameter: { name: string } | null };

function Scorecard({ ctx }: { ctx: AdminCtx }) {
  const [params, setParams] = useState<Param[]>([]);
  const [rules, setRules] = useState<Rule[]>([]);
  const load = useCallback(async () => {
    const [{ data: p }, { data: r }] = await Promise.all([
      sb().from('scorecard_parameters').select('id, name, description, max_score, position').eq('company_id', ctx.companyId).eq('active', true).order('position'),
      sb().from('learned_rules').select('id, rule, active, created_at, parameter:scorecard_parameters(name)').eq('company_id', ctx.companyId).order('created_at', { ascending: false }),
    ]);
    setParams((p ?? []) as Param[]);
    setRules((r ?? []) as unknown as Rule[]);
  }, [ctx.companyId]);
  useEffect(() => { load(); }, [load]);

  function read(f: FormData) {
    return {
      name: String(f.get('name')).trim(),
      description: String(f.get('description') ?? '').trim(),
      max_score: Math.max(1, Math.min(100, parseInt(String(f.get('max_score'))) || 10)),
      position: parseInt(String(f.get('position'))) || 0,
    };
  }
  async function save(e: React.FormEvent<HTMLFormElement>, id?: string) {
    e.preventDefault();
    const form = e.currentTarget;
    const row = read(new FormData(form));
    if (!row.name) return ctx.setMsg('Parameter name is required.');
    const { error } = id
      ? await sb().from('scorecard_parameters').update(row).eq('id', id)
      : await sb().from('scorecard_parameters').insert({ ...row, company_id: ctx.companyId });
    if (!id && !error) form.reset();
    ctx.setMsg(error ? error.message : 'Scorecard saved. New calls will use it.');
    load();
  }
  async function remove(id: string) {
    await sb().from('scorecard_parameters').update({ active: false }).eq('id', id);
    ctx.setMsg('Parameter removed.');
    load();
  }
  async function toggle(r: Rule) {
    await sb().from('learned_rules').update({ active: !r.active }).eq('id', r.id);
    load();
  }
  const total = params.reduce((a, p) => a + p.max_score, 0);
  return (
    <>
      <div className="card">
        <h3>Scorecard</h3>
        <p className="mute">The AI scores every call on these parameters. Points add up to {total}; the call score is shown out of 100. A bigger maximum means the parameter counts more.</p>
        {params.map((p) => (
          <form key={p.id} onSubmit={(e) => save(e, p.id)} className="par">
            <div className="row">
              <div style={{ gridColumn: 'span 2' }}><label>Parameter</label><input name="name" defaultValue={p.name} required /></div>
              <div><label>Max points</label><input name="max_score" type="number" min={1} max={100} defaultValue={p.max_score} /></div>
              <div><label>Order</label><input name="position" type="number" defaultValue={p.position} /></div>
            </div>
            <label>What good looks like</label>
            <textarea name="description" defaultValue={p.description} style={{ minHeight: 60 }} />
            <div className="btns">
              <button className="btn s p" type="submit">Save</button>
              <button className="btn s" type="button" onClick={() => remove(p.id)}>Remove</button>
            </div>
          </form>
        ))}
        <form onSubmit={(e) => save(e)} className="dform" style={{ marginTop: 12 }}>
          <b>Add a parameter</b>
          <div className="row">
            <div style={{ gridColumn: 'span 2' }}><label>Parameter</label><input name="name" required /></div>
            <div><label>Max points</label><input name="max_score" type="number" min={1} max={100} defaultValue={10} /></div>
            <div><label>Order</label><input name="position" type="number" defaultValue={params.length + 1} /></div>
          </div>
          <label>What good looks like</label><textarea name="description" style={{ minHeight: 60 }} />
          <div className="btns"><button className="btn s p" type="submit">Add</button></div>
        </form>
      </div>
      <div className="card" style={{ marginTop: 16 }}>
        <h3>Rules the AI has learned</h3>
        <p className="mute">Each accepted dispute can add a rule. Active rules go into every future audit for this company.</p>
        {!rules.length && <p className="mute">No rules yet.</p>}
        {rules.map((r) => (
          <div key={r.id} className="par">
            <div className="h"><span>{r.rule}</span>
              <button className="btn s" type="button" onClick={() => toggle(r)}>{r.active ? 'Turn off' : 'Turn on'}</button>
            </div>
            <p className="note">{r.parameter?.name ?? 'General'} · {fmtDate(r.created_at)} · {r.active ? 'Active' : 'Off'}</p>
          </div>
        ))}
      </div>
    </>
  );
}

export default function ScorecardPage() {
  return <AdminShell tab="scorecard/">{(ctx) => <Scorecard ctx={ctx} />}</AdminShell>;
}
