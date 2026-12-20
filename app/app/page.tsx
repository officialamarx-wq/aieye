'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Header } from '@/components/Header';
import { useProfile, homeFor } from '@/lib/useProfile';

// Landing spot after Google sign-in: sends each person to their own panel.
export default function AppHome() {
  const router = useRouter();
  const { loading, profile, email } = useProfile();
  useEffect(() => {
    if (loading) return;
    router.replace(profile ? homeFor(profile.role) : email ? '/pending/' : '/login/');
  }, [loading, profile, email, router]);
  return (<><Header /><main className="band"><div className="wrap"><p className="mute">Signing you in...</p></div></main></>);
}
