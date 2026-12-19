import { AdminShell, adminContext } from '@/components/AdminShell';
import { supabaseServer } from '@/lib/supabase/server';
import { inviteMember, deleteInvite, setActive } from '@/app/actions';

export default async function Team({ searchParams }: { searchParams: Promise<{ company?: string; msg?: string }> }) {
  const sp = await searchParams;
  const ctx = await adminContext(sp);
  const sb = await supabaseServer();
  const back = `/admin/team${ctx.q}`;
  const [{ data: people }, { data: invites }] = await Promise.all([
    sb.from('profiles').select('id, full_name, email, role, active').eq('company_id', ctx.companyId).order('role').order('full_name'),
    sb.from('invites').select('id, email, full_name, role, created_at').eq('company_id', ctx.companyId).is('claimed_at', null).order('created_at', { ascending: false }),
  ]);
  return (
    <AdminShell ctx={ctx} tab="/team" msg={sp.msg}>
      <form className="card" action={inviteMember}>
        <h3>Invite a person</h3>
        <p className="mute">They sign in with Google using this exact email. Executives see only their own calls.</p>
        <input type="hidden" name="company_id" value={ctx.companyId} />
        <input type="hidden" name="back" value={back} />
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
            {(people ?? []).map((m) => (
              <tr key={m.id}>
                <td>{m.role === 'executive' ? <a href={`/admin${ctx.q ? ctx.q + '&' : '?'}exec=${m.id}`}>{m.full_name || '–'}</a> : m.full_name || '–'}</td>
                <td>{m.email}</td>
                <td>{m.role === 'admin' ? 'Company admin' : 'Executive'}</td>
                <td>{m.active ? <span className="pill ok">Active</span> : <span className="pill">Deactivated</span>}</td>
                <td>{m.id !== ctx.profile.id && (
                  <form action={setActive}>
                    <input type="hidden" name="id" value={m.id} /><input type="hidden" name="active" value={String(!m.active)} />
                    <input type="hidden" name="back" value={back} />
                    <button className="btn s" type="submit">{m.active ? 'Deactivate' : 'Reactivate'}</button>
                  </form>
                )}</td>
              </tr>
            ))}
          </tbody>
        </table></div>
        {!!invites?.length && (<>
          <h3 style={{ marginTop: 18 }}>Waiting to sign in</h3>
          <div className="scroll"><table><tbody>
            {invites.map((i) => (
              <tr key={i.id}><td>{i.full_name || '–'}</td><td>{i.email}</td><td>{i.role === 'admin' ? 'Company admin' : 'Executive'}</td>
                <td><form action={deleteInvite}><input type="hidden" name="id" value={i.id} /><input type="hidden" name="back" value={back} /><button className="btn s" type="submit">Cancel invite</button></form></td></tr>
            ))}
          </tbody></table></div>
        </>)}
      </div>
    </AdminShell>
  );
}
