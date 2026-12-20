'use client';
import { useCallback, useEffect, useState } from 'react';
import { fmtDate } from './ui';
import { sb } from '@/lib/sb';

type Rule = {
  id: string; rule: string; active: boolean; created_at: string; company_id: string | null;
  dispute_id: string | null; parameter: { name: string } | null; company?: { name: string } | null;
};

const EXAMPLES = [
  'Agar customer ne koi objection nahi uthaya, to Objection handling me poore number do.',
  'Price batate waqt EMI ya package ka option dena zaroori hai, warna Pricing me aadhe number kaato.',
  'If the executive confirms a booking date and time on the call, give full marks for Next step locked.',
];

/**
 * "Teach the AI" box. companyId = a company id for that company's rules,
 * or null in the founder panel (founder chooses: all companies or one company).
 */
export function TeachAI({ companyId, companies, onMsg }: {
  companyId: string | null; companies?: { id: string; name: string }[]; onMsg: (m: string) => void;
}) {
  const founderView = companyId === null;
  const [rules, setRules] = useState<Rule[]>([]);
  const [params, setParams] = useState<{ id: string; name: string }[]>([]);
  const [target, setTarget] = useState<string>('all');
  const [busy, setBusy] = useState(false);
  const scope = founderView ? (target === 'all' ? null : target) : companyId;

  const load = useCallback(async () => {
    let q = sb().from('learned_rules')
      .select('id, rule, active, created_at, company_id, dispute_id, parameter:scorecard_parameters(name), company:companies(name)')
      .order('created_at', { ascending: false }).limit(200);
    q = founderView ? q : q.eq('company_id', companyId!);
    const { data } = await q;
    setRules((data ?? []) as unknown as Rule[]);
  }, [companyId, founderView]);
  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!scope) { setParams([]); return; }
    sb().from('scorecard_parameters').select('id, name').eq('company_id', scope).eq('active', true).order('position')
      .then(({ data }) => setParams(data ?? []));
  }, [scope]);

  async function teach(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const rule = String(f.get('rule') ?? '').trim();
    if (rule.length < 5) return onMsg('Write the rule first (a full sentence, Hindi or English).');
    setBusy(true);
    const { data: u } = await sb().auth.getUser();
    const { error } = await sb().from('learned_rules').insert({
      rule: rule.slice(0, 1000), company_id: scope,
      parameter_id: (f.get('parameter_id') as string) || null, created_by: u.user?.id ?? null,
    });
    setBusy(false);
    if (error) return onMsg(error.message);
    form.reset();
    onMsg(scope ? 'Taught. Every new audit for this company follows this rule. Press "Score again" on an old call to re-check it.'
      : 'Taught. Every new audit, for every company, follows this rule. Press "Score again" on an old call to re-check it.');
    load();
  }
  async function toggle(r: Rule) {
    const { error } = await sb().from('learned_rules').update({ active: !r.active }).eq('id', r.id);
    if (error) onMsg(error.message);
    load();
  }
  async function remove(r: Rule) {
    if (!confirm('Delete this rule? The AI will stop using it.')) return;
    const { error } = await sb().from('learned_rules').delete().eq('id', r.id);
    onMsg(error ? error.message : 'Rule deleted.');
    load();
  }

  const shown = founderView ? rules : rules.filter((r) => r.company_id === companyId);
  return (
    <div className="card" style={{ marginTop: 16 }}>
      <h3>Teach the AI</h3>
      <p className="mute">Write how you want calls judged, in Hindi, Hinglish or English, like you would tell a new QA person. The AI follows every active rule in every new audit. It still writes its reports in English.</p>
      <form onSubmit={teach} className="dform">
        <div className="row">
          {founderView && (
            <div>
              <label htmlFor="teach-target">Applies to</label>
              <select id="teach-target" value={target} onChange={(e) => setTarget(e.target.value)}>
                <option value="all">All companies</option>
                {(companies ?? []).map((c) => <option key={c.id} value={c.id}>{c.name} only</option>)}
              </select>
            </div>
          )}
          {!!params.length && (
            <div>
              <label htmlFor="teach-param">Parameter (optional)</label>
              <select id="teach-param" name="parameter_id" defaultValue="">
                <option value="">Whole call</option>
                {params.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
          )}
        </div>
        <label htmlFor="teach-rule">Rule</label>
        <textarea id="teach-rule" name="rule" maxLength={1000} style={{ minHeight: 80 }} placeholder={EXAMPLES[0]} />
        <p className="note" style={{ margin: '4px 0 0' }}>Examples: {EXAMPLES.slice(1).map((x) => `"${x}"`).join(' · ')}</p>
        <div className="btns"><button className="btn p" type="submit" disabled={busy}>{busy ? 'Saving...' : 'Teach AI'}</button></div>
      </form>

      <h3 style={{ marginTop: 18 }}>Rules the AI follows</h3>
      {!shown.length && <p className="mute">No rules yet.</p>}
      {shown.map((r) => (
        <div key={r.id} className="par">
          <div className="h"><span>{r.rule}</span>
            <span style={{ display: 'flex', gap: 6, flex: 'none' }}>
              <button className="btn s" type="button" onClick={() => toggle(r)}>{r.active ? 'Turn off' : 'Turn on'}</button>
              <button className="btn s" type="button" onClick={() => remove(r)}>Delete</button>
            </span>
          </div>
          <p className="note">
            {r.company_id ? (founderView ? `${r.company?.name ?? 'Company'} only` : 'This company') : 'All companies'}
            {' · '}{r.parameter?.name ?? 'Whole call'} · {r.dispute_id ? 'From a dispute' : 'Taught by hand'} · {fmtDate(r.created_at)} · {r.active ? 'Active' : 'Off'}
          </p>
        </div>
      ))}
    </div>
  );
}
