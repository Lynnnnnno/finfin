/** The finfin mark: a soft multi-colour ring. The intro zooms through its centre into the app. */
export const RING_GRADIENT = "conic-gradient(from 210deg, #ff8a6b, #ffb45e, #ffd86b, #ff7eb6, #9b8cff, #5eb7ff, #ff8a6b)";

export default function LogoMark({ size = 22, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden>
      <defs>
        <linearGradient id="finfin-ring" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ff8a6b" />
          <stop offset="0.5" stopColor="#ff7eb6" />
          <stop offset="1" stopColor="#6c63ff" />
        </linearGradient>
      </defs>
      <circle cx="12" cy="12" r="8" fill="none" stroke="url(#finfin-ring)" strokeWidth="5.5" />
    </svg>
  );
}
