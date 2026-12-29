export function Logo({ size = 34 }) {
  const radius = Math.max(8, Math.round(size * 0.27));
  return (
    <span
      aria-hidden="true"
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        overflow: 'hidden',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#123121',
        flexShrink: 0,
        boxShadow: '0 4px 10px -4px rgba(18, 49, 33, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.14)',
      }}
    >
      <img
        src="/ads-logo.png"
        alt=""
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          transform: 'scale(1.52)',
          display: 'block',
        }}
      />
    </span>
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
