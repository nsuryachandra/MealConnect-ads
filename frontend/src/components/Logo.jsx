import { useId } from 'react';

export function Logo({ size = 34 }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-bg`} x1="10" y1="8" x2="54" y2="58" gradientUnits="userSpaceOnUse">
          <stop stopColor="#356A4D" />
          <stop offset="1" stopColor="#1B3D2C" />
        </linearGradient>
        <linearGradient id={`${id}-leaf`} x1="24" y1="20" x2="44" y2="44" gradientUnits="userSpaceOnUse">
          <stop stopColor="#DCEBC7" />
          <stop offset="1" stopColor="#9CC383" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="17" fill={`url(#${id}-bg)`} />
      <path d="M20 38c0-9 7-16 16-16h9v3c0 11-8 19-19 19h-6v-6Z" fill={`url(#${id}-leaf)`} />
      <path
        d="M29 46c2-9 8-15 17-18"
        stroke="#234C37"
        strokeWidth="3"
        strokeLinecap="round"
        fill="none"
        opacity="0.55"
      />
      <path
        d="M20 46c3-1 6-3 8-6"
        stroke="#DCEBC7"
        strokeWidth="3"
        strokeLinecap="round"
        fill="none"
        opacity="0.8"
      />
    </svg>
  );
}

export function Wordmark({ size = 34 }) {
  return (
    <span className="row" style={{ gap: 10 }}>
      <Logo size={size} />
      <span
        style={{
          fontFamily: 'var(--font-display)',
          fontWeight: 800,
          fontSize: '1.08rem',
          letterSpacing: '-0.03em',
          color: 'var(--ink)',
        }}
      >
        Meal<span style={{ color: 'var(--botanical)' }}>Connect</span>
      </span>
    </span>
  );
}
