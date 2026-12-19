'use server';
// All writes go through the signed-in user's session, so the database access
// rules decide what each person may change.
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { supabaseServer } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth';

const str = (f: FormData, k: string) => String(f.get(k) ?? '').trim();
const back = (f: FormData, fallback: string) => {
  const b = str(f, 'back');
  return b.startsWith('/') ? b : fallback;
};
function fail(path: string, msg: string): never {
  const sep = path.includes('?') ? '&' : '?';
  redirect(`${path}${sep}msg=${encodeURIComponent(msg)}`);
}

export async function createCompany(f: FormData) {
  await requireRole('founder');
  const sb = await supabaseServer();
  const name = str(f, 'name');
  const email = str(f, 'admin_email').toLowerCase();
  if (!name || !email.includes('@')) fail('/founder', 'Enter a company name and a valid admin email.');
  const [{ data: inv }, { data: prof }] = await Promise.all([
    sb.from('invites').select('id').eq('email', email).maybeSingle(),
    sb.from('profiles').select('id').eq('email', email).maybeSingle(),
  ]);
  if (inv || prof) fail('/founder', `${email} is already invited or in use. Use a different admin email.`);
  const { data: co, error } = await sb.from('companies').insert({ name }).select('id').single();
  if (error || !co) fail('/founder', error?.message || 'Could not create company.');
  const { error: e2 } = await sb.from('invites').insert({
    email, full_name: str(f, 'admin_name') || null, role: 'admin', company_id: co.id,
  });
  if (e2) fail('/founder', `Company created, but the invite failed: ${e2.message}`);
  revalidatePath('/founder');
  fail('/founder', `${name} created. ${email} can now sign in as its admin.`);
}

export async function inviteMember(f: FormData) {
  const p = await requireRole('founder', 'admin');
  const sb = await supabaseServer();
  const path = back(f, '/admin/team');
  const email = str(f, 'email').toLowerCase();
  const role = str(f, 'role') === 'admin' ? 'admin' : 'executive';
  const company_id = p.role === 'founder' ? str(f, 'company_id') : p.company_id;
  if (!email.includes('@')) fail(path, 'Enter a valid email.');
  const { error } = await sb.from('invites').insert({
    email, full_name: str(f, 'full_name') || null, role, company_id,
  });
  if (error) fail(path, error.code === '23505' ? 'That email is already invited.' : error.message);
  revalidatePath(path);
  fail(path, `Invited ${email}. They can sign in with Google now.`);
}

export async function deleteInvite(f: FormData) {
  await requireRole('founder', 'admin');
  const sb = await supabaseServer();
  await sb.from('invites').delete().eq('id', str(f, 'id')).is('claimed_at', null);
  revalidatePath(back(f, '/admin/team'));
}

export async function setActive(f: FormData) {
  const p = await requireRole('founder', 'admin');
  const sb = await supabaseServer();
  const id = str(f, 'id');
  if (id === p.id) fail(back(f, '/admin/team'), 'You cannot deactivate yourself.');
  await sb.from('profiles').update({ active: str(f, 'active') === 'true' }).eq('id', id);
  revalidatePath(back(f, '/admin/team'));
}

export async function saveParameter(f: FormData) {
  const p = await requireRole('founder', 'admin');
  const sb = await supabaseServer();
  const path = back(f, '/admin/scorecard');
  const row = {
    name: str(f, 'name'),
    description: str(f, 'description'),
    max_score: Math.max(1, Math.min(100, parseInt(str(f, 'max_score')) || 10)),
    position: parseInt(str(f, 'position')) || 0,
  };
  if (!row.name) fail(path, 'Parameter name is required.');
  const id = str(f, 'id');
  const { error } = id
    ? await sb.from('scorecard_parameters').update(row).eq('id', id)
    : await sb.from('scorecard_parameters').insert({
        ...row, company_id: p.role === 'founder' ? str(f, 'company_id') : p.company_id,
      });
  if (error) fail(path, error.message);
  revalidatePath(path);
  fail(path, 'Scorecard saved. New calls will use it.');
}

export async function archiveParameter(f: FormData) {
  await requireRole('founder', 'admin');
  const sb = await supabaseServer();
  await sb.from('scorecard_parameters').update({ active: false }).eq('id', str(f, 'id'));
  revalidatePath(back(f, '/admin/scorecard'));
}

export async function createDispute(f: FormData) {
  const p = await requireRole('executive');
  const sb = await supabaseServer();
  const callId = str(f, 'call_id');
  const path = `/calls/${callId}`;
  const reason = str(f, 'reason');
  if (reason.length < 5) fail(path, 'Please explain your dispute in a sentence.');
  const { error } = await sb.from('disputes').insert({
    call_id: callId, call_score_id: str(f, 'call_score_id'), company_id: p.company_id,
    executive_id: p.id, reason,
  });
  if (error) fail(path, error.code === '23505' ? 'You already have an open dispute on this score.' : 'Could not send the dispute.');
  revalidatePath(path);
  fail(path, 'Dispute sent to your admin.');
}

export async function resolveDispute(f: FormData) {
  await requireRole('founder', 'admin');
  const sb = await supabaseServer();
  const path = back(f, '/admin/disputes');
  const accept = str(f, 'decision') === 'accept';
  const ns = str(f, 'new_score');
  const { error } = await sb.rpc('resolve_dispute', {
    p_dispute: str(f, 'dispute_id'),
    p_accept: accept,
    p_new_score: accept && ns !== '' ? Number(ns) : null,
    p_note: str(f, 'note') || null,
    p_rule: accept ? str(f, 'rule') || null : null,
  });
  if (error) fail(path, error.message);
  revalidatePath(path);
  fail(path, accept ? 'Dispute accepted.' : 'Dispute rejected.');
}

export async function toggleRule(f: FormData) {
  await requireRole('founder', 'admin');
  const sb = await supabaseServer();
  await sb.from('learned_rules').update({ active: str(f, 'active') === 'true' }).eq('id', str(f, 'id'));
  revalidatePath(back(f, '/admin/scorecard'));
}

export async function deleteCall(f: FormData) {
  await requireRole('founder', 'admin');
  const sb = await supabaseServer();
  const id = str(f, 'id');
  const { data: call } = await sb.from('calls').select('recording_path').eq('id', id).single();
  if (call?.recording_path) await sb.storage.from('recordings').remove([call.recording_path]);
  await sb.from('calls').delete().eq('id', id);
  redirect(back(f, '/admin'));
}
