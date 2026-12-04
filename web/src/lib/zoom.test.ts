import { describe, expect, it } from "vitest";
import { ENTER_AT, HOLE, LOGO_END_RADIUS, LOGO_START_RADIUS, PANELS, T_END, logoPose, panelPose, phases, restOffset, rings, settling, zoomMaxFor } from "./zoom";

describe("phases", () => {
  it("maps scroll to the cards, then the final zoom", () => {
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

describe("panelPose (calm: only size and fade, never rotation or sideways movement)", () => {
  it("shows the card being read full size and fully visible", () => {
    for (let k = 0; k < PANELS; k++) {
      const p = panelPose(k, k);
      expect(p.scale).toBe(1);
      expect(p.opacity).toBe(1);
    }
  });
  it("keeps the next card hidden until it is nearly its turn, and a little smaller", () => {
    expect(panelPose(1, 0).opacity).toBe(0);
    expect(panelPose(1, 0.4).opacity).toBeGreaterThan(0);
    expect(panelPose(1, 0.4).opacity).toBeLessThan(1);
    expect(panelPose(1, 0.4).scale).toBeLessThan(1);
  });
  it("lets a passed card grow only slightly and fade out quickly", () => {
    const gone = panelPose(0, 0.5);
    expect(gone.scale).toBeGreaterThan(1);
    expect(gone.scale).toBeLessThan(1.25);
    expect(gone.opacity).toBe(0);
  });
  it("never has more than two cards visible at once, so the screen stays calm", () => {
    for (let i = 0; i <= 400; i++) {
      const t = (i / 400) * T_END;
      const visible = Array.from({ length: PANELS }, (_, k) => panelPose(k, t).opacity).filter((o) => o > 0.01).length;
      expect(visible).toBeLessThanOrEqual(2);
    }
  });
  it("crossfades: while the card being read fades out, the next one is already coming in", () => {
    const t = 1.3;
    expect(panelPose(1, t).opacity).toBeGreaterThan(0);
    expect(panelPose(2, t).opacity).toBeGreaterThan(0);
  });
  it("is never empty between cards: something is always at least a quarter visible while reading", () => {
    for (let i = 0; i <= 600; i++) {
      const t = (i / 600) * (PANELS - 1);
      const most = Math.max(...Array.from({ length: PANELS }, (_, k) => panelPose(k, t).opacity));
      expect(most).toBeGreaterThan(0.25);
    }
  });
  it("has every card gone by the time the logo is centred", () => {
    for (let k = 0; k < PANELS; k++) expect(panelPose(k, T_END).opacity).toBe(0);
  });
  it("changes size smoothly: no jump between frames", () => {
    for (let k = 0; k < PANELS; k++) {
      let last = panelPose(k, 0).scale;
      for (let i = 1; i <= 800; i++) {
        const s = panelPose(k, (i / 800) * T_END).scale;
        expect(Math.abs(s - last)).toBeLessThan(0.02);
        last = s;
      }
    }
  });
});

describe("logo", () => {
  const R = 220;
  it("waits above the cards, then drops to exactly the centre", () => {
    expect(logoPose(0, 0, R, 20).y).toBe(-R);
    expect(logoPose(PANELS - 1, 0, R, 20).y).toBe(-R); // still above while the last card is read
    expect(logoPose(T_END, 0, R, 20).y).toBeCloseTo(0);
    expect(settling(T_END)).toBe(1);
  });
  it("stays centred through the final zoom, so the zoom goes into its middle", () => {
    for (const f of [0, 0.3, 1]) expect(logoPose(T_END, f, R, 20).y).toBeCloseTo(0);
  });
  it("starts moderate and ends at its resting size before the zoom", () => {
    expect(logoPose(0, 0, R, 20).radius).toBe(LOGO_START_RADIUS);
    expect(logoPose(T_END, 0, R, 20).radius).toBeCloseTo(LOGO_END_RADIUS);
  });
  it("only grows as you scroll", () => {
    let last = 0;
    for (let i = 0; i <= 200; i++) {
      const { t, f } = phases(i / 200);
      const r = logoPose(t, f, R, zoomMaxFor(1440, 900)).radius;
      expect(r).toBeGreaterThanOrEqual(last);
      last = r;
    }
  });
  it("opens its hole wide enough to cover any screen by the end", () => {
    for (const [w, h] of [[1440, 900], [390, 844], [2560, 1440], [768, 1024]]) {
      const end = logoPose(T_END, 1, restOffset(h), zoomMaxFor(w, h));
      expect(end.radius * HOLE).toBeGreaterThanOrEqual(Math.hypot(w, h) / 2);
    }
  });
});

describe("restOffset", () => {
  it("keeps the logo clear of the card on short and tall screens", () => {
    expect(restOffset(500)).toBe(150);
    expect(restOffset(844)).toBe(240);
    expect(restOffset(2000)).toBe(240);
  });
});

describe("rings", () => {
  it("drift outward as you scroll and fade at the ends so none pops", () => {
    const a = rings(0);
    const b = rings(0.5);
    expect(a).toHaveLength(3);
    expect(a.map((r) => r.radius)).not.toEqual(b.map((r) => r.radius));
    for (let i = 0; i <= 200; i++) for (const r of rings((i / 200) * T_END)) {
      expect(r.opacity).toBeGreaterThanOrEqual(0);
      expect(r.opacity).toBeLessThanOrEqual(0.5);
    }
    expect(rings(0).some((r) => r.opacity < 0.01)).toBe(true); // one ring is always at its invisible end
  });
});
