import { Header } from '@/components/Header';
import { supabaseServer } from '@/lib/supabase/server';

export default async function Pending() {
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  return (
    <>
      <Header />
      <main className="band">
        <div className="wrap" style={{ maxWidth: 560 }}>
          <div className="card">
            <h2>You are signed in, but not invited yet</h2>
            <p>Signed in as <b>{user?.email}</b>. Ask your company admin to invite this exact email address, then sign in again.</p>
            <form action="/auth/signout" method="post"><button className="btn" type="submit">Sign out</button></form>
          </div>
        </div>
      </main>
    </>
  );
}
