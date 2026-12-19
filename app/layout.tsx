import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'AI EYE: AI audits for every sales call',
  description: 'AI EYE scores 100% of your sales calls on your own scorecard, with proof from the call.',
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
            <span>© {new Date().getFullYear()} AI EYE</span>
            <span>Sales call audits in English</span>
          </div>
        </footer>
      </body>
    </html>
  );
}
