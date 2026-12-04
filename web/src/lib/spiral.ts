/**
 * The maths of the intro's scroll animation, kept apart from the page so it can be tested.
 *
 * Panels sit on a logarithmic spiral that winds in to the finfin logo. Scrolling
 * moves a "camera" along the spiral: the panel being read is at the centre of the
 * screen, later panels are smaller, tilted and nearer the logo, earlier ones swing
 * outward and fade. At the end the camera settles on the logo, which then grows
 * until its centre fills the screen and the app is revealed through it.
 *
 * With u = (panel index) - t, a panel's screen offset from the centre is
 *   R0 * (Q^u * (cos(D*u), sin(D*u)) - (1 - b), 0)
 * where b slides the logo from its spiral position to the exact centre.
 */
export const Q = 0.5; // each panel is half the size of the one before
export const DELTA = (100 * Math.PI) / 180; // turn between panels
export const PANELS = 4;
export const T_END = 4; // the camera has reached the logo at this t
export const SPIRAL_END = 0.8; // share of the scroll spent on the spiral; the rest is the final zoom
export const ENTER_AT = 0.995; // scroll progress at which the app takes over
export const LOGO_BASE_RADIUS = 6; // logo radius in px at the start (a small dot)
export const HOLE = 0.42; // inner hole of the logo, as a share of its radius

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Scroll progress (0 to 1) to where we are on the spiral (t) and in the final zoom (f). */
export function phases(progress: number): { t: number; f: number } {
  const p = clamp(progress, 0, 1);
  return { t: clamp(p / SPIRAL_END, 0, 1) * T_END, f: clamp((p - SPIRAL_END) / (1 - SPIRAL_END), 0, 1) };
}

/** 0 while the camera follows the spiral, 1 once the logo is dead centre. */
/** The camera only starts easing toward the logo after the last panel has been read (t = PANELS - 1). */
export const centring = (t: number) => smoothstep(PANELS - 1, T_END, t);

export interface PanelPose {
  x: number;
  y: number;
  rotate: number; // radians
  scale: number;
  opacity: number;
  z: number;
}

export function panelPose(k: number, t: number, r0: number): PanelPose {
  const u = k - t;
  const q = Q ** u;
  const b = centring(t);
  // upcoming panels stay faintly visible; passed ones swing out and fade fast
  const opacity = u >= 0 ? clamp(1 - 0.4 * u, 0, 1) : clamp(1 + 2 * u, 0, 1);
  return {
    x: r0 * (q * Math.cos(DELTA * u) - (1 - b)),
    y: r0 * (q * Math.sin(DELTA * u)),
    rotate: DELTA * u,
    scale: q,
    opacity,
    z: 100 - Math.round(Math.abs(u) * 10),
  };
}

/** Where the logo is (relative to the screen centre) and how big. */
export function logoPose(t: number, f: number, r0: number, zoomMax: number) {
  const b = centring(t);
  const zoom = zoomMax ** easeInOut(f);
  return { x: -(1 - b) * r0, y: 0, radius: LOGO_BASE_RADIUS * (1 / Q) ** t * zoom, zoom };
}

export const easeInOut = (x: number) => x * x * (3 - 2 * x);

/** How much the logo must grow in the final zoom so its hole covers a screen of this size. */
export function zoomMaxFor(width: number, height: number): number {
  const atRest = LOGO_BASE_RADIUS * (1 / Q) ** T_END;
  return (Math.hypot(width, height) / 2 / (HOLE * atRest)) * 1.15;
}

/** Distance of the spiral's anchor (the logo) from the screen centre at the start. */
export function spiralRadius(width: number, height: number): number {
  return clamp(Math.min(width, height) * 0.42, 170, 380);
}

/** Points of the spiral line for drawing, relative to the screen centre. */
export function spiralPoints(t: number, r0: number, from = -1, to = 6, step = 0.05): [number, number][] {
  const b = centring(t);
  const pts: [number, number][] = [];
  for (let k = from; k <= to + 1e-9; k += step) {
    const u = k;
    const q = Q ** u;
    pts.push([r0 * (q * Math.cos(DELTA * u) - (1 - b)), r0 * (q * Math.sin(DELTA * u))]);
  }
  return pts;
}
