import './globals.css';
import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'AI EYE: AI audits for every sales call',
  description: 'AI EYE scores your sales calls on your own scorecard, with proof from the call.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link href="https://fonts.googleapis.com/css2?family=Overpass:wght@400;600;800&display=swap" rel="stylesheet" />
      </head>
      <body>
        {children}
        <footer className="band">
          <div className="wrap">
            <span>© {new Date().getFullYear()} AI EYE. Every sales call, seen.</span>
            <span><Link href="/pricing/">Pricing</Link> · <Link href="/setup/">LeadSquared setup</Link> · <Link href="/book/">Free audit</Link> · <Link href="/login/">Log in</Link> · <Link href="/privacy/">Privacy Policy</Link></span>
          </div>
        </footer>
      </body>
    </html>
  );
}
