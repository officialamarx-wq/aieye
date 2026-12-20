'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Gate } from '@/components/Gate';
import { Msg, CallsTable, CALL_SELECT, avgScore, fmtDate, type CallRow } from '@/components/ui';
import { DisputeList, DISPUTE_SELECT, type DisputeRow } from '@/components/DisputeList';
import { TeachAI } from '@/components/TeachAI';
import { sb } from '@/lib/sb';

type Company = { id: string; name: string; plan: string };
type Lead = { id: string; company: string; name: string | null; phone: string | null; email: string | null; crm: string | null; plan: string | null; team_size: number | null; preferred_date: string | null; message: string | null; status: string; created_at: string };

function Founder() {
  const [msg, setMsg] = useState('');
  const [companies, setCompanies] = useState<Company[]>([]);
  const [calls, setCalls] = useState<(CallRow & { company_id: string })[]>([]);
  const [disputes, setDisputes] = useState<DisputeRow[]>([]);
  const [people, setPeople] = useState<{ company_id: string | null; role: string }[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [founders, setFounders] = useState<{ id: string; full_name: string | null; email: string }[]>([]);
  const load = useCallback(async () => {
    const [c, k, d, p, f, l] = await Promise.all([
      sb().from('companies').select('id, name, plan').order('created_at', { ascending: false }),
      sb().from('calls').select(CALL_SELECT + ', company_id').order('created_at', { ascending: false }).limit(500),
      sb().from('disputes').select(DISPUTE_SELECT).eq('status', 'open').order('created_at', { ascending: false }).limit(50),
      sb().from('profiles').select('company_id, role').eq('active', true),
      sb().from('profiles').select('id, full_name, email').eq('role', 'founder'),
      sb().from('leads').select('*').order('created_at', { ascending: false }).limit(100),
    ]);
    setLeads((l.data ?? []) as Lead[]);
    setCompanies((c.data ?? []) as Company[]);
    setCalls((k.data ?? []) as unknown as (CallRow & { company_id: string })[]);
    setDisputes((d.data ?? []) as unknown as DisputeRow[]);
    setPeople(p.data ?? []);
    setFounders(f.data ?? []);
  }, []);
  useEffect(() => { load(); }, [load]);

  async function createCompany(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const name = String(f.get('name')).trim();
    const email = String(f.get('admin_email')).trim().toLowerCase();
    if (!name || !email.includes('@')) return setMsg('Enter a company name and a valid admin email.');
    const [{ data: inv }, { data: prof }] = await Promise.all([
      sb().from('invites').select('id').eq('email', email).maybeSingle(),
      sb().from('profiles').select('id').eq('email', email).maybeSingle(),
    ]);
    if (inv || prof) return setMsg(`${email} is already invited or in use. Use a different admin email.`);
    const { data: co, error } = await sb().from('companies').insert({ name }).select('id').single();
    if (error || !co) return setMsg(error?.message || 'Could not create company.');
    const { error: e2 } = await sb().from('invites').insert({
      email, full_name: String(f.get('admin_name')).trim() || null, role: 'admin', company_id: co.id,
    });
    form.reset();
    setMsg(e2 ? `Company created, but the invite failed: ${e2.message}` : `${name} created. ${email} can now sign in as its admin.`);
    load();
  }

  const stat = (cid: string) => {
    const cc = calls.filter((c) => c.company_id === cid);
    return { calls: cc.length, avg: avgScore(cc), execs: people.filter((p) => p.company_id === cid && p.role === 'executive').length };
  };
  return (
    <main className="band">
      <div className="wrap">
        <h1 style={{ fontSize: 34 }}>AI EYE team panel</h1>
        <p className="mute">Every customer company. Only founders can see this page.</p>
        <Msg msg={msg} />
        <div className="g4" style={{ margin: '16px 0' }}>
          <div className="card kpi"><b>{companies.length}</b><span>Companies</span></div>
          <div className="card kpi"><b>{calls.length}</b><span>Calls (latest 500)</span></div>
          <div className="card kpi"><b>{avgScore(calls) ?? '–'}</b><span>Average score</span></div>
          <div className="card kpi"><b>{disputes.length}</b><span>Open disputes</span></div>
        </div>
        <div className="g2">
          <form className="card" onSubmit={createCompany}>
            <h3>Add a customer company</h3>
            <label htmlFor="name">Company name</label><input id="name" name="name" required />
            <div className="row">
              <div><label htmlFor="admin_name">Admin name</label><input id="admin_name" name="admin_name" /></div>
              <div><label htmlFor="admin_email">Admin email (Google)</label><input id="admin_email" name="admin_email" type="email" required /></div>
            </div>
            <div className="btns"><button className="btn p" type="submit">Create company</button></div>
          </form>
          <div className="card">
            <h3>Founders</h3>
            <ul>{founders.map((f) => <li key={f.id}>{f.full_name || f.email} <span className="mute">{f.email}</span></li>)}</ul>
            <p className="note">Founders see every company, so new founders are added only from the database (see the setup guide), not with a button.</p>
          </div>
        </div>
        <div className="card" style={{ marginTop: 16 }}>
          <h3>Companies</h3>
          <div className="scroll"><table>
            <thead><tr><th>Company</th><th>Plan</th><th>Executives</th><th>Calls</th><th>Avg score</th><th></th></tr></thead>
            <tbody>
              {companies.map((c) => { const s = stat(c.id); return (
                <tr key={c.id}><td><b>{c.name}</b></td><td>{c.plan}</td><td>{s.execs}</td><td>{s.calls}</td><td>{s.avg ?? '–'}</td>
                  <td><Link className="btn s" href={`/admin/?company=${c.id}`}>Open as admin</Link></td></tr>
              ); })}
            </tbody>
          </table></div>
        </div>
        <TeachAI companyId={null} companies={companies} onMsg={setMsg} />
        <div className="card" style={{ marginTop: 16 }}>
          <h3>Website bookings ({leads.filter((x) => x.status === 'new').length} new)</h3>
          {!leads.length && <p className="mute">No bookings yet.</p>}
          {!!leads.length && <div className="scroll"><table>
            <thead><tr><th>When</th><th>Company</th><th>Contact</th><th>Plan / size</th><th>CRM</th><th>Status</th></tr></thead>
            <tbody>{leads.map((x) => (
              <tr key={x.id}>
                <td>{fmtDate(x.created_at)}{x.preferred_date && <div className="note">wants {x.preferred_date}</div>}</td>
                <td><b>{x.company}</b>{x.message && <div className="note">{x.message}</div>}</td>
                <td>{x.name}<div className="note">{[x.phone, x.email].filter(Boolean).join(' · ')}</div></td>
                <td>{x.plan || 'Free audit'}{x.team_size && <div className="note">{x.team_size} executives</div>}</td>
                <td>{x.crm}</td>
                <td><button className="btn s" type="button" onClick={async () => { await sb().from('leads').update({ status: x.status === 'new' ? 'contacted' : 'new' }).eq('id', x.id); load(); }}>{x.status === 'new' ? 'Mark contacted' : 'Contacted ✓'}</button></td>
              </tr>))}</tbody>
          </table></div>}
        </div>
        <div className="card" style={{ marginTop: 16 }}>
          <h3>Open disputes, all companies</h3>
          <DisputeList rows={disputes} canResolve showCompany onChange={(m) => { setMsg(m); load(); }} />
        </div>
        <div className="card" style={{ marginTop: 16 }}>
          <h3>Latest calls, all companies</h3>
          <CallsTable calls={calls.slice(0, 50)} showCompany />
        </div>
      </div>
    </main>
  );
}

export default function FounderPage() {
  return <Gate roles={['founder']}>{() => <Founder />}</Gate>;
}
