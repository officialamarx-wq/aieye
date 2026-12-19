import { redirect } from 'next/navigation';
import { getProfile, homeFor } from '@/lib/auth';

export default async function AppHome() {
  const p = await getProfile();
  redirect(p ? homeFor(p.role) : '/pending');
}
