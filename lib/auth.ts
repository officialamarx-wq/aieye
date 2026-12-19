import 'server-only';
import { redirect } from 'next/navigation';
import { supabaseServer } from './supabase/server';

export type Role = 'founder' | 'admin' | 'executive';
export type Profile = {
  id: string; email: string; full_name: string | null; role: Role;
  company_id: string | null; active: boolean;
};

// Returns the signed-in user's profile, claiming a pending invite on first visit.
export async function getProfile(): Promise<Profile | null> {
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return null;
  const { data } = await sb.rpc('claim_invite');
  const p = data as Profile | null;
  if (!p || !p.id || !p.active) return null;
  return p;
}

export async function requireRole(...roles: Role[]): Promise<Profile> {
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect('/login');
  const p = await getProfile();
  if (!p) redirect('/pending');
  if (!roles.includes(p.role)) redirect(homeFor(p.role));
  return p;
}

export function homeFor(role: Role) {
  return role === 'founder' ? '/founder' : role === 'admin' ? '/admin' : '/me';
}

// Which company an admin page shows: an admin always sees their own;
// a founder can open any company with ?company=<id>.
export function companyFor(p: Profile, requested?: string | null): string | null {
  if (p.role === 'founder') return requested || null;
  return p.company_id;
}
