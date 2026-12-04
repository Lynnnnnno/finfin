import { HOLE } from "../lib/zoom";

/** The finfin mark: a colourful coin with a hole in the middle. The intro zooms through that hole into the app. */
export const RING_GRADIENT = "conic-gradient(from 210deg, #ff8a6b, #ffb45e, #ffd86b, #ff7eb6, #9b8cff, #5eb7ff, #ff8a6b)";

export default function LogoMark({ size = 22, className }: { size?: number; className?: string }) {
  const hole = (size / 2) * HOLE;
  const mask = `radial-gradient(circle at 50% 50%, transparent ${hole}px, #000 ${hole + 0.5}px)`;
  return (
    <span
      aria-hidden
      className={className}
      style={{ display: "inline-block", flex: "none", width: size, height: size, borderRadius: "50%", background: RING_GRADIENT, WebkitMaskImage: mask, maskImage: mask }}
    />
  );
}
