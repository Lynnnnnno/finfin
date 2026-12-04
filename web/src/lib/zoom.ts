/**
 * The maths of the intro's scroll animation, kept apart from the page so it can be tested.
 *
 * Scrolling moves you toward the finfin logo at the centre of the page. Four cards
 * are layered in front of it. As you scroll, the card you're reading grows gently and
 * fades as you pass through it, while the next one comes up from behind. There is no
 * rotation and no sideways movement, so it stays calm. After the last card the logo
 * drops to the centre and grows until its hole fills the screen and the app shows
 * through it.
 */
export const PANELS = 4;
export const T_END = 4; // card k is being read at t = k; the logo has settled at the centre at t = T_END
export const ZOOM_START = 0.8; // share of the scroll spent on the cards; the rest is the final zoom through the logo
export const ENTER_AT = 0.995; // scroll progress at which the app takes over
export const HOLE = 0.42; // inner hole of the logo, as a share of its radius
export const LOGO_START_RADIUS = 34;
export const LOGO_END_RADIUS = 92; // when the cards are done

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export const easeInOut = (x: number) => x * x * (3 - 2 * x);

/** Scroll progress (0 to 1) to where we are among the cards (t) and in the final zoom (f). */
export function phases(progress: number): { t: number; f: number } {
  const p = clamp(progress, 0, 1);
  return { t: clamp(p / ZOOM_START, 0, 1) * T_END, f: clamp((p - ZOOM_START) / (1 - ZOOM_START), 0, 1) };
}

export interface PanelPose {
  scale: number;
  opacity: number;
  z: number;
}

/**
 * d = k - t: negative once you have passed the card, positive while it is still ahead.
 * A passed card fades out over the first 0.4 of the way to the next one. The next card
 * starts to appear a little after that begins and is fully there at 0.6, so the two
 * overlap briefly in a soft crossfade and the screen is never empty.
 */
export function panelPose(k: number, t: number): PanelPose {
  const d = k - t;
  if (d >= 0) {
    return { scale: 0.86 ** d, opacity: clamp((0.85 - d) / 0.45, 0, 1), z: 100 - Math.round(d * 10) };
  }
  return { scale: 1 + 0.32 * -d, opacity: clamp(1 + 2.5 * d, 0, 1), z: 100 + Math.round(-d * 10) };
}

/** The logo waits above the cards, then drops to the exact centre once the last card has been read. */
export const settling = (t: number) => smoothstep(PANELS - 1, T_END, t);

export function logoPose(t: number, f: number, restOffset: number, zoomMax: number) {
  const zoom = zoomMax ** easeInOut(f);
  const base = LOGO_START_RADIUS + (LOGO_END_RADIUS - LOGO_START_RADIUS) * easeInOut(clamp(t / T_END, 0, 1));
  return { y: -(1 - settling(t)) * restOffset, radius: base * zoom, zoom };
}

/** How far above the centre the logo waits while the cards are being read. */
export function restOffset(height: number): number {
  return clamp(height * 0.3, 120, 240);
}

/** How much the logo must grow in the final zoom so its hole covers a screen of this size. */
export function zoomMaxFor(width: number, height: number): number {
  return (Math.hypot(width, height) / 2 / (HOLE * LOGO_END_RADIUS)) * 1.15;
}

/**
 * Soft rings that drift outward as you scroll, to give a feeling of moving forward.
 * phase 0..1 per ring; they fade in and out so nothing pops.
 */
export function rings(t: number, count = 3): { radius: number; opacity: number }[] {
  return Array.from({ length: count }, (_, i) => {
    const raw = t * 0.35 + i / count;
    const phase = raw - Math.floor(raw);
    return { radius: 90 + phase * 760, opacity: Math.sin(phase * Math.PI) * 0.5 };
  });
}
