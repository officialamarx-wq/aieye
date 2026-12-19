import 'server-only';
import { createClient } from '@supabase/supabase-js';

// Service role client: bypasses access rules. Use only in server code after
// checking the signed-in user may act on the row.
export function supabaseAdmin() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error('SUPABASE_SERVICE_ROLE_KEY is not set');
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
