import { Header } from '@/components/Header';
import { GoogleButton } from './GoogleButton';

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <>
      <Header />
      <main className="band">
        <div className="wrap" style={{ maxWidth: 460 }}>
          <div className="card">
            <h2>Sign in</h2>
            <p className="mute">Use the Google account your company admin invited. You will only see what your role allows.</p>
            {error && <p className="err">Sign-in failed. Please try again.</p>}
            <GoogleButton />
          </div>
        </div>
      </main>
    </>
  );
}
