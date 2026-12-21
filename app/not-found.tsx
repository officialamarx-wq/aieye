import Link from 'next/link';
import { PublicPage } from '@/lib/PublicPage';

export default function NotFound() {
  return (
    <PublicPage>
      <section className="band nf"><div className="wrap">
        <b>404</b>
        <h2>This page could not be found</h2>
        <p className="mute">The link may be old or mistyped.</p>
        <div className="btns" style={{ justifyContent: 'center' }}>
          <Link className="btn p" href="/">Go to home</Link>
          <Link className="btn" href="/book/">Book a free trial</Link>
        </div>
      </div></section>
    </PublicPage>
  );
}
