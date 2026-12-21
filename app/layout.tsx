import './globals.css';
import type { Metadata } from 'next';
import Link from 'next/link';

const SITE = 'https://aieye.thexwear.com';
const TITLE = 'AI EYE: AI audits for every sales call';
const DESC = 'AI EYE scores every sales call on your own scorecard, with proof from the call and one clear fix for each executive. Free trial available.';

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: TITLE,
  description: DESC,
  openGraph: {
    type: 'website',
    url: SITE,
    siteName: 'AI EYE',
    title: TITLE,
    description: DESC,
    images: [{ url: '/og.png', width: 1200, height: 630, alt: 'AI EYE: See every sales call. Coach every rep. Close more deals.' }],
  },
  twitter: { card: 'summary_large_image', title: TITLE, description: DESC, images: ['/og.png'] },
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
        <a className="wa-float" href="https://wa.me/919116225242" target="_blank" rel="noopener" aria-label="Chat with AI EYE on WhatsApp">
          <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden="true"><path fill="currentColor" d="M16 3C8.8 3 3 8.7 3 15.8c0 2.5.7 4.9 2 7L3 29l6.4-2c2 1.1 4.3 1.7 6.6 1.7 7.2 0 13-5.7 13-12.8S23.2 3 16 3zm0 23.4c-2.1 0-4.1-.6-5.8-1.6l-.4-.2-3.8 1.2 1.2-3.7-.3-.4c-1.2-1.8-1.8-3.8-1.8-5.9C5.1 9.9 10 5.2 16 5.2s10.9 4.7 10.9 10.6S22 26.4 16 26.4zm6-7.9c-.3-.2-1.9-.9-2.2-1-.3-.1-.5-.2-.7.2-.2.3-.8 1-1 1.2-.2.2-.4.2-.7.1-.3-.2-1.4-.5-2.6-1.6-1-.9-1.6-1.9-1.8-2.2-.2-.3 0-.5.1-.7l.5-.6c.2-.2.2-.3.3-.6.1-.2 0-.4 0-.6l-1-2.4c-.3-.6-.5-.5-.7-.5h-.6c-.2 0-.6.1-.9.4-.3.3-1.1 1.1-1.1 2.7s1.2 3.1 1.3 3.3c.2.2 2.3 3.5 5.6 4.9 2.8 1.1 3.3.9 3.9.8.6-.1 1.9-.8 2.2-1.5.3-.7.3-1.4.2-1.5-.1-.1-.3-.2-.6-.4z" /></svg>
          <span>WhatsApp</span>
        </a>
        <footer className="band">
          <div className="wrap">
            <span>© {new Date().getFullYear()} AI EYE. Every sales call, seen.<br />
              <a href="https://wa.me/919116225242" target="_blank" rel="noopener">WhatsApp +91 91162 25242</a> · <a href="mailto:officialamarx@gmail.com">officialamarx@gmail.com</a></span>
            <span><Link href="/pricing/">Pricing</Link> · <Link href="/setup/">LeadSquared setup</Link> · <Link href="/book/">Free trial</Link> · <Link href="/login/">Log in</Link> · <Link href="/privacy/">Privacy Policy</Link> · <Link href="/terms/">Terms</Link></span>
          </div>
        </footer>
      </body>
    </html>
  );
}
