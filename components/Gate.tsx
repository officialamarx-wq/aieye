'use client';
import { Header } from './Header';
import { useProfile, type Profile, type Role } from '@/lib/useProfile';

// Renders the page only for the listed roles, with the site header.
export function Gate({ roles, children }: { roles: Role[]; children: (p: Profile) => React.ReactNode }) {
  const { loading, profile } = useProfile(roles);
  if (loading || !profile) {
    return (<><Header /><main className="band"><div className="wrap"><p className="mute">Loading...</p></div></main></>);
  }
  return (<><Header profile={profile} />{children(profile)}</>);
}
