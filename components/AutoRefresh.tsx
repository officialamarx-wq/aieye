'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

// Refreshes the page every few seconds while calls are still being processed.
export function AutoRefresh({ active }: { active: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => router.refresh(), 5000);
    return () => clearInterval(t);
  }, [active, router]);
  return null;
}
