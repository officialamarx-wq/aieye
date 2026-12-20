'use client';
import { useCallback, useEffect, useState } from 'react';
import { AdminShell, type AdminCtx } from '@/components/AdminShell';
import { TeachAI } from '@/components/TeachAI';
import { sb } from '@/lib/sb';

type Param = { id: string; name: string; description: string; max_score: number; position: number };

function Scorecard({ ctx }: { ctx: AdminCtx }) {
  const [params, setParams] = useState<Param[]>([]);
  const load = useCallback(async () => {
    const { data: p } = await sb().from('scorecard_parameters').select('id, name, description, max_score, position').eq('company_id', ctx.companyId).eq('active', true).order('position');
    setParams((p ?? []) as Param[]);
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
      <TeachAI companyId={ctx.companyId} onMsg={ctx.setMsg} />
    </>
  );
}

export default function ScorecardPage() {
  return <AdminShell tab="scorecard/">{(ctx) => <Scorecard ctx={ctx} />}</AdminShell>;
}
