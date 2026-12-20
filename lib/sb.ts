'use client';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

// Browser-only Supabase client. The anon key is public by design: every table
// is protected by row level security in the database.
let client: SupabaseClient | null = null;
export function sb(): SupabaseClient {
  if (!client) {
    client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true, autoRefreshToken: true },
    });
  }
  return client;
}

export const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? '';
