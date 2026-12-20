'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { AdminShell, type AdminCtx } from '@/components/AdminShell';
import { sb } from '@/lib/sb';

type Person = { id: string; full_name: string | null; email: string; role: string; active: boolean };
type Invite = { id: string; email: string; full_name: string | null; role: string };

function Team({ ctx }: { ctx: AdminCtx }) {
  const [people, setPeople] = useState<Person[]>([]);
  const [invites, setInvites] = useState<Invite[]>([]);
  const load = useCallback(async () => {
    const [{ data: p }, { data: i }] = await Promise.all([
      sb().from('profiles').select('id, full_name, email, role, active').eq('company_id', ctx.companyId).order('role').order('full_name'),
      sb().from('invites').select('id, email, full_name, role').eq('company_id', ctx.companyId).is('claimed_at', null).order('created_at', { ascending: false }),
    ]);
    setPeople((p ?? []) as Person[]);
    setInvites((i ?? []) as Invite[]);
  }, [ctx.companyId]);
  useEffect(() => { load(); }, [load]);

  async function invite(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const email = String(f.get('email')).trim().toLowerCase();
    const { error } = await sb().from('invites').insert({
      email, full_name: String(f.get('full_name')).trim() || null,
      role: f.get('role') === 'admin' ? 'admin' : 'executive', company_id: ctx.companyId,
    });
    if (error) return ctx.setMsg(error.code === '23505' ? 'That email is already invited.' : error.message);
    form.reset();
    ctx.setMsg(`Invited ${email}. They can sign in with Google now.`);
    load();
  }
  async function setActive(id: string, active: boolean) {
    const { error } = await sb().from('profiles').update({ active }).eq('id', id);
    ctx.setMsg(error ? error.message : active ? 'Reactivated.' : 'Deactivated. They can no longer see anything.');
    load();
  }
  async function cancel(id: string) {
    await sb().from('invites').delete().eq('id', id).is('claimed_at', null);
    load();
  }
  const execLink = (id: string) => `/admin/${ctx.q ? ctx.q + '&' : '?'}exec=${id}`;
  return (
    <>
      <form className="card" onSubmit={invite}>
        <h3>Invite a person</h3>
        <p className="mute">They sign in with Google using this exact email. Executives see only their own calls.</p>
        <div className="row">
          <div><label htmlFor="email">Email</label><input id="email" name="email" type="email" required /></div>
          <div><label htmlFor="full_name">Name</label><input id="full_name" name="full_name" /></div>
          <div><label htmlFor="role">Role</label>
            <select id="role" name="role" defaultValue="executive"><option value="executive">Executive</option><option value="admin">Company admin</option></select>
          </div>
          <div><button className="btn p" type="submit">Send invite</button></div>
        </div>
      </form>
      <div className="card" style={{ marginTop: 16 }}>
        <h3>Team</h3>
        <div className="scroll"><table>
          <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {people.map((m) => (
              <tr key={m.id}>
                <td>{m.role === 'executive' ? <Link href={execLink(m.id)}>{m.full_name || '–'}</Link> : m.full_name || '–'}</td>
                <td>{m.email}</td>
                <td>{m.role === 'admin' ? 'Company admin' : 'Executive'}</td>
                <td>{m.active ? <span className="pill ok">Active</span> : <span className="pill">Deactivated</span>}</td>
                <td>{m.id !== ctx.profile.id && <button className="btn s" type="button" onClick={() => setActive(m.id, !m.active)}>{m.active ? 'Deactivate' : 'Reactivate'}</button>}</td>
              </tr>
            ))}
          </tbody>
        </table></div>
        {!!invites.length && (<>
          <h3 style={{ marginTop: 18 }}>Waiting to sign in</h3>
          <div className="scroll"><table><tbody>
            {invites.map((i) => (
              <tr key={i.id}><td>{i.full_name || '–'}</td><td>{i.email}</td><td>{i.role === 'admin' ? 'Company admin' : 'Executive'}</td>
                <td><button className="btn s" type="button" onClick={() => cancel(i.id)}>Cancel invite</button></td></tr>
            ))}
          </tbody></table></div>
        </>)}
      </div>
    </>
  );
}

export default function TeamPage() {
  return <AdminShell tab="team/">{(ctx) => <Team ctx={ctx} />}</AdminShell>;
}
