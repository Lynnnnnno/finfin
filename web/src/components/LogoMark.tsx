/** The finfin mark: a ring. The intro zooms through its centre into the app. */
export default function LogoMark({ size = 22, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden>
      <defs>
        <linearGradient id="finfin-ring" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#34d399" />
          <stop offset="1" stopColor="#059669" />
        </linearGradient>
      </defs>
      <circle cx="12" cy="12" r="8" fill="none" stroke="url(#finfin-ring)" strokeWidth="5.5" />
    </svg>
  );
}
