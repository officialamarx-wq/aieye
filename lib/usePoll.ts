'use client';
import { useEffect } from 'react';

// Calls `fn` every few seconds while `active` (e.g. while calls are being scored).
export function usePoll(active: boolean, fn: () => void, ms = 8000) {
  useEffect(() => {
    if (!active) return;
    const t = setInterval(fn, ms);
    return () => clearInterval(t);
  }, [active, fn, ms]);
}
