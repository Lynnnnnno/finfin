import { describe, expect, it } from "vitest";
import { ENTER_AT, HOLE, LOGO_BASE_RADIUS, PANELS, Q, T_END, centring, logoPose, panelPose, phases, spiralPoints, spiralRadius, zoomMaxFor } from "./spiral";

const R0 = 300;

describe("phases", () => {
  it("maps scroll to the spiral then the final zoom", () => {
    expect(phases(0)).toEqual({ t: 0, f: 0 });
    expect(phases(0.4)).toEqual({ t: 2, f: 0 });
    expect(phases(0.8)).toEqual({ t: T_END, f: 0 });
    expect(phases(1)).toEqual({ t: T_END, f: 1 });
    expect(phases(0.9).f).toBeCloseTo(0.5);
  });
  it("clamps out-of-range scroll", () => {
    expect(phases(-1)).toEqual({ t: 0, f: 0 });
    expect(phases(5)).toEqual({ t: T_END, f: 1 });
  });
  it("hands over to the app just before the very end", () => {
    expect(ENTER_AT).toBeGreaterThan(0.95);
    expect(ENTER_AT).toBeLessThan(1);
  });
});

describe("panelPose", () => {
  it("puts the panel being read on screen centre, upright and full size", () => {
    for (let k = 0; k < PANELS; k++) {
      const p = panelPose(k, k, R0);
      // the logo has not been centred yet for early panels, but the focused panel is always at the centre
      expect(Math.abs(p.y)).toBeLessThan(1e-9);
      expect(Math.abs(p.x)).toBeLessThan(1e-9); // every panel, including the last, is exactly centred when read
      expect(p.scale).toBe(1);
      expect(p.rotate).toBe(0);
      expect(p.opacity).toBe(1);
    }
    expect(panelPose(0, 0, R0).x).toBeCloseTo(0);
    expect(panelPose(1, 1, R0).x).toBeCloseTo(0);
  });
  it("makes later panels smaller, tilted and fainter, and earlier ones bigger and fading", () => {
    const next = panelPose(1, 0, R0);
    expect(next.scale).toBe(Q);
    expect(next.rotate).toBeGreaterThan(0);
    expect(next.opacity).toBeLessThan(1);
    const gone = panelPose(0, 1, R0);
    expect(gone.scale).toBe(1 / Q);
    expect(gone.opacity).toBe(0);
  });
  it("keeps the panel being read on top", () => {
    expect(panelPose(1, 1, R0).z).toBeGreaterThan(panelPose(2, 1, R0).z);
    expect(panelPose(1, 1, R0).z).toBeGreaterThan(panelPose(0, 1, R0).z);
  });
  it("shrinks upcoming panels in toward the logo", () => {
    const far = Math.hypot(panelPose(3, 0, R0).x - logoPose(0, 0, R0, 20).x, panelPose(3, 0, R0).y);
    const near = Math.hypot(panelPose(1, 0, R0).x - logoPose(0, 0, R0, 20).x, panelPose(1, 0, R0).y);
    expect(far).toBeLessThan(near);
  });
  it("has every panel gone by the time the camera reaches the logo", () => {
    for (let k = 0; k < PANELS; k++) expect(panelPose(k, T_END, R0).opacity).toBe(0);
  });
});

describe("logo", () => {
  it("starts as a small dot off to the side and ends centred and large", () => {
    const start = logoPose(0, 0, R0, 20);
    expect(start.radius).toBe(LOGO_BASE_RADIUS);
    expect(start.x).toBe(-R0);
    const end = logoPose(T_END, 0, R0, 20);
    expect(end.x).toBeCloseTo(0);
    expect(end.radius).toBeCloseTo(LOGO_BASE_RADIUS * (1 / Q) ** T_END);
  });
  it("only grows as you scroll", () => {
    let last = 0;
    for (let i = 0; i <= 100; i++) {
      const { t, f } = phases(i / 100);
      const r = logoPose(t, f, R0, zoomMaxFor(1440, 900)).radius;
      expect(r).toBeGreaterThanOrEqual(last);
      last = r;
    }
  });
  it("is centred before the zoom starts, so the zoom goes into its middle", () => {
    expect(centring(T_END)).toBe(1);
    for (const f of [0, 0.3, 1]) expect(logoPose(T_END, f, R0, 20).x).toBeCloseTo(0);
  });
  it("opens its hole wide enough to cover any screen by the end", () => {
    for (const [w, h] of [[1440, 900], [390, 844], [2560, 1440], [768, 1024]]) {
      const end = logoPose(T_END, 1, spiralRadius(w, h), zoomMaxFor(w, h));
      expect(end.radius * HOLE).toBeGreaterThanOrEqual(Math.hypot(w, h) / 2);
    }
  });
});

describe("spiral line", () => {
  it("winds in toward the logo and passes through the centre point of the reading panel", () => {
    const pts = spiralPoints(0, R0);
    const logo = logoPose(0, 0, R0, 20);
    const last = pts[pts.length - 1];
    expect(Math.hypot(last[0] - logo.x, last[1] - logo.y)).toBeLessThan(R0 * 0.05);
    const nearCentre = spiralPoints(0, R0, 0, 0)[0];
    expect(nearCentre[0]).toBeCloseTo(0);
    expect(nearCentre[1]).toBeCloseTo(0);
  });
});

describe("spiralRadius", () => {
  it("scales with the screen but stays within sensible bounds", () => {
    expect(spiralRadius(390, 844)).toBe(170);
    expect(spiralRadius(3000, 2000)).toBe(380);
    expect(spiralRadius(1000, 800)).toBeCloseTo(336);
  });
});
