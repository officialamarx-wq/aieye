'use client';
import { Header } from '@/components/Header';
import { useProfile } from './useProfile';

// Public page shell: header shows the visitor's panel link when signed in.
export function PublicPage({ children }: { children: React.ReactNode }) {
  const { profile, email } = useProfile();
  return (<><Header profile={profile} signedIn={!!email} /><main>{children}</main></>);
}
