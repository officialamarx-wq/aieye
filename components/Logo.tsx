import Link from 'next/link';

export function Logo() {
  return (
    <Link className="logo" href="/" aria-label="AI EYE home">
      <svg width="30" height="20" viewBox="0 0 30 20" aria-hidden="true" style={{ marginRight: 8 }}>
        <path d="M1 10C6 2 24 2 29 10C24 18 6 18 1 10Z" fill="none" stroke="currentColor" strokeWidth="2.4" />
        <circle cx="15" cy="10" r="5.4" fill="#d6127e" />
        <path d="M12.9 7.9L17.1 12.1M17.1 7.9L12.9 12.1" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" />
      </svg>
      AI<b>EYE</b>
    </Link>
  );
}
